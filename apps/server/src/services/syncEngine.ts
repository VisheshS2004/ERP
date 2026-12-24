import { db } from '../db/repository';
import { isCloudMode } from '../db/initDb';
import { config } from '../config';
import { Client } from 'pg';

let isSyncing = false;
let lastSyncTime: Date | null = null;
let lastSyncError: string | null = null;

export async function checkCloudConnection(): Promise<boolean> {
  if (!config.cloudDatabaseUrl) {
    return false;
  }

  const client = new Client({ connectionString: config.cloudDatabaseUrl });
  try {
    await client.connect();
    await client.query('SELECT 1');
    return true;
  } catch (err: any) {
    lastSyncError = err.message;
    return false;
  } finally {
    try {
      await client.end();
    } catch (e) {
      // ignore close errors
    }
  }
}

export async function processSyncOutbox() {
  if (isSyncing || !config.cloudDatabaseUrl) {
    return;
  }

  isSyncing = true;
  try {
    const isOnline = await checkCloudConnection();
    if (!isOnline) {
      isSyncing = false;
      return;
    }

    const unsyncedRecords = await db.getPendingOutbox(50);
    if (unsyncedRecords.length === 0) {
      isSyncing = false;
      return;
    }

    const cloudClient = new Client({ connectionString: config.cloudDatabaseUrl });
    await cloudClient.connect();

    try {
      await cloudClient.query('BEGIN');

      // Ensure sync_incoming_log exists on cloud
      await cloudClient.query(`
        CREATE TABLE IF NOT EXISTS sync_incoming_log (
          id BIGSERIAL PRIMARY KEY,
          table_name TEXT,
          record_id TEXT,
          operation TEXT,
          payload JSONB,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      for (const record of unsyncedRecords) {
        await cloudClient.query(
          `INSERT INTO sync_incoming_log (table_name, record_id, operation, payload, created_at)
           VALUES ($1, $2, $3, $4, $5)`,
          [record.tableName, record.recordId, record.operation, JSON.stringify(record.payload), record.createdAt]
        );
      }

      await cloudClient.query('COMMIT');

      const ids = unsyncedRecords.map((r: any) => Number(r.id));
      await db.markOutboxSynced(ids);

      lastSyncTime = new Date();
      lastSyncError = null;
    } catch (err: any) {
      await cloudClient.query('ROLLBACK');
      lastSyncError = err.message;
    } finally {
      await cloudClient.end();
    }
  } catch (err: any) {
    lastSyncError = err.message;
  } finally {
    isSyncing = false;
  }
}

export function startSyncDaemon() {
  if (!config.cloudDatabaseUrl) {
    console.log('[Sync Engine] Cloud database URL not configured. Operating in 100% offline local PostgreSQL mode.');
    return;
  }
  if (isCloudMode) {
    console.log('[Sync Engine] Direct Cloud PostgreSQL mode active (all reads/writes go straight to Cloud DB).');
    return;
  }

  console.log('[Sync Engine] Starting background sync daemon to Cloud PostgreSQL...');
  setInterval(async () => {
    try {
      await processSyncOutbox();
    } catch (e) {
      // background loop silent catch
    }
  }, config.syncIntervalMs);
}

export async function getSyncStatus() {
  const pendingCount = await db.countPendingOutbox();

  return {
    cloudConfigured: Boolean(config.cloudDatabaseUrl),
    isSyncing,
    pendingOutboxRecords: pendingCount,
    lastSyncTime,
    lastSyncError,
  };
}

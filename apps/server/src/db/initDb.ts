import { PGlite } from '@electric-sql/pglite';
import { Pool } from 'pg';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { config } from '../config';

export const isCloudMode = Boolean(config.cloudDatabaseUrl);

const dbDir = process.env.ERP_DB_DIR
  ? path.resolve(process.env.ERP_DB_DIR)
  : path.resolve(__dirname, '../../db_data');

function cleanPidFile() {
  const pidFile = path.join(dbDir, 'postmaster.pid');
  if (fs.existsSync(pidFile)) {
    try {
      fs.unlinkSync(pidFile);
    } catch (err) {
      console.warn('[Database] Could not remove stale postmaster.pid:', err);
    }
  }
}

let activePg: PGlite | null = null;
let cloudPool: Pool | null = null;

if (isCloudMode) {
  cloudPool = new Pool({
    connectionString: config.cloudDatabaseUrl,
    ssl: { rejectUnauthorized: false },
    max: 10,
  });
} else {
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  cleanPidFile();
  activePg = new PGlite(dbDir);
}

export const localPg: PGlite = new Proxy({} as PGlite, {
    get(_target, prop) {
      if (isCloudMode && cloudPool) {
        if (prop === 'exec') {
          return (sql: string) => cloudPool!.query(sql);
        }
        if (prop === 'close') {
          return () => cloudPool!.end();
        }
        const val = (cloudPool as any)[prop];
        return typeof val === 'function' ? val.bind(cloudPool) : val;
      }

      const val = (activePg as any)[prop];
      if (typeof val === 'function') {
        return val.bind(activePg);
      }
      return val;
    },
  }
);

export async function initLocalDatabase() {
  if (isCloudMode && cloudPool) {
    console.log('[Database] Connecting directly to Cloud PostgreSQL (Supabase)...');
    await cloudPool.query('SELECT 1');
    const colCheck = await cloudPool.query(
      `SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'vendor_ledger' AND column_name = 'inventory_ledger_id' LIMIT 1`
    );
    if (colCheck.rows.length > 0) {
      console.log('[Database] Cloud PostgreSQL connected (schema ready).');
      return;
    }
  } else {
    console.log('[Database] Initializing embedded local PostgreSQL engine...');
    try {
      await activePg!.waitReady;
    } catch (err: any) {
      console.warn('[Database] Initial connection encountered an issue. Checking for stale postmaster lock file...');
      cleanPidFile();
      try {
        await activePg!.close().catch(() => {});
      } catch (e) {}
      activePg = new PGlite(dbDir);
      await activePg.waitReady;
    }
  }

  const schemaSQL = `
    CREATE TABLE IF NOT EXISTS company_profiles (
      id TEXT PRIMARY KEY,
      company_name TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'EMPLOYEE',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS units (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      sku TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      base_unit_id TEXT NOT NULL REFERENCES units(id),
      track_transporter BOOLEAN NOT NULL DEFAULT FALSE,
      cost_price_per_base_unit NUMERIC,
      kacha_freight_rate NUMERIC,
      pakka_freight_rate NUMERIC,
      current_stock_base_qty NUMERIC NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS item_unit_conversions (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
      unit_id TEXT NOT NULL REFERENCES units(id),
      multiplier NUMERIC NOT NULL,
      parent_unit_id TEXT
    );

    CREATE TABLE IF NOT EXISTS transporters (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      current_balance NUMERIC NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS transporter_ledger (
      id TEXT PRIMARY KEY,
      transporter_id TEXT NOT NULL REFERENCES transporters(id),
      entry_type TEXT NOT NULL,
      amount NUMERIC NOT NULL,
      running_balance NUMERIC NOT NULL,
      date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS inventory_ledger (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES items(id),
      transporter_id TEXT REFERENCES transporters(id),
      movement_type TEXT NOT NULL,
      entered_qty NUMERIC NOT NULL,
      entered_unit_id TEXT NOT NULL,
      base_qty NUMERIC NOT NULL,
      cost_price NUMERIC,
      total_cost NUMERIC,
      transporter_amount NUMERIC,
      invoice_id TEXT,
      date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      remarks TEXT,
      created_by_user_id TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      place TEXT NOT NULL,
      current_balance NUMERIC NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT UNIQUE NOT NULL,
      customer_id TEXT REFERENCES customers(id),
      payment_type TEXT NOT NULL,
      total_amount NUMERIC NOT NULL,
      date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      notes TEXT,
      created_by TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      item_id TEXT NOT NULL REFERENCES items(id),
      entered_qty NUMERIC NOT NULL,
      unit_id TEXT NOT NULL,
      base_qty NUMERIC NOT NULL,
      sale_rate NUMERIC NOT NULL,
      total_amount NUMERIC NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customer_ledger (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL REFERENCES customers(id),
      invoice_id TEXT,
      entry_type TEXT NOT NULL,
      amount NUMERIC NOT NULL,
      running_balance NUMERIC NOT NULL,
      date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS salary_companies (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      contact_person TEXT,
      notes TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS company_employees (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES salary_companies(id) ON DELETE CASCADE,
      company_name TEXT NOT NULL,
      name TEXT NOT NULL,
      designation TEXT,
      monthly_salary NUMERIC NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS salary_credits (
      id TEXT PRIMARY KEY,
      company_id TEXT,
      company_name TEXT NOT NULL,
      company_employee_id TEXT,
      employee_name TEXT NOT NULL,
      month INTEGER NOT NULL,
      year INTEGER NOT NULL,
      salary_amount NUMERIC NOT NULL,
      is_credited BOOLEAN NOT NULL DEFAULT FALSE,
      credited_date TIMESTAMP,
      remarks TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    ALTER TABLE salary_credits ADD COLUMN IF NOT EXISTS company_id TEXT;
    ALTER TABLE salary_credits ADD COLUMN IF NOT EXISTS company_employee_id TEXT;

    ALTER TABLE inventory_ledger ADD COLUMN IF NOT EXISTS kacha_qty NUMERIC DEFAULT 0;
    ALTER TABLE inventory_ledger ADD COLUMN IF NOT EXISTS pakka_qty NUMERIC DEFAULT 0;
    ALTER TABLE inventory_ledger ADD COLUMN IF NOT EXISTS vendor_id TEXT;

    ALTER TABLE transporters ADD COLUMN IF NOT EXISTS kacha_balance NUMERIC DEFAULT 0;
    ALTER TABLE transporters ADD COLUMN IF NOT EXISTS pakka_balance NUMERIC DEFAULT 0;

    ALTER TABLE transporter_ledger ADD COLUMN IF NOT EXISTS kacha_qty NUMERIC DEFAULT 0;
    ALTER TABLE transporter_ledger ADD COLUMN IF NOT EXISTS pakka_qty NUMERIC DEFAULT 0;
    ALTER TABLE transporter_ledger ADD COLUMN IF NOT EXISTS unit_name TEXT;

    CREATE TABLE IF NOT EXISTS vendors (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      phone TEXT,
      place TEXT,
      current_balance NUMERIC NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS vendor_ledger (
      id TEXT PRIMARY KEY,
      vendor_id TEXT NOT NULL REFERENCES vendors(id),
      entry_type TEXT NOT NULL,
      item_id TEXT,
      quantity NUMERIC,
      unit_name TEXT,
      rate NUMERIC,
      amount NUMERIC NOT NULL,
      running_balance NUMERIC NOT NULL,
      date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      notes TEXT
    );

    ALTER TABLE items ADD COLUMN IF NOT EXISTS vendor_id TEXT;

    CREATE TABLE IF NOT EXISTS dnd_records (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES items(id),
      entered_qty NUMERIC NOT NULL,
      entered_unit_id TEXT NOT NULL REFERENCES units(id),
      base_qty NUMERIC NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      cleared_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS product_coupons (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES items(id),
      amount NUMERIC NOT NULL,
      date TIMESTAMP NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      collected_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sync_outbox (
      id BIGSERIAL PRIMARY KEY,
      table_name TEXT NOT NULL,
      record_id TEXT NOT NULL,
      operation TEXT NOT NULL,
      payload JSONB NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      synced BOOLEAN NOT NULL DEFAULT FALSE,
      synced_at TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_inventory_ledger_item_date ON inventory_ledger (item_id, date);
    CREATE INDEX IF NOT EXISTS idx_inventory_ledger_invoice ON inventory_ledger (invoice_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_customer_date ON invoices (customer_id, date);
    CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items (invoice_id);
    CREATE INDEX IF NOT EXISTS idx_invoice_items_item ON invoice_items (item_id);
    CREATE INDEX IF NOT EXISTS idx_customer_ledger_customer_date ON customer_ledger (customer_id, date);
    CREATE INDEX IF NOT EXISTS idx_transporter_ledger_transporter_date ON transporter_ledger (transporter_id, date);
    CREATE INDEX IF NOT EXISTS idx_vendor_ledger_vendor_date ON vendor_ledger (vendor_id, date);
    CREATE INDEX IF NOT EXISTS idx_dnd_records_item_status ON dnd_records (item_id, status);
    CREATE INDEX IF NOT EXISTS idx_product_coupons_item_status ON product_coupons (item_id, status);
    CREATE INDEX IF NOT EXISTS idx_salary_credits_company_period ON salary_credits (company_id, year, month);
    CREATE INDEX IF NOT EXISTS idx_item_unit_conversions_item ON item_unit_conversions (item_id);

    ALTER TABLE product_coupons ADD COLUMN IF NOT EXISTS vendor_id TEXT;
    CREATE INDEX IF NOT EXISTS idx_product_coupons_vendor ON product_coupons (vendor_id);

    ALTER TABLE customers ADD COLUMN IF NOT EXISTS credit_score NUMERIC DEFAULT 1;
    ALTER TABLE customer_ledger ADD COLUMN IF NOT EXISTS is_settled BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE customer_ledger ADD COLUMN IF NOT EXISTS settled_at TIMESTAMP;
    ALTER TABLE customer_ledger ADD COLUMN IF NOT EXISTS settlement_id TEXT;
    ALTER TABLE customer_ledger ADD COLUMN IF NOT EXISTS rounding_amount NUMERIC DEFAULT 0;
    ALTER TABLE customer_ledger ADD COLUMN IF NOT EXISTS under_review BOOLEAN DEFAULT FALSE;
    CREATE INDEX IF NOT EXISTS idx_customer_ledger_settled ON customer_ledger (customer_id, is_settled);

    ALTER TABLE vendor_ledger ADD COLUMN IF NOT EXISTS is_settled BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE vendor_ledger ADD COLUMN IF NOT EXISTS settled_at TIMESTAMP;
    ALTER TABLE vendor_ledger ADD COLUMN IF NOT EXISTS settlement_id TEXT;
    ALTER TABLE vendor_ledger ADD COLUMN IF NOT EXISTS rounding_amount NUMERIC DEFAULT 0;
    CREATE INDEX IF NOT EXISTS idx_vendor_ledger_settled ON vendor_ledger (vendor_id, is_settled);

    ALTER TABLE items ADD COLUMN IF NOT EXISTS kacha_freight_rate NUMERIC;
    ALTER TABLE items ADD COLUMN IF NOT EXISTS pakka_freight_rate NUMERIC;

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      user_full_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      action_type TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      entity_name TEXT,
      description TEXT NOT NULL,
      amount NUMERIC,
      details JSONB,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_activity_logs_user_date ON activity_logs (user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_date ON activity_logs (created_at);

    CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices (date);
    CREATE INDEX IF NOT EXISTS idx_customer_ledger_date ON customer_ledger (date);
    CREATE INDEX IF NOT EXISTS idx_vendor_ledger_date ON vendor_ledger (date);
    CREATE INDEX IF NOT EXISTS idx_transporter_ledger_date ON transporter_ledger (date);
    CREATE INDEX IF NOT EXISTS idx_inventory_ledger_date ON inventory_ledger (date);
    CREATE INDEX IF NOT EXISTS idx_customers_name ON customers (name);
    CREATE INDEX IF NOT EXISTS idx_customers_place ON customers (place);
    CREATE INDEX IF NOT EXISTS idx_items_name ON items (name);
  `;

  await localPg.exec(schemaSQL);

  // Auto-link salary_credits to salary_companies and company_employees by name if company_id is null
  await localPg.exec(`
    UPDATE salary_credits sc
    SET company_id = c.id
    FROM salary_companies c
    WHERE sc.company_id IS NULL AND LOWER(TRIM(sc.company_name)) = LOWER(TRIM(c.name));

    UPDATE salary_credits sc
    SET company_employee_id = ce.id
    FROM company_employees ce
    WHERE sc.company_employee_id IS NULL AND LOWER(TRIM(sc.employee_name)) = LOWER(TRIM(ce.name));

    ALTER TABLE item_unit_conversions DROP CONSTRAINT IF EXISTS item_unit_conversions_item_id_unit_id_key;

    -- Multi-tenant schema upgrades (tenant_id scopes all data per company_profiles.id)
    CREATE UNIQUE INDEX IF NOT EXISTS idx_company_profiles_name_ci ON company_profiles (LOWER(TRIM(company_name)));

    ALTER TABLE users ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE units ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE items ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE item_unit_conversions ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE transporters ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE transporter_ledger ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE inventory_ledger ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE customers ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE customer_ledger ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE salary_companies ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE company_employees ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE salary_credits ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE vendors ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE vendor_ledger ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE dnd_records ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE product_coupons ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS tenant_id TEXT;
    ALTER TABLE sync_outbox ADD COLUMN IF NOT EXISTS tenant_id TEXT;

    ALTER TABLE vendor_ledger ADD COLUMN IF NOT EXISTS inventory_ledger_id TEXT;
    ALTER TABLE transporter_ledger ADD COLUMN IF NOT EXISTS inventory_ledger_id TEXT;

    -- Replace global single-tenant unique constraints with tenant-scoped unique indexes
    ALTER TABLE users DROP CONSTRAINT IF EXISTS users_username_key;
    ALTER TABLE units DROP CONSTRAINT IF EXISTS units_name_key;
    ALTER TABLE items DROP CONSTRAINT IF EXISTS items_sku_key;
    ALTER TABLE transporters DROP CONSTRAINT IF EXISTS transporters_name_key;
    ALTER TABLE invoices DROP CONSTRAINT IF EXISTS invoices_invoice_number_key;
    ALTER TABLE salary_companies DROP CONSTRAINT IF EXISTS salary_companies_name_key;
    ALTER TABLE vendors DROP CONSTRAINT IF EXISTS vendors_name_key;

    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_tenant_username_ci ON users (tenant_id, LOWER(username));
    CREATE UNIQUE INDEX IF NOT EXISTS idx_units_tenant_name_ci ON units (tenant_id, LOWER(name));
    CREATE UNIQUE INDEX IF NOT EXISTS idx_items_tenant_sku_ci ON items (tenant_id, LOWER(sku));
    CREATE UNIQUE INDEX IF NOT EXISTS idx_transporters_tenant_name_ci ON transporters (tenant_id, LOWER(name));
    CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_tenant_number ON invoices (tenant_id, invoice_number);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_salary_companies_tenant_name_ci ON salary_companies (tenant_id, LOWER(name));
    CREATE UNIQUE INDEX IF NOT EXISTS idx_vendors_tenant_name_ci ON vendors (tenant_id, LOWER(name));

    CREATE INDEX IF NOT EXISTS idx_users_tenant ON users (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_items_tenant ON items (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_customers_tenant ON customers (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_tenant ON invoices (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_vendors_tenant ON vendors (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_transporters_tenant ON transporters (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_ledger_tenant ON inventory_ledger (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_customer_ledger_tenant ON customer_ledger (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_vendor_ledger_tenant ON vendor_ledger (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_transporter_ledger_tenant ON transporter_ledger (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_salary_credits_tenant ON salary_credits (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_tenant ON activity_logs (tenant_id);
  `);

  // Backfill existing legacy rows with the existing company_profiles row (if any)
  const existingCompanies = await localPg.query<{ id: string }>(
    `SELECT id FROM company_profiles ORDER BY created_at ASC LIMIT 1`
  );
  if (existingCompanies.rows.length > 0) {
    const legacyTenantId = existingCompanies.rows[0].id;
    const tenantTables = [
      'users',
      'units',
      'items',
      'item_unit_conversions',
      'transporters',
      'transporter_ledger',
      'inventory_ledger',
      'customers',
      'invoices',
      'invoice_items',
      'customer_ledger',
      'salary_companies',
      'company_employees',
      'salary_credits',
      'vendors',
      'vendor_ledger',
      'dnd_records',
      'product_coupons',
      'activity_logs',
      'sync_outbox',
    ];
    for (const tbl of tenantTables) {
      await localPg.query(`UPDATE ${tbl} SET tenant_id = $1 WHERE tenant_id IS NULL`, [legacyTenantId]);
    }
    await seedDefaultUnitsForTenant(legacyTenantId);
  }

  console.log(
    isCloudMode
      ? '[Database] Cloud PostgreSQL schema initialized and ready!'
      : '[Database] Embedded PostgreSQL initialized successfully with ACID WAL persistence!'
  );
}

export async function seedDefaultUnitsForTenant(tenantId: string) {
  const defaultUnits = ['bora', 'katta', 'packet', 'piece', 'set', 'patty', 'jar'];
  for (const u of defaultUnits) {
    const existing = await localPg.query(
      `SELECT id FROM units WHERE tenant_id = $1 AND LOWER(name) = LOWER($2)`,
      [tenantId, u]
    );
    if (existing.rows.length === 0) {
      await localPg.query(`INSERT INTO units (id, tenant_id, name) VALUES ($1, $2, $3)`, [
        crypto.randomUUID(),
        tenantId,
        u,
      ]);
    }
  }
}

if (require.main === module) {
  initLocalDatabase()
    .then(() => {
      console.log('[Database] Setup completed.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Database] Init failed:', err);
      process.exit(1);
    });
}

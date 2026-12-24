import { localPg } from './initDb';
import { getRequiredTenantId, getTenantId } from './tenantContext';
import crypto from 'crypto';

function uuidv4() {
  return crypto.randomUUID();
}

function parseDateSafe(val?: any): Date | null {
  if (!val || val === 'undefined' || val === 'null' || typeof val !== 'string' || val.trim() === '') return null;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

export interface CompanyRecord {
  id: string;
  companyName: string;
  createdAt: Date;
}

export interface UserRecord {
  id: string;
  username: string;
  passwordHash: string;
  fullName: string;
  role: 'ADMIN' | 'READ_ONLY_ADMIN' | 'EMPLOYEE';
  isActive: boolean;
  createdAt: Date;
}

export interface UnitRecord {
  id: string;
  name: string;
  createdAt: Date;
}

export interface ItemUnitConversionRecord {
  id: string;
  unitId: string;
  unitName: string;
  multiplier: number;
  parentUnitId: string | null;
  parentUnitName?: string | null;
}

export interface ItemRecord {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  baseUnitId: string;
  baseUnitName: string;
  vendorId?: string | null;
  vendorName?: string | null;
  trackTransporter: boolean;
  costPricePerBaseUnit: number | null;
  kachaFreightRate?: number | null;
  pakkaFreightRate?: number | null;
  currentStockBaseQty: number;
  createdAt: Date;
  conversions?: ItemUnitConversionRecord[];
}

export interface VendorRecord {
  id: string;
  name: string;
  phone?: string | null;
  place?: string | null;
  currentBalance: number;
  createdAt: Date;
  updatedAt?: Date;
}

export interface VendorLedgerRecord {
  id: string;
  vendorId: string;
  entryType: 'PURCHASE_INWARD' | 'PAYMENT_MADE' | 'ADJUSTMENT';
  itemId?: string | null;
  itemName?: string | null;
  quantity?: number | null;
  unitName?: string | null;
  rate?: number | null;
  amount: number;
  runningBalance: number;
  date: Date;
  notes?: string | null;
}

export interface TransporterRecord {
  id: string;
  name: string;
  currentBalance: number;
  kachaBalance?: number;
  pakkaBalance?: number;
  createdAt: Date;
}

export interface CustomerRecord {
  id: string;
  name: string;
  place: string;
  currentBalance: number;
  creditScore?: number;
  createdAt: Date;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  customerId: string | null;
  customerName?: string | null;
  customerPlace?: string | null;
  paymentType: 'CASH' | 'ON_ACCOUNT';
  totalAmount: number;
  date: Date;
  notes: string | null;
  createdBy: string;
  createdAt: Date;
  items?: any[];
}

export interface SalaryCompanyRecord {
  id: string;
  name: string;
  contactPerson: string | null;
  notes: string | null;
  createdAt: Date;
  activeEmployeesCount?: number;
  totalMonthlySalary?: number;
  totalPendingDues?: number;
  overdueCount?: number;
}

export interface CompanyEmployeeRecord {
  id: string;
  companyId: string;
  companyName: string;
  name: string;
  designation: string | null;
  monthlySalary: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SalaryCreditRecord {
  id: string;
  companyId: string | null;
  companyName: string;
  companyEmployeeId: string | null;
  employeeName: string;
  month: number;
  year: number;
  salaryAmount: number;
  isCredited: boolean;
  creditedDate: Date | null;
  remarks: string | null;
  createdAt: Date;
  monthsOverdue?: number;
  isOverdue?: boolean;
}

export interface DndRecord {
  id: string;
  itemId: string;
  itemName?: string;
  itemSku?: string;
  enteredQty: number;
  enteredUnitId: string;
  enteredUnitName?: string;
  baseQty: number;
  status: 'PENDING' | 'CLEARED';
  date: Date;
  clearedAt: Date | null;
  createdAt: Date;
  updatedAt?: Date;
}

export interface DndSummaryItem {
  itemId: string;
  itemName: string;
  itemSku: string;
  baseUnitName: string;
  totalDndUsed: number;
  pendingToCollect: number;
  clearedQty?: number;
  clearedCount: number;
}

export interface ProductCouponRecord {
  id: string;
  itemId: string;
  itemName?: string;
  itemSku?: string;
  vendorId?: string | null;
  vendorName?: string | null;
  amount: number;
  date: Date;
  status: 'PENDING' | 'COLLECTED';
  collectedAt: Date | null;
  createdAt: Date;
  updatedAt?: Date;
}

export interface CouponSummaryItem {
  itemId: string;
  itemName: string;
  itemSku: string;
  vendorId?: string | null;
  vendorName?: string | null;
  totalCouponsAmount: number;
  pendingAmount: number;
  collectedAmount: number;
  couponsCount: number;
}

export interface SyncOutboxRecord {
  id: number;
  tableName: string;
  recordId: string;
  operation: string;
  payload: any;
  createdAt: Date;
}

export const db = {
  // -------------------------------------------------------------
  // COMPANY & ADMIN SETUP
  // -------------------------------------------------------------
  async getCompany(): Promise<CompanyRecord | null> {
    const tenantId = getTenantId();
    const res = tenantId
      ? await localPg.query<CompanyRecord>(
        `SELECT id, company_name as "companyName", created_at as "createdAt" FROM company_profiles WHERE id = $1`,
        [tenantId]
      )
      : await localPg.query<CompanyRecord>(
        `SELECT id, company_name as "companyName", created_at as "createdAt" FROM company_profiles LIMIT 1`
      );
    return res.rows[0] || null;
  },

  async findCompanyById(id: string): Promise<CompanyRecord | null> {
    const res = await localPg.query<CompanyRecord>(
      `SELECT id, company_name as "companyName", created_at as "createdAt" FROM company_profiles WHERE id = $1`,
      [id]
    );
    return res.rows[0] || null;
  },

  async findCompanyByName(name: string): Promise<CompanyRecord | null> {
    const res = await localPg.query<CompanyRecord>(
      `SELECT id, company_name as "companyName", created_at as "createdAt" FROM company_profiles WHERE LOWER(TRIM(company_name)) = LOWER(TRIM($1))`,
      [name]
    );
    return res.rows[0] || null;
  },

  async createCompany(name: string): Promise<CompanyRecord> {
    const id = uuidv4();
    const res = await localPg.query<CompanyRecord>(
      `INSERT INTO company_profiles (id, company_name) VALUES ($1, $2) RETURNING id, company_name as "companyName", created_at as "createdAt"`,
      [id, name]
    );
    return res.rows[0];
  },

  async countAdmins(): Promise<number> {
    const res = await localPg.query<{ count: string }>(`SELECT COUNT(*) as count FROM users WHERE role = 'ADMIN'`);
    return parseInt(res.rows[0].count, 10);
  },

  // -------------------------------------------------------------
  // USERS & EMPLOYEES
  // -------------------------------------------------------------
  async findUserByUsernameInCompany(tenantId: string, username: string): Promise<UserRecord | null> {
    const res = await localPg.query<UserRecord>(
      `SELECT id, username, password_hash as "passwordHash", full_name as "fullName", role, is_active as "isActive", created_at as "createdAt"
       FROM users WHERE tenant_id = $1 AND LOWER(username) = LOWER($2)`,
      [tenantId, username]
    );
    return res.rows[0] || null;
  },

  async findUserByUsername(username: string): Promise<UserRecord | null> {
    const tenantId = getRequiredTenantId();
    return this.findUserByUsernameInCompany(tenantId, username);
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<UserRecord>(
      `SELECT id, username, password_hash as "passwordHash", full_name as "fullName", role, is_active as "isActive", created_at as "createdAt"
       FROM users WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    );
    return res.rows[0] || null;
  },

  async createUserInCompany(
    tenantId: string,
    data: { username: string; passwordHash: string; fullName: string; role: 'ADMIN' | 'READ_ONLY_ADMIN' | 'EMPLOYEE' }
  ): Promise<UserRecord> {
    const id = uuidv4();
    const res = await localPg.query<UserRecord>(
      `INSERT INTO users (id, tenant_id, username, password_hash, full_name, role, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING id, username, password_hash as "passwordHash", full_name as "fullName", role, is_active as "isActive", created_at as "createdAt"`,
      [id, tenantId, data.username.toLowerCase(), data.passwordHash, data.fullName, data.role]
    );
    return res.rows[0];
  },

  async createUser(data: { username: string; passwordHash: string; fullName: string; role: 'ADMIN' | 'READ_ONLY_ADMIN' | 'EMPLOYEE' }): Promise<UserRecord> {
    const tenantId = getRequiredTenantId();
    return this.createUserInCompany(tenantId, data);
  },

  async listEmployees(): Promise<UserRecord[]> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<UserRecord>(
      `SELECT id, username, password_hash as "passwordHash", full_name as "fullName", role, is_active as "isActive", created_at as "createdAt"
       FROM users WHERE tenant_id = $1 AND role != 'ADMIN' ORDER BY created_at DESC`,
      [tenantId]
    );
    return res.rows;
  },

  async updateUser(
    id: string,
    data: {
      username?: string;
      fullName?: string;
      passwordHash?: string;
      isActive?: boolean;
      role?: 'ADMIN' | 'READ_ONLY_ADMIN' | 'EMPLOYEE';
    }
  ): Promise<UserRecord | null> {
    const tenantId = getRequiredTenantId();
    if (data.username) {
      const existing = await localPg.query<{ id: string }>(
        `SELECT id FROM users WHERE tenant_id = $1 AND LOWER(username) = LOWER($2) AND id != $3`,
        [tenantId, data.username.trim(), id]
      );
      if (existing.rows.length > 0) {
        throw new Error('Username is already taken by another account');
      }
    }

    let query = `UPDATE users SET updated_at = CURRENT_TIMESTAMP`;
    const params: any[] = [];
    let idx = 1;

    if (data.username) {
      query += `, username = $${idx++}`;
      params.push(data.username.trim());
    }
    if (data.fullName) {
      query += `, full_name = $${idx++}`;
      params.push(data.fullName.trim());
    }
    if (typeof data.isActive === 'boolean') {
      query += `, is_active = $${idx++}`;
      params.push(data.isActive);
    }
    if (data.passwordHash) {
      query += `, password_hash = $${idx++}`;
      params.push(data.passwordHash);
    }
    if (data.role) {
      query += `, role = $${idx++}`;
      params.push(data.role);
    }

    query += ` WHERE id = $${idx++} AND tenant_id = $${idx} RETURNING id, username, password_hash as "passwordHash", full_name as "fullName", role, is_active as "isActive", created_at as "createdAt"`;
    params.push(id, tenantId);

    const res = await localPg.query<UserRecord>(query, params);
    return res.rows[0] || null;
  },

  async updateEmployee(
    id: string,
    data: {
      username?: string;
      fullName?: string;
      isActive?: boolean;
      passwordHash?: string;
      role?: 'ADMIN' | 'READ_ONLY_ADMIN' | 'EMPLOYEE';
    }
  ): Promise<UserRecord | null> {
    return this.updateUser(id, data);
  },

  // -------------------------------------------------------------
  // ACTIVITY & AUDIT LOGS
  // -------------------------------------------------------------
  async logActivity(data: {
    userId: string;
    username: string;
    userFullName: string;
    userRole: string;
    actionType: string;
    entityType: string;
    entityId?: string;
    entityName?: string;
    description: string;
    amount?: number;
    details?: any;
  }) {
    try {
      const tenantId = getRequiredTenantId();
      const id = uuidv4();
      await localPg.query(
        `INSERT INTO activity_logs (
           id, tenant_id, user_id, username, user_full_name, user_role, action_type, entity_type, entity_id, entity_name, description, amount, details
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          id,
          tenantId,
          data.userId,
          data.username,
          data.userFullName,
          data.userRole,
          data.actionType,
          data.entityType,
          data.entityId || null,
          data.entityName || null,
          data.description,
          data.amount !== undefined ? Number(data.amount) : null,
          data.details ? JSON.stringify(data.details) : null,
        ]
      );
    } catch (err) {
      console.error('[ActivityLog] Failed to record activity log:', err);
    }
  },

  async getEmployeeActivityReport(params: {
    startDate?: string;
    endDate?: string;
    userId?: string;
  }) {
    const tenantId = getRequiredTenantId();
    let whereClause = `WHERE al.tenant_id = $1`;
    const queryParams: any[] = [tenantId];
    let idx = 2;

    if (params.startDate) {
      whereClause += ` AND al.created_at >= $${idx++}::timestamp`;
      queryParams.push(`${params.startDate} 00:00:00`);
    }
    if (params.endDate) {
      whereClause += ` AND al.created_at <= $${idx++}::timestamp`;
      queryParams.push(`${params.endDate} 23:59:59`);
    }
    if (params.userId && params.userId !== 'ALL') {
      whereClause += ` AND al.user_id = $${idx++}`;
      queryParams.push(params.userId);
    }

    const logsRes = await localPg.query<any>(
      `SELECT al.id, al.user_id as "userId", al.username, al.user_full_name as "userFullName",
              al.user_role as "userRole", al.action_type as "actionType", al.entity_type as "entityType",
              al.entity_id as "entityId", al.entity_name as "entityName", al.description,
              al.amount, al.details, al.created_at as "createdAt"
       FROM activity_logs al
       ${whereClause}
       ORDER BY al.created_at DESC`,
      queryParams
    );

    let totalActions = logsRes.rows.length;
    let totalBilled = 0;
    let invoiceCount = 0;
    let totalPaymentsCollected = 0;
    let paymentCount = 0;
    let totalInwards = 0;
    let inwardCount = 0;

    for (const log of logsRes.rows) {
      const amt = Number(log.amount || 0);
      if (log.actionType === 'CREATE_INVOICE' || log.actionType === 'INVOICE_GENERATED') {
        invoiceCount++;
        totalBilled += amt;
      } else if (log.actionType === 'CUSTOMER_PAYMENT' || log.actionType === 'RECORD_PAYMENT') {
        paymentCount++;
        totalPaymentsCollected += amt;
      } else if (log.actionType === 'STOCK_INWARD') {
        inwardCount++;
        totalInwards += amt;
      }
    }

    const staffRes = await localPg.query<any>(
      `SELECT id, username, full_name as "fullName", role FROM users WHERE tenant_id = $1 AND role != 'ADMIN' ORDER BY full_name ASC`,
      [tenantId]
    );

    return {
      summary: {
        totalActions,
        totalBilled,
        invoiceCount,
        totalPaymentsCollected,
        paymentCount,
        totalInwards,
        stockInwardsCount: inwardCount,
        inwardCount,
      },
      employees: staffRes.rows,
      staffList: staffRes.rows,
      logs: logsRes.rows,
    };
  },

  // -------------------------------------------------------------
  // UNITS
  // -------------------------------------------------------------
  async listUnits(): Promise<UnitRecord[]> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<UnitRecord>(
      `SELECT id, name, created_at as "createdAt" FROM units WHERE tenant_id = $1 ORDER BY name ASC`,
      [tenantId]
    );
    return res.rows;
  },

  async createUnit(name: string): Promise<UnitRecord> {
    const tenantId = getRequiredTenantId();
    const trimmed = name.trim().toLowerCase();
    const existing = await localPg.query<UnitRecord>(
      `SELECT id, name, created_at as "createdAt" FROM units WHERE tenant_id = $1 AND LOWER(name) = LOWER($2)`,
      [tenantId, trimmed]
    );
    if (existing.rows.length > 0) return existing.rows[0];

    const id = uuidv4();
    const res = await localPg.query<UnitRecord>(
      `INSERT INTO units (id, tenant_id, name) VALUES ($1, $2, $3) RETURNING id, name, created_at as "createdAt"`,
      [id, tenantId, trimmed]
    );
    return res.rows[0];
  },

  async findUnitById(id: string): Promise<UnitRecord | null> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<UnitRecord>(
      `SELECT id, name, created_at as "createdAt" FROM units WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    );
    return res.rows[0] || null;
  },

  // -------------------------------------------------------------
  // ITEMS & MULTI-TIER UNITS
  // -------------------------------------------------------------
  async listItems(): Promise<ItemRecord[]> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<ItemRecord>(`
      SELECT i.id, i.sku, i.name, i.description, i.base_unit_id as "baseUnitId",
             u.name as "baseUnitName", i.vendor_id as "vendorId", v.name as "vendorName",
             i.track_transporter as "trackTransporter",
             i.cost_price_per_base_unit as "costPricePerBaseUnit",
             i.kacha_freight_rate as "kachaFreightRate",
             i.pakka_freight_rate as "pakkaFreightRate",
             i.current_stock_base_qty as "currentStockBaseQty",
             i.created_at as "createdAt"
      FROM items i
      JOIN units u ON i.base_unit_id = u.id
      LEFT JOIN vendors v ON i.vendor_id = v.id
      WHERE i.tenant_id = $1
      ORDER BY i.name ASC
    `, [tenantId]);

    const items = res.rows;
    if (items.length === 0) return items;

    // Single batch query for all conversions across items (eliminates N+1 database queries)
    const convRes = await localPg.query<ItemUnitConversionRecord & { itemId: string }>(`
      SELECT c.item_id as "itemId", c.id, c.unit_id as "unitId", u.name as "unitName", c.multiplier,
             c.parent_unit_id as "parentUnitId", pu.name as "parentUnitName"
      FROM item_unit_conversions c
      JOIN units u ON c.unit_id = u.id
      LEFT JOIN units pu ON c.parent_unit_id = pu.id
      WHERE c.tenant_id = $1
      ORDER BY c.id ASC
    `, [tenantId]);

    const convMap = new Map<string, ItemUnitConversionRecord[]>();
    for (const c of convRes.rows) {
      const arr = convMap.get(c.itemId);
      if (arr) {
        arr.push(c);
      } else {
        convMap.set(c.itemId, [c]);
      }
    }

    for (const item of items) {
      item.conversions = convMap.get(item.id) || [];
    }

    return items;
  },

  async findItemById(id: string): Promise<ItemRecord | null> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<ItemRecord>(`
      SELECT i.id, i.sku, i.name, i.description, i.base_unit_id as "baseUnitId",
             u.name as "baseUnitName", i.vendor_id as "vendorId", v.name as "vendorName",
             i.track_transporter as "trackTransporter",
             i.cost_price_per_base_unit as "costPricePerBaseUnit",
             i.kacha_freight_rate as "kachaFreightRate",
             i.pakka_freight_rate as "pakkaFreightRate",
             i.current_stock_base_qty as "currentStockBaseQty",
             i.created_at as "createdAt"
      FROM items i
      JOIN units u ON i.base_unit_id = u.id
      LEFT JOIN vendors v ON i.vendor_id = v.id
      WHERE i.id = $1 AND i.tenant_id = $2
    `, [id, tenantId]);

    if (res.rows.length === 0) return null;
    const item = res.rows[0];

    const convRes = await localPg.query<ItemUnitConversionRecord>(`
      SELECT c.id, c.unit_id as "unitId", u.name as "unitName", c.multiplier,
             c.parent_unit_id as "parentUnitId", pu.name as "parentUnitName"
      FROM item_unit_conversions c
      JOIN units u ON c.unit_id = u.id
      LEFT JOIN units pu ON c.parent_unit_id = pu.id
      WHERE c.item_id = $1 AND c.tenant_id = $2
      ORDER BY c.id ASC
    `, [item.id, tenantId]);
    item.conversions = convRes.rows;

    return item;
  },

  async createItem(data: {
    sku: string;
    name: string;
    description?: string;
    baseUnitId: string;
    vendorId?: string | null;
    trackTransporter: boolean;
    costPricePerBaseUnit?: number | null;
    kachaFreightRate?: number | null;
    pakkaFreightRate?: number | null;
    conversions?: { unitId: string; multiplier: number; parentUnitId?: string }[];
  }): Promise<ItemRecord> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const res = await localPg.query<ItemRecord>(
      `INSERT INTO items (id, tenant_id, sku, name, description, base_unit_id, vendor_id, track_transporter, cost_price_per_base_unit, kacha_freight_rate, pakka_freight_rate, current_stock_base_qty)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0)
       RETURNING id, sku, name, description, base_unit_id as "baseUnitId", vendor_id as "vendorId", track_transporter as "trackTransporter",
                 cost_price_per_base_unit as "costPricePerBaseUnit", kacha_freight_rate as "kachaFreightRate", pakka_freight_rate as "pakkaFreightRate",
                 current_stock_base_qty as "currentStockBaseQty", created_at as "createdAt"`,
      [id, tenantId, data.sku, data.name, data.description || null, data.baseUnitId, data.vendorId || null, data.trackTransporter, data.costPricePerBaseUnit || null, data.kachaFreightRate || null, data.pakkaFreightRate || null]
    );
    const item = res.rows[0];

    if (data.conversions && data.conversions.length > 0) {
      for (const conv of data.conversions) {
        const convId = uuidv4();
        await localPg.query(
          `INSERT INTO item_unit_conversions (id, tenant_id, item_id, unit_id, multiplier, parent_unit_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [convId, tenantId, item.id, conv.unitId, conv.multiplier, conv.parentUnitId || null]
        );
      }
    }

    const fullItem = await this.findItemById(item.id);
    return fullItem!;
  },

  async updateItemPackagingUnits(
    itemId: string,
    conversions: { unitId: string; multiplier: number; parentUnitId?: string }[]
  ): Promise<ItemRecord> {
    const tenantId = getRequiredTenantId();
    await localPg.query(`DELETE FROM item_unit_conversions WHERE item_id = $1 AND tenant_id = $2`, [itemId, tenantId]);

    if (conversions && conversions.length > 0) {
      for (const conv of conversions) {
        const convId = uuidv4();
        await localPg.query(
          `INSERT INTO item_unit_conversions (id, tenant_id, item_id, unit_id, multiplier, parent_unit_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [convId, tenantId, itemId, conv.unitId, conv.multiplier, conv.parentUnitId || null]
        );
      }
    }

    const fullItem = await this.findItemById(itemId);
    return fullItem!;
  },

  async deleteItem(id: string): Promise<{ success: boolean }> {
    const tenantId = getRequiredTenantId();
    await localPg.query(`DELETE FROM dnd_records WHERE item_id = $1 AND tenant_id = $2`, [id, tenantId]);
    await localPg.query(`DELETE FROM product_coupons WHERE item_id = $1 AND tenant_id = $2`, [id, tenantId]);
    await localPg.query(`DELETE FROM invoice_items WHERE item_id = $1 AND tenant_id = $2`, [id, tenantId]);
    await localPg.query(`DELETE FROM inventory_ledger WHERE item_id = $1 AND tenant_id = $2`, [id, tenantId]);
    await localPg.query(`DELETE FROM item_unit_conversions WHERE item_id = $1 AND tenant_id = $2`, [id, tenantId]);
    await localPg.query(`UPDATE vendor_ledger SET item_id = NULL WHERE item_id = $1 AND tenant_id = $2`, [id, tenantId]);
    const res = await localPg.query(`DELETE FROM items WHERE id = $1 AND tenant_id = $2 RETURNING id`, [id, tenantId]);
    return { success: (res.rowCount || 0) > 0 };
  },

  async updateItemStock(itemId: string, deltaBaseQty: number) {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query(
      `UPDATE items SET current_stock_base_qty = current_stock_base_qty + $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND tenant_id = $3 RETURNING current_stock_base_qty as "currentStockBaseQty"`,
      [deltaBaseQty, itemId, tenantId]
    );
    return res.rows[0];
  },

  async updateItemPurchasePrice(itemId: string, purchasePrice: number, vendorId?: string | null): Promise<ItemRecord> {
    const tenantId = getRequiredTenantId();
    let query = `UPDATE items SET cost_price_per_base_unit = $1, updated_at = CURRENT_TIMESTAMP`;
    const params: any[] = [purchasePrice];
    let idx = 2;

    if (vendorId !== undefined) {
      query += `, vendor_id = $${idx++}`;
      params.push(vendorId || null);
    }

    query += ` WHERE id = $${idx++} AND tenant_id = $${idx++}
       RETURNING id, sku, name, description, base_unit_id as "baseUnitId", vendor_id as "vendorId", track_transporter as "trackTransporter",
                 cost_price_per_base_unit as "costPricePerBaseUnit", current_stock_base_qty as "currentStockBaseQty",
                 created_at as "createdAt", updated_at as "updatedAt"`;
    params.push(itemId, tenantId);

    const res = await localPg.query<ItemRecord>(query, params);
    if (res.rows[0]) {
      await this.enqueueOutbox('Item', itemId, 'UPDATE', { id: itemId, costPricePerBaseUnit: purchasePrice });
    }
    const fullItem = await this.findItemById(itemId);
    return fullItem || res.rows[0];
  },

  async updateItem(
    id: string,
    data: {
      sku?: string;
      name?: string;
      description?: string | null;
      baseUnitId?: string;
      vendorId?: string | null;
      trackTransporter?: boolean;
      costPricePerBaseUnit?: number | null;
      kachaFreightRate?: number | null;
      pakkaFreightRate?: number | null;
      conversions?: { unitId: string; multiplier: number; parentUnitId?: string }[];
    }
  ): Promise<ItemRecord> {
    const tenantId = getRequiredTenantId();
    const fields: string[] = ['updated_at = CURRENT_TIMESTAMP'];
    const params: any[] = [];
    let idx = 1;

    if (data.sku !== undefined) {
      fields.push(`sku = $${idx++}`);
      params.push(data.sku.trim());
    }
    if (data.name !== undefined) {
      fields.push(`name = $${idx++}`);
      params.push(data.name.trim());
    }
    if (data.description !== undefined) {
      fields.push(`description = $${idx++}`);
      params.push(data.description ? data.description.trim() : null);
    }
    if (data.baseUnitId !== undefined) {
      fields.push(`base_unit_id = $${idx++}`);
      params.push(data.baseUnitId);
    }
    if (data.vendorId !== undefined) {
      fields.push(`vendor_id = $${idx++}`);
      params.push(data.vendorId || null);
    }
    if (data.trackTransporter !== undefined) {
      fields.push(`track_transporter = $${idx++}`);
      params.push(data.trackTransporter);
    }
    if (data.costPricePerBaseUnit !== undefined) {
      fields.push(`cost_price_per_base_unit = $${idx++}`);
      params.push(data.costPricePerBaseUnit !== null && !isNaN(Number(data.costPricePerBaseUnit)) ? Number(data.costPricePerBaseUnit) : null);
    }
    if (data.kachaFreightRate !== undefined) {
      fields.push(`kacha_freight_rate = $${idx++}`);
      params.push(data.kachaFreightRate !== null && !isNaN(Number(data.kachaFreightRate)) ? Number(data.kachaFreightRate) : null);
    }
    if (data.pakkaFreightRate !== undefined) {
      fields.push(`pakka_freight_rate = $${idx++}`);
      params.push(data.pakkaFreightRate !== null && !isNaN(Number(data.pakkaFreightRate)) ? Number(data.pakkaFreightRate) : null);
    }

    params.push(id, tenantId);
    const query = `UPDATE items SET ${fields.join(', ')} WHERE id = $${idx++} AND tenant_id = $${idx} RETURNING id`;
    await localPg.query(query, params);

    if (data.conversions !== undefined) {
      await this.updateItemPackagingUnits(id, data.conversions);
    }

    await this.enqueueOutbox('Item', id, 'UPDATE', { id, ...data });

    const fullItem = await this.findItemById(id);
    if (!fullItem) throw new Error('Item not found after update');
    return fullItem;
  },

  // -------------------------------------------------------------
  // INVENTORY LEDGER (INWARD / OUTWARD)
  // -------------------------------------------------------------
  async recordInwardLedger(data: {
    itemId: string;
    transporterId?: string | null;
    vendorId?: string | null;
    enteredQty: number;
    enteredUnitId: string;
    baseQty: number;
    costPrice?: number | null;
    totalCost?: number | null;
    transporterAmount?: number | null;
    kachaQty?: number | null;
    pakkaQty?: number | null;
    date: Date;
    remarks?: string | null;
    createdByUserId: string;
  }): Promise<any> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const res = await localPg.query(
      `INSERT INTO inventory_ledger
       (id, tenant_id, item_id, transporter_id, vendor_id, movement_type, entered_qty, entered_unit_id, base_qty, cost_price, total_cost, transporter_amount, kacha_qty, pakka_qty, date, remarks, created_by_user_id)
       VALUES ($1, $2, $3, $4, $5, 'INWARD_PURCHASE', $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       RETURNING id, item_id as "itemId", transporter_id as "transporterId", vendor_id as "vendorId", movement_type as "movementType",
                 entered_qty as "enteredQty", entered_unit_id as "enteredUnitId", base_qty as "baseQty",
                 cost_price as "costPrice", total_cost as "totalCost", transporter_amount as "transporterAmount",
                 kacha_qty as "kachaQty", pakka_qty as "pakkaQty",
                 date, remarks`,
      [
        id,
        tenantId,
        data.itemId,
        data.transporterId || null,
        data.vendorId || null,
        data.enteredQty,
        data.enteredUnitId,
        data.baseQty,
        data.costPrice || null,
        data.totalCost || null,
        data.transporterAmount || null,
        data.kachaQty ?? 0,
        data.pakkaQty ?? 0,
        data.date,
        data.remarks || null,
        data.createdByUserId,
      ]
    );
    return res.rows[0];
  },

  async getInventoryHistory(params: { itemId?: string; startDate?: string; endDate?: string }): Promise<any[]> {
    const tenantId = getRequiredTenantId();
    let query = `
      SELECT l.id, l.item_id as "itemId", i.name as "itemName", u.name as "enteredUnitName",
             l.transporter_id as "transporterId", t.name as "transporterName",
             l.vendor_id as "vendorId", v.name as "vendorName",
             l.movement_type as "movementType", l.entered_qty as "enteredQty",
             l.kacha_qty as "kachaQty", l.pakka_qty as "pakkaQty",
             l.base_qty as "baseQty", l.cost_price as "costPrice", l.total_cost as "totalCost",
             l.transporter_amount as "transporterAmount", l.invoice_id as "invoiceId",
             l.date, l.remarks
      FROM inventory_ledger l
      JOIN items i ON l.item_id = i.id
      JOIN units u ON l.entered_unit_id = u.id
      LEFT JOIN transporters t ON l.transporter_id = t.id
      LEFT JOIN vendors v ON l.vendor_id = v.id
      WHERE l.tenant_id = $1
    `;
    const values: any[] = [tenantId];
    let idx = 2;

    if (params.itemId) {
      query += ` AND l.item_id = $${idx++}`;
      values.push(params.itemId);
    }
    const start = parseDateSafe(params.startDate);
    if (start) {
      query += ` AND l.date >= $${idx++}`;
      values.push(start);
    }
    const end = parseDateSafe(params.endDate);
    if (end) {
      end.setHours(23, 59, 59, 999);
      query += ` AND l.date <= $${idx++}`;
      values.push(end);
    }

    query += ` ORDER BY l.date DESC`;
    const res = await localPg.query(query, values);
    return res.rows;
  },

  async findInventoryLedgerById(id: string): Promise<any | null> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query(
      `SELECT l.id, l.item_id as "itemId", i.name as "itemName", u.name as "enteredUnitName",
              l.transporter_id as "transporterId", l.vendor_id as "vendorId",
              l.movement_type as "movementType", l.entered_qty as "enteredQty",
              l.entered_unit_id as "enteredUnitId", l.base_qty as "baseQty",
              l.cost_price as "costPrice", l.total_cost as "totalCost",
              l.transporter_amount as "transporterAmount",
              l.kacha_qty as "kachaQty", l.pakka_qty as "pakkaQty",
              l.date, l.remarks
       FROM inventory_ledger l
       JOIN items i ON l.item_id = i.id
       LEFT JOIN units u ON l.entered_unit_id = u.id
       WHERE l.id = $1 AND l.tenant_id = $2`,
      [id, tenantId]
    );
    return res.rows[0] || null;
  },

  async deleteInwardEntry(id: string): Promise<{
    deletedEntry: any;
    newStockBaseQty: number;
  }> {
    const tenantId = getRequiredTenantId();
    const entry = await this.findInventoryLedgerById(id);
    if (!entry) {
      throw new Error('Inward stock entry not found');
    }
    if (entry.movementType !== 'INWARD_PURCHASE') {
      throw new Error('Only inward stock entries can be deleted from here');
    }

    const item = await this.findItemById(entry.itemId);
    if (!item) {
      throw new Error('Associated item not found');
    }

    const entryBaseQty = Number(entry.baseQty || 0);
    const availableStock = Number(item.currentStockBaseQty || 0);
    if (entryBaseQty - availableStock > 1e-6) {
      throw new Error(
        `Cannot delete inward entry: entry quantity (${entryBaseQty} ${item.baseUnitName}) is greater than current available stock (${availableStock} ${item.baseUnitName}).`
      );
    }

    // Check and reverse linked vendor ledger entry (if any)
    if (entry.vendorId && Number(entry.totalCost || 0) > 0) {
      const costAmount = Number(entry.totalCost);
      let vendorLedgerRes = await localPg.query<any>(
        `SELECT id, amount, COALESCE(is_settled, FALSE) as "isSettled"
         FROM vendor_ledger
         WHERE inventory_ledger_id = $1 AND tenant_id = $2
         LIMIT 1`,
        [id, tenantId]
      );

      if (vendorLedgerRes.rows.length === 0) {
        vendorLedgerRes = await localPg.query<any>(
          `SELECT id, amount, COALESCE(is_settled, FALSE) as "isSettled"
           FROM vendor_ledger
           WHERE tenant_id = $1 AND vendor_id = $2 AND item_id = $3
             AND entry_type = 'PURCHASE_INWARD'
             AND ABS(amount - $4) < 0.01
             AND date = $5
           ORDER BY id ASC
           LIMIT 1`,
          [tenantId, entry.vendorId, entry.itemId, costAmount, entry.date]
        );
      }

      if (vendorLedgerRes.rows[0]?.isSettled) {
        throw new Error('Cannot delete inward entry because its linked vendor payable entry is already settled.');
      }

      if (vendorLedgerRes.rows[0]) {
        await localPg.query(`DELETE FROM vendor_ledger WHERE id = $1 AND tenant_id = $2`, [
          vendorLedgerRes.rows[0].id,
          tenantId,
        ]);
      }
      await this.updateVendorBalance(entry.vendorId, -costAmount);
    }

    // Check and reverse linked transporter ledger entry (if any)
    if (entry.transporterId) {
      const freightAmount = Number(entry.transporterAmount || 0);
      const kachaQty = Number(entry.kachaQty || 0);
      const pakkaQty = Number(entry.pakkaQty || 0);

      let transLedgerRes = await localPg.query<any>(
        `SELECT id FROM transporter_ledger WHERE inventory_ledger_id = $1 AND tenant_id = $2 LIMIT 1`,
        [id, tenantId]
      );

      if (transLedgerRes.rows.length === 0) {
        transLedgerRes = await localPg.query<any>(
          `SELECT id FROM transporter_ledger
           WHERE tenant_id = $1 AND transporter_id = $2 AND entry_type = 'FREIGHT_ACCRUAL'
             AND date = $3 AND ABS(amount - $4) < 0.01
             AND COALESCE(kacha_qty, 0) = $5 AND COALESCE(pakka_qty, 0) = $6
           ORDER BY id ASC
           LIMIT 1`,
          [tenantId, entry.transporterId, entry.date, freightAmount, kachaQty, pakkaQty]
        );
      }

      if (transLedgerRes.rows[0]) {
        await localPg.query(`DELETE FROM transporter_ledger WHERE id = $1 AND tenant_id = $2`, [
          transLedgerRes.rows[0].id,
          tenantId,
        ]);
      }

      await this.updateTransporterBalance(entry.transporterId, -freightAmount, -kachaQty, -pakkaQty);
    }

    // Decrement item stock and remove the inward ledger entry
    const updatedStock = (await this.updateItemStock(entry.itemId, -entryBaseQty)) as any;
    await localPg.query(`DELETE FROM inventory_ledger WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);

    await this.enqueueOutbox('InventoryLedger', id, 'DELETE', { id, itemId: entry.itemId, baseQty: entryBaseQty });

    return {
      deletedEntry: entry,
      newStockBaseQty: Number(updatedStock?.currentStockBaseQty ?? availableStock - entryBaseQty),
    };
  },

  // -------------------------------------------------------------
  // TRANSPORTERS (Admin Only)
  // -------------------------------------------------------------
  async listTransporters(): Promise<TransporterRecord[]> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<TransporterRecord>(`
      SELECT id, name, current_balance as "currentBalance",
             kacha_balance as "kachaBalance", pakka_balance as "pakkaBalance",
             created_at as "createdAt"
      FROM transporters WHERE tenant_id = $1 ORDER BY name ASC
    `, [tenantId]);
    return res.rows;
  },

  async findTransporterById(id: string): Promise<TransporterRecord | null> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<TransporterRecord>(`
      SELECT id, name, current_balance as "currentBalance",
             kacha_balance as "kachaBalance", pakka_balance as "pakkaBalance",
             created_at as "createdAt"
      FROM transporters WHERE id = $1 AND tenant_id = $2
    `, [id, tenantId]);
    return res.rows[0] || null;
  },

  async createTransporter(name: string): Promise<TransporterRecord> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const res = await localPg.query<TransporterRecord>(
      `INSERT INTO transporters (id, tenant_id, name, current_balance, kacha_balance, pakka_balance)
       VALUES ($1, $2, $3, 0, 0, 0)
       RETURNING id, name, current_balance as "currentBalance",
                 kacha_balance as "kachaBalance", pakka_balance as "pakkaBalance",
                 created_at as "createdAt"`,
      [id, tenantId, name.trim()]
    );
    return res.rows[0];
  },

  async updateTransporterBalance(id: string, deltaTotal: number, deltaKacha: number = 0, deltaPakka: number = 0) {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query(
      `UPDATE transporters
       SET current_balance = current_balance + $1,
           kacha_balance = kacha_balance + $2,
           pakka_balance = pakka_balance + $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND tenant_id = $5
       RETURNING id, current_balance as "currentBalance", kacha_balance as "kachaBalance", pakka_balance as "pakkaBalance"`,
      [deltaTotal, deltaKacha, deltaPakka, id, tenantId]
    );
    return res.rows[0];
  },

  async recordTransporterLedger(data: {
    transporterId: string;
    entryType: 'FREIGHT_ACCRUAL' | 'PAYMENT_MADE' | 'ADJUSTMENT';
    amount: number;
    kachaQty?: number | null;
    pakkaQty?: number | null;
    unitName?: string | null;
    runningBalance: number;
    date: Date;
    notes?: string | null;
    inventoryLedgerId?: string | null;
  }): Promise<any> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const res = await localPg.query(
      `INSERT INTO transporter_ledger (id, tenant_id, transporter_id, entry_type, amount, kacha_qty, pakka_qty, unit_name, running_balance, date, notes, inventory_ledger_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id, transporter_id as "transporterId", entry_type as "entryType", amount,
                 kacha_qty as "kachaQty", pakka_qty as "pakkaQty", unit_name as "unitName",
                 running_balance as "runningBalance", date, notes`,
      [
        id,
        tenantId,
        data.transporterId,
        data.entryType,
        data.amount,
        data.kachaQty ?? 0,
        data.pakkaQty ?? 0,
        data.unitName || null,
        data.runningBalance,
        data.date,
        data.notes || null,
        data.inventoryLedgerId || null,
      ]
    );
    return res.rows[0];
  },

  async getTransporterLedger(transporterId: string, startDate?: string, endDate?: string) {
    const tenantId = getRequiredTenantId();
    let query = `
      SELECT id, transporter_id as "transporterId", entry_type as "entryType",
             amount, kacha_qty as "kachaQty", pakka_qty as "pakkaQty", unit_name as "unitName",
             running_balance as "runningBalance", date, notes
      FROM transporter_ledger
      WHERE transporter_id = $1 AND tenant_id = $2
    `;
    const values: any[] = [transporterId, tenantId];
    let idx = 3;

    const start = parseDateSafe(startDate);
    if (start) {
      query += ` AND date >= $${idx++}`;
      values.push(start);
    }
    const end = parseDateSafe(endDate);
    if (end) {
      end.setHours(23, 59, 59, 999);
      query += ` AND date <= $${idx++}`;
      values.push(end);
    }

    query += ` ORDER BY date ASC`;
    const res = await localPg.query(query, values);
    const transporter = await this.findTransporterById(transporterId);

    return { transporter, entries: res.rows };
  },

  // -------------------------------------------------------------
  // VENDORS & PAYABLES
  // -------------------------------------------------------------
  async listVendors(): Promise<VendorRecord[]> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<VendorRecord>(`
      SELECT id, name, phone, place, current_balance as "currentBalance", created_at as "createdAt", updated_at as "updatedAt"
      FROM vendors WHERE tenant_id = $1 ORDER BY name ASC
    `, [tenantId]);
    return res.rows;
  },

  async findVendorById(id: string): Promise<VendorRecord | null> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<VendorRecord>(`
      SELECT id, name, phone, place, current_balance as "currentBalance", created_at as "createdAt", updated_at as "updatedAt"
      FROM vendors WHERE id = $1 AND tenant_id = $2
    `, [id, tenantId]);
    return res.rows[0] || null;
  },

  async createVendor(data: { name: string; phone?: string | null; place?: string | null }): Promise<VendorRecord> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const res = await localPg.query<VendorRecord>(
      `INSERT INTO vendors (id, tenant_id, name, phone, place, current_balance)
       VALUES ($1, $2, $3, $4, $5, 0)
       RETURNING id, name, phone, place, current_balance as "currentBalance", created_at as "createdAt", updated_at as "updatedAt"`,
      [id, tenantId, data.name.trim(), data.phone?.trim() || null, data.place?.trim() || null]
    );
    return res.rows[0];
  },

  async deleteVendor(id: string): Promise<{ success: boolean }> {
    const tenantId = getRequiredTenantId();
    await localPg.query(`DELETE FROM vendor_ledger WHERE vendor_id = $1 AND tenant_id = $2`, [id, tenantId]);
    await localPg.query(`UPDATE items SET vendor_id = NULL WHERE vendor_id = $1 AND tenant_id = $2`, [id, tenantId]);
    await localPg.query(`UPDATE inventory_ledger SET vendor_id = NULL WHERE vendor_id = $1 AND tenant_id = $2`, [id, tenantId]);
    const res = await localPg.query(`DELETE FROM vendors WHERE id = $1 AND tenant_id = $2 RETURNING id`, [id, tenantId]);
    await this.enqueueOutbox('Vendor', id, 'DELETE', { id });
    return { success: (res.rowCount || 0) > 0 };
  },

  async updateVendorBalance(id: string, deltaAmount: number): Promise<{ id: string; currentBalance: number }> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<{ id: string; currentBalance: number }>(
      `UPDATE vendors
       SET current_balance = current_balance + $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND tenant_id = $3
       RETURNING id, current_balance as "currentBalance"`,
      [deltaAmount, id, tenantId]
    );
    return res.rows[0];
  },

  async recordVendorLedger(data: {
    vendorId: string;
    entryType: 'PURCHASE_INWARD' | 'PAYMENT_MADE' | 'ADJUSTMENT';
    itemId?: string | null;
    quantity?: number | null;
    unitName?: string | null;
    rate?: number | null;
    amount: number;
    runningBalance: number;
    date: Date;
    notes?: string | null;
    inventoryLedgerId?: string | null;
  }): Promise<any> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const res = await localPg.query(
      `INSERT INTO vendor_ledger (id, tenant_id, vendor_id, entry_type, item_id, quantity, unit_name, rate, amount, running_balance, date, notes, inventory_ledger_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING id, vendor_id as "vendorId", entry_type as "entryType", item_id as "itemId",
                 quantity, unit_name as "unitName", rate, amount, running_balance as "runningBalance",
                 date, notes`,
      [
        id,
        tenantId,
        data.vendorId,
        data.entryType,
        data.itemId || null,
        data.quantity ?? null,
        data.unitName || null,
        data.rate ?? null,
        data.amount,
        data.runningBalance,
        data.date,
        data.notes || null,
        data.inventoryLedgerId || null,
      ]
    );
    return res.rows[0];
  },

  async getVendorLedger(vendorId: string, startDate?: string, endDate?: string) {
    const tenantId = getRequiredTenantId();
    let query = `
      SELECT vl.id, vl.vendor_id as "vendorId", vl.entry_type as "entryType",
             vl.item_id as "itemId", i.name as "itemName",
             vl.quantity, vl.unit_name as "unitName", vl.rate, vl.amount,
             vl.running_balance as "runningBalance", vl.date, vl.notes
      FROM vendor_ledger vl
      LEFT JOIN items i ON vl.item_id = i.id
      WHERE vl.vendor_id = $1 AND vl.tenant_id = $2
    `;
    const values: any[] = [vendorId, tenantId];
    let idx = 3;

    const start = parseDateSafe(startDate);
    if (start) {
      query += ` AND vl.date >= $${idx++}`;
      values.push(start);
    }
    const end = parseDateSafe(endDate);
    if (end) {
      end.setHours(23, 59, 59, 999);
      query += ` AND vl.date <= $${idx++}`;
      values.push(end);
    }

    query += ` ORDER BY vl.date ASC, vl.id ASC`;
    const res = await localPg.query(query, values);
    const vendor = await this.findVendorById(vendorId);

    return { vendor, entries: res.rows };
  },

  async recordVendorTransaction(data: {
    vendorId: string;
    type: 'WITHDRAW' | 'DEPOSIT';
    amount: number;
    date?: string | Date;
    description?: string | null;
    underReview?: boolean;
  }) {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    let transDate = new Date();
    if (data.date) {
      const parsed = new Date(data.date);
      const todayStr = new Date().toISOString().slice(0, 10);
      const dateStr = typeof data.date === 'string' ? data.date.slice(0, 10) : parsed.toISOString().slice(0, 10);
      if (dateStr === todayStr) {
        transDate = new Date();
      } else {
        transDate = parsed;
      }
    }

    const vendor = await this.findVendorById(data.vendorId);
    if (!vendor) throw new Error('Vendor not found');

    const cleanAmount = Math.abs(Number(data.amount));
    if (!cleanAmount || cleanAmount <= 0) {
      throw new Error('Transaction amount must be greater than zero');
    }

    // WITHDRAW = debit = we owe vendor more (+delta)
    // DEPOSIT = credit = we owe vendor less (-delta)
    const delta = data.type === 'WITHDRAW' ? cleanAmount : -cleanAmount;
    const entryType = data.type === 'WITHDRAW' ? 'PURCHASE_INWARD' : 'PAYMENT_MADE';
    const updatedVendor = await this.updateVendorBalance(data.vendorId, delta);
    const runningBal = Number(updatedVendor.currentBalance);

    const res = await localPg.query(
      `INSERT INTO vendor_ledger (id, tenant_id, vendor_id, entry_type, amount, running_balance, date, notes, under_review, is_settled)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE)
       RETURNING id, vendor_id as "vendorId", entry_type as "entryType", amount, running_balance as "runningBalance", date, notes, under_review as "underReview", is_settled as "isSettled"`,
      [id, tenantId, data.vendorId, entryType, cleanAmount, runningBal, transDate, data.description || null, !!data.underReview]
    );

    await this.enqueueOutbox('VendorLedger', id, 'INSERT', {
      vendorId: data.vendorId,
      amount: cleanAmount,
      type: data.type,
      date: transDate,
    });

    return res.rows[0];
  },

  async updateVendorTransaction(
    id: string,
    data: {
      amount?: number;
      type?: 'WITHDRAW' | 'DEPOSIT';
      date?: string | Date;
      description?: string;
      underReview?: boolean;
    },
    user?: { id: string; username: string; fullName: string; role: string }
  ) {
    const tenantId = getRequiredTenantId();
    const existing = await localPg.query<any>(
      `SELECT * FROM vendor_ledger WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    );
    if (!existing.rows[0]) throw new Error('Transaction not found');
    const row = existing.rows[0];
    if (row.is_settled) throw new Error('Cannot edit a settled transaction');
    if (row.item_id || row.entry_type === 'PURCHASE_INWARD') {
      throw new Error('This transaction is linked to a stock purchase inward. To edit it, please edit the inventory inward record.');
    }

    let oldDelta = 0;
    const oldIsWithdraw = row.entry_type === 'PURCHASE_INWARD' || row.entry_type === 'WITHDRAW';
    const oldType = oldIsWithdraw ? 'WITHDRAW' : 'DEPOSIT';
    const oldAmount = Number(row.amount);
    if (oldIsWithdraw) {
      oldDelta = oldAmount;
    } else {
      oldDelta = -oldAmount;
    }

    const newType = data.type || oldType;
    const newAmount = data.amount !== undefined ? Number(data.amount) : oldAmount;
    const newDelta = newType === 'WITHDRAW' ? newAmount : -newAmount;

    const balanceAdjustment = newDelta - oldDelta;
    if (balanceAdjustment !== 0) {
      await this.updateVendorBalance(row.vendor_id, balanceAdjustment);
    }

    const newDate = data.date ? new Date(data.date) : new Date(row.date);
    const newDesc = data.description !== undefined ? data.description : row.notes;
    const newUnderReview = data.underReview !== undefined ? data.underReview : row.under_review;
    const newEntryType = newType === 'WITHDRAW' ? 'PURCHASE_INWARD' : 'PAYMENT_MADE';

    const res = await localPg.query(
      `UPDATE vendor_ledger
       SET amount = $1, entry_type = $2, date = $3, notes = $4, under_review = $5
       WHERE id = $6 AND tenant_id = $7
       RETURNING id, vendor_id as "vendorId", entry_type as "entryType", amount, running_balance as "runningBalance", date, notes, under_review as "underReview", is_settled as "isSettled"`,
      [newAmount, newEntryType, newDate, newDesc, newUnderReview, id, tenantId]
    );

    const vendor = await this.findVendorById(row.vendor_id);

    // Track changes for audit report
    const changes: string[] = [];
    if (newType !== oldType) {
      changes.push(`Type: ${oldType} → ${newType}`);
    }
    if (Math.abs(newAmount - oldAmount) > 0.001) {
      changes.push(`Amount: ₹${oldAmount.toFixed(2)} → ₹${newAmount.toFixed(2)}`);
    }
    const oldDateStr = new Date(row.date).toISOString().slice(0, 10);
    const newDateStr = newDate.toISOString().slice(0, 10);
    if (oldDateStr !== newDateStr) {
      changes.push(`Date: ${oldDateStr} → ${newDateStr}`);
    }
    if (data.description !== undefined && data.description !== (row.notes || '')) {
      changes.push(`Notes updated`);
    }

    const descText = `Edited vendor transaction for ${vendor?.name || 'Vendor'}: ${changes.length > 0 ? changes.join(', ') : 'Details modified'
      }`;

    // Log to Employee Daily Activity & Audit Report
    await this.logActivity({
      userId: user?.id || 'system',
      username: user?.username || 'admin',
      userFullName: user?.fullName || 'Administrator',
      userRole: user?.role || 'ADMIN',
      actionType: 'EDIT_TRANSACTION',
      entityType: 'VENDOR_TRANSACTION',
      entityId: id,
      entityName: vendor?.name || 'Vendor',
      description: descText,
      amount: newAmount,
      details: {
        transactionId: id,
        vendorId: row.vendor_id,
        vendorName: vendor?.name,
        oldAmount,
        newAmount,
        oldType,
        newType,
        changes,
      },
    });

    return res.rows[0];
  },

  async getVendorTransactions(vendorId: string, includeSettled = false) {
    const tenantId = getRequiredTenantId();
    const vendor = await this.findVendorById(vendorId);
    if (!vendor) throw new Error('Vendor not found');

    let query = `
      SELECT vl.id, vl.vendor_id as "vendorId", vl.entry_type as "entryType",
             vl.item_id as "itemId", i.name as "itemName",
             vl.quantity, vl.unit_name as "unitName", vl.rate,
             vl.amount, vl.running_balance as "runningBalance", vl.date, vl.notes,
             COALESCE(vl.under_review, FALSE) as "underReview",
             COALESCE(vl.is_settled, FALSE) as "isSettled",
             vl.settled_at as "settledAt",
             vl.settlement_id as "settlementId",
             COALESCE(vl.rounding_amount, 0) as "roundingAmount"
      FROM vendor_ledger vl
      LEFT JOIN items i ON vl.item_id = i.id
      WHERE vl.vendor_id = $1 AND vl.tenant_id = $2
    `;
    if (!includeSettled) {
      query += ` AND COALESCE(vl.is_settled, FALSE) = FALSE`;
    }
    query += ` ORDER BY vl.date DESC, vl.id DESC`;

    const res = await localPg.query<any>(query, [vendorId, tenantId]);

    const entries = res.rows.map((row: any) => {
      let isWithdraw = row.entryType === 'PURCHASE_INWARD' || row.entryType === 'WITHDRAW' || row.entryType === 'INVOICE_DEBIT';
      let isDeposit = row.entryType === 'PAYMENT_MADE' || row.entryType === 'DEPOSIT' || row.entryType === 'ROUND_OFF' || row.entryType === 'PAYMENT_CREDIT';

      const amt = Number(row.amount || 0);
      if (row.entryType === 'ADJUSTMENT') {
        if (amt >= 0) {
          isWithdraw = true;
        } else {
          isDeposit = true;
        }
      }

      return {
        id: row.id,
        vendorId: row.vendorId,
        itemId: row.itemId,
        itemName: row.itemName,
        quantity: row.quantity,
        unitName: row.unitName,
        rate: row.rate,
        entryType: row.entryType,
        date: row.date,
        withdrawAmt: isWithdraw ? Math.abs(amt) : 0,
        depositAmt: isDeposit ? Math.abs(amt) : 0,
        amount: Math.abs(amt),
        runningBalance: Number(row.runningBalance || 0),
        description: row.notes || (row.itemName ? `Inward: ${row.itemName} (${row.quantity || ''} ${row.unitName || ''})` : ''),
        notes: row.notes || '',
        underReview: !!row.underReview,
        isSettled: !!row.isSettled,
        settledAt: row.settledAt,
        settlementId: row.settlementId,
        roundingAmount: Number(row.roundingAmount || 0),
      };
    });

    return { vendor, entries };
  },

  async settleVendorTransactions(params: {
    vendorId: string;
    transactionIds: string[];
    roundingAmount: number;
    settlementDate?: string | Date;
  }) {
    const tenantId = getRequiredTenantId();
    const { vendorId, transactionIds, roundingAmount } = params;
    if (!transactionIds || transactionIds.length === 0) {
      throw new Error('Please select at least one transaction to settle');
    }

    const vendor = await this.findVendorById(vendorId);
    if (!vendor) throw new Error('Vendor not found');

    const res = await localPg.query<any>(
      `SELECT id, vendor_id, entry_type, amount, is_settled
       FROM vendor_ledger
       WHERE id = ANY($1) AND vendor_id = $2 AND tenant_id = $3`,
      [transactionIds, vendorId, tenantId]
    );

    if (res.rows.length !== transactionIds.length) {
      throw new Error('One or more selected transactions were not found for this vendor');
    }

    for (const row of res.rows) {
      if (row.is_settled) {
        throw new Error(`Transaction ${row.id} is already settled`);
      }
    }

    let totalWithdraw = 0;
    let totalDeposit = 0;
    for (const row of res.rows) {
      const amt = Number(row.amount || 0);
      let isWithdraw = row.entry_type === 'PURCHASE_INWARD' || row.entry_type === 'WITHDRAW' || row.entry_type === 'INVOICE_DEBIT';
      if (row.entry_type === 'ADJUSTMENT') {
        if (amt >= 0) isWithdraw = true;
      }
      if (isWithdraw) {
        totalWithdraw += Math.abs(amt);
      } else {
        totalDeposit += Math.abs(amt);
      }
    }

    const balanceAmt = totalWithdraw - totalDeposit;
    const remaining = balanceAmt - Number(roundingAmount || 0);
    if (Math.abs(remaining) > 0.01) {
      throw new Error(
        `Cannot settle: Remaining balance after rounding is ₹${remaining.toFixed(2)}. Balance must be 0.00 to settle.`
      );
    }

    const settlementId = uuidv4();
    const sDate = params.settlementDate ? new Date(params.settlementDate) : new Date();

    await localPg.query(
      `UPDATE vendor_ledger
       SET is_settled = TRUE, settled_at = $1, settlement_id = $2
       WHERE id = ANY($3) AND tenant_id = $4`,
      [sDate, settlementId, transactionIds, tenantId]
    );

    const roundOff = Number(roundingAmount || 0);
    if (roundOff !== 0) {
      const updatedVendor = await this.updateVendorBalance(vendorId, -roundOff);

      const roundOffLedgerId = uuidv4();
      await localPg.query(
        `INSERT INTO vendor_ledger (
           id, tenant_id, vendor_id, entry_type, amount, running_balance, date, notes, is_settled, settled_at, settlement_id, rounding_amount
         )
         VALUES ($1, $2, $3, 'ROUND_OFF', $4, $5, $6, $7, TRUE, $8, $9, $10)`,
        [
          roundOffLedgerId,
          tenantId,
          vendorId,
          Math.abs(roundOff),
          Number(updatedVendor.currentBalance),
          sDate,
          `Settlement Round-off / Adjustment (Settlement #${settlementId.slice(0, 8)})`,
          sDate,
          settlementId,
          roundOff,
        ]
      );
    }

    return {
      success: true,
      settlementId,
      settledAt: sDate,
      settledCount: transactionIds.length,
      roundingAmount: roundOff,
      totalWithdraw,
      totalDeposit,
      remainingBalance: 0,
    };
  },

  // -------------------------------------------------------------
  // CUSTOMERS & BILLING
  // -------------------------------------------------------------
  async listCustomers(): Promise<CustomerRecord[]> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<CustomerRecord>(`
      SELECT id, name, place, current_balance as "currentBalance", COALESCE(credit_score, 1)::numeric as "creditScore", created_at as "createdAt"
      FROM customers WHERE tenant_id = $1 ORDER BY name ASC
    `, [tenantId]);
    return res.rows;
  },

  async findCustomerById(id: string): Promise<CustomerRecord | null> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<CustomerRecord>(`
      SELECT id, name, place, current_balance as "currentBalance", COALESCE(credit_score, 1)::numeric as "creditScore", created_at as "createdAt"
      FROM customers WHERE id = $1 AND tenant_id = $2
    `, [id, tenantId]);
    return res.rows[0] || null;
  },

  async createCustomer(name: string, place: string): Promise<CustomerRecord> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const res = await localPg.query<CustomerRecord>(
      `INSERT INTO customers (id, tenant_id, name, place, current_balance)
       VALUES ($1, $2, $3, $4, 0)
       RETURNING id, name, place, current_balance as "currentBalance", created_at as "createdAt"`,
      [id, tenantId, name.trim(), place.trim()]
    );
    return res.rows[0];
  },

  async updateCustomerBalance(id: string, delta: number): Promise<{ id: string; currentBalance: number }> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<{ id: string; currentBalance: number }>(
      `UPDATE customers SET current_balance = current_balance + $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND tenant_id = $3 RETURNING id, current_balance as "currentBalance"`,
      [delta, id, tenantId]
    );
    return res.rows[0];
  },

  async recordCustomerLedger(data: {
    customerId: string;
    invoiceId?: string | null;
    entryType: 'INVOICE_DEBIT' | 'PAYMENT_CREDIT';
    amount: number;
    runningBalance: number;
    date: Date;
    description?: string | null;
  }): Promise<any> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const res = await localPg.query(
      `INSERT INTO customer_ledger (id, tenant_id, customer_id, invoice_id, entry_type, amount, running_balance, date, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, customer_id as "customerId", invoice_id as "invoiceId", entry_type as "entryType", amount, running_balance as "runningBalance", date, description`,
      [id, tenantId, data.customerId, data.invoiceId || null, data.entryType, data.amount, data.runningBalance, data.date, data.description || null]
    );
    return res.rows[0];
  },

  async getCustomerLedger(customerId: string, startDate?: string, endDate?: string) {
    const tenantId = getRequiredTenantId();
    let query = `
      SELECT id, customer_id as "customerId", invoice_id as "invoiceId", entry_type as "entryType",
             amount, running_balance as "runningBalance", date, description,
             COALESCE(under_review, FALSE) as "underReview",
             COALESCE(is_settled, FALSE) as "isSettled"
      FROM customer_ledger
      WHERE customer_id = $1 AND tenant_id = $2
    `;
    const values: any[] = [customerId, tenantId];
    let idx = 3;

    const start = parseDateSafe(startDate);
    if (start) {
      query += ` AND date >= $${idx++}`;
      values.push(start);
    }
    const end = parseDateSafe(endDate);
    if (end) {
      end.setHours(23, 59, 59, 999);
      query += ` AND date <= $${idx++}`;
      values.push(end);
    }

    query += ` ORDER BY date ASC`;
    const res = await localPg.query(query, values);
    const customer = await this.findCustomerById(customerId);

    return { customer, entries: res.rows };
  },

  async recordCustomerTransaction(data: {
    customerId: string;
    type: 'WITHDRAW' | 'DEPOSIT';
    amount: number;
    date?: string | Date;
    description?: string | null;
    underReview?: boolean;
    creditScore?: number;
  }) {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const transDate = data.date ? new Date(data.date) : new Date();
    const customer = await this.findCustomerById(data.customerId);
    if (!customer) throw new Error('Customer not found');

    if (data.creditScore !== undefined) {
      await localPg.query(`UPDATE customers SET credit_score = $1 WHERE id = $2 AND tenant_id = $3`, [Number(data.creditScore), data.customerId, tenantId]);
    }

    // WITHDRAW = debit = customer owes more (+delta)
    // DEPOSIT = credit = customer owes less (-delta)
    const delta = data.type === 'WITHDRAW' ? Number(data.amount) : -Number(data.amount);
    const entryType = data.type === 'WITHDRAW' ? 'INVOICE_DEBIT' : 'PAYMENT_CREDIT';
    const updatedCust = await this.updateCustomerBalance(data.customerId, delta);
    const runningBal = Number(updatedCust.currentBalance);

    const res = await localPg.query(
      `INSERT INTO customer_ledger (id, tenant_id, customer_id, entry_type, amount, running_balance, date, description, under_review, is_settled)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE)
       RETURNING id, customer_id as "customerId", entry_type as "entryType", amount, running_balance as "runningBalance", date, description, under_review as "underReview", is_settled as "isSettled"`,
      [id, tenantId, data.customerId, entryType, Number(data.amount), runningBal, transDate, data.description || null, !!data.underReview]
    );

    await this.enqueueOutbox('CustomerLedger', id, 'INSERT', {
      customerId: data.customerId,
      amount: data.amount,
      type: data.type,
      date: transDate,
    });

    return res.rows[0];
  },

  async updateCustomerTransaction(
    id: string,
    data: {
      amount?: number;
      type?: 'WITHDRAW' | 'DEPOSIT';
      date?: string | Date;
      description?: string;
      underReview?: boolean;
    },
    user?: { id: string; username: string; fullName: string; role: string }
  ) {
    const tenantId = getRequiredTenantId();
    const existing = await localPg.query<any>(
      `SELECT * FROM customer_ledger WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    );
    if (!existing.rows[0]) throw new Error('Transaction not found');
    const row = existing.rows[0];
    if (row.is_settled) throw new Error('Cannot edit a settled transaction');
    if (row.invoice_id || row.entry_type === 'INVOICE_DEBIT') {
      throw new Error('This transaction was generated from an invoice. To edit it, please edit the invoice itself.');
    }

    let oldDelta = 0;
    const oldIsWithdraw = row.entry_type === 'INVOICE_DEBIT' || row.entry_type === 'WITHDRAW';
    const oldType = oldIsWithdraw ? 'WITHDRAW' : 'DEPOSIT';
    const oldAmount = Number(row.amount);
    if (oldIsWithdraw) {
      oldDelta = oldAmount;
    } else {
      oldDelta = -oldAmount;
    }

    const newType = data.type || oldType;
    const newAmount = data.amount !== undefined ? Number(data.amount) : oldAmount;
    const newDelta = newType === 'WITHDRAW' ? newAmount : -newAmount;

    const balanceAdjustment = newDelta - oldDelta;
    if (balanceAdjustment !== 0) {
      await this.updateCustomerBalance(row.customer_id, balanceAdjustment);
    }

    const newDate = data.date ? new Date(data.date) : new Date(row.date);
    const newDesc = data.description !== undefined ? data.description : row.description;
    const newUnderReview = data.underReview !== undefined ? data.underReview : row.under_review;
    const newEntryType = newType === 'WITHDRAW' ? 'INVOICE_DEBIT' : 'PAYMENT_CREDIT';

    const res = await localPg.query(
      `UPDATE customer_ledger
       SET amount = $1, entry_type = $2, date = $3, description = $4, under_review = $5
       WHERE id = $6 AND tenant_id = $7
       RETURNING id, customer_id as "customerId", entry_type as "entryType", amount, running_balance as "runningBalance", date, description, under_review as "underReview", is_settled as "isSettled"`,
      [newAmount, newEntryType, newDate, newDesc, newUnderReview, id, tenantId]
    );

    const customer = await this.findCustomerById(row.customer_id);

    // Track changes for audit report
    const changes: string[] = [];
    if (newType !== oldType) {
      changes.push(`Type: ${oldType} → ${newType}`);
    }
    if (Math.abs(newAmount - oldAmount) > 0.001) {
      changes.push(`Amount: ₹${oldAmount.toFixed(2)} → ₹${newAmount.toFixed(2)}`);
    }
    const oldDateStr = new Date(row.date).toISOString().slice(0, 10);
    const newDateStr = newDate.toISOString().slice(0, 10);
    if (oldDateStr !== newDateStr) {
      changes.push(`Date: ${oldDateStr} → ${newDateStr}`);
    }
    if (data.description !== undefined && data.description !== (row.description || '')) {
      changes.push(`Notes updated`);
    }

    const descText = `Edited customer transaction for ${customer?.name || 'Customer'}: ${changes.length > 0 ? changes.join(', ') : 'Details modified'
      }${newAmount === 0 && newDesc ? ` (Reason: ${newDesc})` : ''}`;

    // Log to Employee Daily Activity & Audit Report
    await this.logActivity({
      userId: user?.id || 'system',
      username: user?.username || 'admin',
      userFullName: user?.fullName || 'Administrator',
      userRole: user?.role || 'ADMIN',
      actionType: 'EDIT_TRANSACTION',
      entityType: 'CUSTOMER_TRANSACTION',
      entityId: id,
      entityName: customer?.name || 'Customer',
      description: descText,
      amount: newAmount,
      details: {
        transactionId: id,
        customerId: row.customer_id,
        customerName: customer?.name,
        oldAmount,
        newAmount,
        oldType,
        newType,
        changes,
      },
    });

    return res.rows[0];
  },

  async getCustomerTransactions(customerId: string, includeSettled = false) {
    const tenantId = getRequiredTenantId();
    const customer = await this.findCustomerById(customerId);
    if (!customer) throw new Error('Customer not found');

    const mapEntry = (row: any) => {
      const isWithdraw = row.entryType === 'INVOICE_DEBIT' || row.entryType === 'WITHDRAW';
      const isDeposit = row.entryType === 'PAYMENT_CREDIT' || row.entryType === 'DEPOSIT' || row.entryType === 'ROUND_OFF';
      const amt = Number(row.amount || 0);

      return {
        id: row.id,
        customerId: row.customerId,
        invoiceId: row.invoiceId,
        entryType: row.entryType,
        date: row.date,
        withdrawAmt: isWithdraw ? amt : 0,
        depositAmt: isDeposit ? amt : 0,
        amount: amt,
        runningBalance: Number(row.runningBalance || 0),
        description: row.description || '',
        underReview: !!row.underReview,
        isSettled: !!row.isSettled,
        settledAt: row.settledAt,
        settlementId: row.settlementId,
        roundingAmount: Number(row.roundingAmount || 0),
      };
    };

    // 1. Fetch active unsettled entries
    const unsettledRes = await localPg.query<any>(
      `SELECT id, customer_id as "customerId", invoice_id as "invoiceId", entry_type as "entryType",
              amount, running_balance as "runningBalance", date, description,
              COALESCE(under_review, FALSE) as "underReview",
              COALESCE(is_settled, FALSE) as "isSettled",
              settled_at as "settledAt",
              settlement_id as "settlementId",
              COALESCE(rounding_amount, 0) as "roundingAmount"
       FROM customer_ledger
       WHERE customer_id = $1 AND tenant_id = $2 AND COALESCE(is_settled, FALSE) = FALSE
       ORDER BY date DESC, id DESC`,
      [customerId, tenantId]
    );
    const unsettledEntries = unsettledRes.rows.map(mapEntry);

    // 2. Fetch metadata for the last 3 settlements
    const settlementsRes = await localPg.query<any>(
      `SELECT settlement_id as "settlementId",
              MAX(settled_at) as "settledAt",
              COUNT(*) as "txCount",
              SUM(CASE WHEN entry_type IN ('INVOICE_DEBIT', 'WITHDRAW') THEN amount ELSE 0 END) as "totalWithdraw",
              SUM(CASE WHEN entry_type IN ('PAYMENT_CREDIT', 'DEPOSIT') THEN amount ELSE 0 END) as "totalDeposit",
              SUM(CASE WHEN entry_type = 'ROUND_OFF' THEN amount ELSE 0 END) as "roundingAmount"
       FROM customer_ledger
       WHERE customer_id = $1 AND tenant_id = $2 AND settlement_id IS NOT NULL AND is_settled = TRUE
       GROUP BY settlement_id
       ORDER BY "settledAt" DESC
       LIMIT 3`,
      [customerId, tenantId]
    );

    let lastThreeSettlements: any[] = [];
    const settledEntriesMap = new Map<string, any[]>();

    if (settlementsRes.rows.length > 0) {
      const settlementIds = settlementsRes.rows.map((r: any) => r.settlementId);
      const settledRowsRes = await localPg.query<any>(
        `SELECT id, customer_id as "customerId", invoice_id as "invoiceId", entry_type as "entryType",
                amount, running_balance as "runningBalance", date, description,
                COALESCE(under_review, FALSE) as "underReview",
                COALESCE(is_settled, FALSE) as "isSettled",
                settled_at as "settledAt",
                settlement_id as "settlementId",
                COALESCE(rounding_amount, 0) as "roundingAmount"
         FROM customer_ledger
         WHERE customer_id = $1 AND tenant_id = $2 AND settlement_id = ANY($3)
         ORDER BY date DESC, id DESC`,
        [customerId, tenantId, settlementIds]
      );

      for (const row of settledRowsRes.rows) {
        const sId = row.settlementId;
        const list = settledEntriesMap.get(sId) || [];
        list.push(mapEntry(row));
        settledEntriesMap.set(sId, list);
      }

      lastThreeSettlements = settlementsRes.rows.map((s: any, idx: number) => ({
        settlementNumber: idx + 1,
        settlementId: s.settlementId,
        settledAt: s.settledAt,
        txCount: Number(s.txCount || 0),
        totalWithdraw: Number(s.totalWithdraw || 0),
        totalDeposit: Number(s.totalDeposit || 0),
        roundingAmount: Number(s.roundingAmount || 0),
        entries: settledEntriesMap.get(s.settlementId) || [],
      }));
    }

    const allRecentSettledEntries = Array.from(settledEntriesMap.values()).flat();
    const entries = includeSettled
      ? [...unsettledEntries, ...allRecentSettledEntries]
      : unsettledEntries;

    return {
      customer,
      unsettledEntries,
      lastThreeSettlements,
      entries,
    };
  },

  async settleCustomerTransactions(params: {
    customerId: string;
    transactionIds: string[];
    roundingAmount: number;
    settlementDate?: string | Date;
  }) {
    const tenantId = getRequiredTenantId();
    const { customerId, transactionIds, roundingAmount } = params;
    if (!transactionIds || transactionIds.length === 0) {
      throw new Error('Please select at least one transaction to settle');
    }

    const customer = await this.findCustomerById(customerId);
    if (!customer) throw new Error('Customer not found');

    const res = await localPg.query<any>(
      `SELECT id, customer_id, entry_type, amount, is_settled
       FROM customer_ledger
       WHERE id = ANY($1) AND customer_id = $2 AND tenant_id = $3`,
      [transactionIds, customerId, tenantId]
    );

    if (res.rows.length !== transactionIds.length) {
      throw new Error('One or more selected transactions were not found for this customer');
    }

    for (const row of res.rows) {
      if (row.is_settled) {
        throw new Error(`Transaction ${row.id} is already settled`);
      }
    }

    let totalWithdraw = 0;
    let totalDeposit = 0;
    for (const row of res.rows) {
      const amt = Number(row.amount || 0);
      if (row.entry_type === 'INVOICE_DEBIT' || row.entry_type === 'WITHDRAW') {
        totalWithdraw += amt;
      } else {
        totalDeposit += amt;
      }
    }

    const balanceAmt = totalWithdraw - totalDeposit;
    const remaining = balanceAmt - Number(roundingAmount || 0);
    if (Math.abs(remaining) > 0.01) {
      throw new Error(
        `Cannot settle: Remaining balance after rounding is ₹${remaining.toFixed(2)}. Balance must be 0.00 to settle.`
      );
    }

    const settlementId = uuidv4();
    const sDate = params.settlementDate ? new Date(params.settlementDate) : new Date();

    await localPg.query(
      `UPDATE customer_ledger
       SET is_settled = TRUE, settled_at = $1, settlement_id = $2
       WHERE id = ANY($3) AND tenant_id = $4`,
      [sDate, settlementId, transactionIds, tenantId]
    );

    const roundOff = Number(roundingAmount || 0);
    if (roundOff !== 0) {
      const updatedCust = await this.updateCustomerBalance(customerId, -roundOff);

      const roundOffLedgerId = uuidv4();
      await localPg.query(
        `INSERT INTO customer_ledger (
           id, tenant_id, customer_id, entry_type, amount, running_balance, date, description, is_settled, settled_at, settlement_id, rounding_amount
         )
         VALUES ($1, $2, $3, 'ROUND_OFF', $4, $5, $6, $7, TRUE, $8, $9, $10)`,
        [
          roundOffLedgerId,
          tenantId,
          customerId,
          Math.abs(roundOff),
          Number(updatedCust.currentBalance),
          sDate,
          `Settlement Round-off / Adjustment (Settlement #${settlementId.slice(0, 8)})`,
          sDate,
          settlementId,
          roundOff,
        ]
      );
    }

    const updatedCustomer = await this.findCustomerById(customerId);

    return {
      success: true,
      settlementId,
      settledCount: transactionIds.length,
      totalWithdraw,
      totalDeposit,
      balanceAmt,
      roundingAmount: roundOff,
      customer: updatedCustomer,
    };
  },

  // -------------------------------------------------------------
  // INVOICES
  // -------------------------------------------------------------
  async createInvoice(data: {
    invoiceNumber: string;
    customerId?: string | null;
    paymentType: 'CASH' | 'ON_ACCOUNT';
    totalAmount: number;
    date: Date;
    notes?: string | null;
    createdBy: string;
    items: {
      itemId: string;
      enteredQty: number;
      unitId: string;
      baseQty: number;
      saleRate: number;
      totalAmount: number;
    }[];
  }): Promise<InvoiceRecord> {
    const tenantId = getRequiredTenantId();
    const invoiceId = uuidv4();

    await localPg.query(
      `INSERT INTO invoices (id, tenant_id, invoice_number, customer_id, payment_type, total_amount, date, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [invoiceId, tenantId, data.invoiceNumber, data.customerId || null, data.paymentType, data.totalAmount, data.date, data.notes || null, data.createdBy]
    );

    await Promise.all(
      data.items.map(async (item) => {
        const lineId = uuidv4();
        const moveId = uuidv4();
        await Promise.all([
          localPg.query(
            `INSERT INTO invoice_items (id, tenant_id, invoice_id, item_id, entered_qty, unit_id, base_qty, sale_rate, total_amount)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [lineId, tenantId, invoiceId, item.itemId, item.enteredQty, item.unitId, item.baseQty, item.saleRate, item.totalAmount]
          ),
          this.updateItemStock(item.itemId, -item.baseQty),
          localPg.query(
            `INSERT INTO inventory_ledger (id, tenant_id, item_id, movement_type, entered_qty, entered_unit_id, base_qty, invoice_id, date, remarks, created_by_user_id)
             VALUES ($1, $2, $3, 'OUTWARD_SALE', $4, $5, $6, $7, $8, $9, $10)`,
            [moveId, tenantId, item.itemId, item.enteredQty, item.unitId, item.baseQty, invoiceId, data.date, `Sold in #${data.invoiceNumber}`, data.createdBy]
          ),
        ]);
      })
    );

    const fullInvoice = await this.getInvoiceById(invoiceId);
    return fullInvoice!;
  },

  async updateInvoice(data: {
    id: string;
    invoiceNumber: string;
    customerId?: string | null;
    paymentType: 'CASH' | 'ON_ACCOUNT';
    totalAmount: number;
    date: Date;
    notes?: string | null;
    updatedBy: string;
    oldItems: { itemId: string; baseQty: number }[];
    newItems: {
      itemId: string;
      enteredQty: number;
      unitId: string;
      baseQty: number;
      saleRate: number;
      totalAmount: number;
    }[];
  }): Promise<InvoiceRecord> {
    const tenantId = getRequiredTenantId();
    // 1. Restore stock of old items
    for (const oldItem of data.oldItems) {
      await this.updateItemStock(oldItem.itemId, Number(oldItem.baseQty));
    }

    // 2. Delete previous line items and inventory ledger records
    await localPg.query(`DELETE FROM invoice_items WHERE invoice_id = $1 AND tenant_id = $2`, [data.id, tenantId]);
    await localPg.query(`DELETE FROM inventory_ledger WHERE invoice_id = $1 AND tenant_id = $2`, [data.id, tenantId]);

    // 3. Deduct stock for new items and insert new line items & ledger movements
    await Promise.all(
      data.newItems.map(async (item) => {
        const lineId = uuidv4();
        const moveId = uuidv4();
        await Promise.all([
          localPg.query(
            `INSERT INTO invoice_items (id, tenant_id, invoice_id, item_id, entered_qty, unit_id, base_qty, sale_rate, total_amount)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [lineId, tenantId, data.id, item.itemId, item.enteredQty, item.unitId, item.baseQty, item.saleRate, item.totalAmount]
          ),
          this.updateItemStock(item.itemId, -item.baseQty),
          localPg.query(
            `INSERT INTO inventory_ledger (id, tenant_id, item_id, movement_type, entered_qty, entered_unit_id, base_qty, invoice_id, date, remarks, created_by_user_id)
             VALUES ($1, $2, $3, 'OUTWARD_SALE', $4, $5, $6, $7, $8, $9, $10)`,
            [moveId, tenantId, item.itemId, item.enteredQty, item.unitId, item.baseQty, data.id, data.date, `Sold in #${data.invoiceNumber} (Edited)`, data.updatedBy]
          ),
        ]);
      })
    );

    // 4. Update the invoices master record
    await localPg.query(
      `UPDATE invoices
       SET customer_id = $1, payment_type = $2, total_amount = $3, date = $4, notes = $5
       WHERE id = $6 AND tenant_id = $7`,
      [data.customerId || null, data.paymentType, data.totalAmount, data.date, data.notes || null, data.id, tenantId]
    );

    const fullInvoice = await this.getInvoiceById(data.id);
    return fullInvoice!;
  },

  async isInvoiceSettled(invoiceId: string): Promise<boolean> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<{ is_settled: boolean }>(
      `SELECT is_settled FROM customer_ledger WHERE invoice_id = $1 AND tenant_id = $2`,
      [invoiceId, tenantId]
    );
    return res.rows.some((r) => r.is_settled);
  },

  async updateCustomerLedgerForInvoice(invoiceId: string, data: {
    customerId: string;
    amount: number;
    runningBalance: number;
    date: Date;
    description: string;
  }): Promise<void> {
    const tenantId = getRequiredTenantId();
    await localPg.query(
      `UPDATE customer_ledger
       SET customer_id = $1, amount = $2, running_balance = $3, date = $4, description = $5
       WHERE invoice_id = $6 AND tenant_id = $7`,
      [data.customerId, data.amount, data.runningBalance, data.date, data.description, invoiceId, tenantId]
    );
  },

  async deleteCustomerLedgerByInvoice(invoiceId: string): Promise<void> {
    const tenantId = getRequiredTenantId();
    await localPg.query(`DELETE FROM customer_ledger WHERE invoice_id = $1 AND tenant_id = $2`, [invoiceId, tenantId]);
  },

  async invoiceNumberExists(invoiceNumber: string): Promise<boolean> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<{ id: string }>(
      `SELECT id FROM invoices WHERE invoice_number = $1 AND tenant_id = $2 LIMIT 1`,
      [invoiceNumber, tenantId]
    );
    return res.rows.length > 0;
  },

  async generateUniqueInvoiceNumber(date: Date = new Date()): Promise<string> {
    const tenantId = getRequiredTenantId();
    const d = new Date(date);
    const datePrefix = d.toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `INV-${datePrefix}-`;

    // Query existing invoices for today to find the highest sequential number
    const res = await localPg.query<{ invoice_number: string }>(
      `SELECT invoice_number FROM invoices 
       WHERE tenant_id = $1 AND invoice_number LIKE $2 
       ORDER BY LENGTH(invoice_number) DESC, invoice_number DESC`,
      [tenantId, `${prefix}%`]
    );

    let nextSeq = 1;
    if (res.rows.length > 0) {
      let maxSeq = 0;
      for (const row of res.rows) {
        const suffix = row.invoice_number.slice(prefix.length);
        const num = parseInt(suffix, 10);
        // Only track sequential numbers (< 100000 so old millisecond timestamps don't jump the sequence)
        if (!isNaN(num) && num < 100000 && num > maxSeq) {
          maxSeq = num;
        }
      }
      nextSeq = maxSeq + 1;
    }

    let candidate = `${prefix}${String(nextSeq).padStart(4, '0')}`;
    while (await this.invoiceNumberExists(candidate)) {
      nextSeq++;
      candidate = `${prefix}${String(nextSeq).padStart(4, '0')}`;
    }

    return candidate;
  },

  async listInvoices(params: {
    startDate?: string;
    endDate?: string;
    customerId?: string;
    paymentType?: string;
    search?: string;
  }): Promise<InvoiceRecord[]> {
    const tenantId = getRequiredTenantId();
    let query = `
      SELECT inv.id, inv.invoice_number as "invoiceNumber", inv.customer_id as "customerId",
             c.name as "customerName", c.place as "customerPlace",
             inv.payment_type as "paymentType", inv.total_amount as "totalAmount",
             inv.date, inv.notes, inv.created_by as "createdBy", inv.created_at as "createdAt"
      FROM invoices inv
      LEFT JOIN customers c ON inv.customer_id = c.id
      WHERE inv.tenant_id = $1
    `;
    const values: any[] = [tenantId];
    let idx = 2;

    if (params.customerId) {
      query += ` AND inv.customer_id = $${idx++}`;
      values.push(params.customerId);
    }
    if (params.paymentType) {
      query += ` AND inv.payment_type = $${idx++}`;
      values.push(params.paymentType);
    }
    const start = parseDateSafe(params.startDate);
    if (start) {
      query += ` AND inv.date >= $${idx++}`;
      values.push(start);
    }
    const end = parseDateSafe(params.endDate);
    if (end) {
      end.setHours(23, 59, 59, 999);
      query += ` AND inv.date <= $${idx++}`;
      values.push(end);
    }
    if (params.search && params.search.trim()) {
      const s = `%${params.search.trim()}%`;
      query += ` AND (inv.invoice_number ILIKE $${idx} OR c.name ILIKE $${idx} OR c.place ILIKE $${idx})`;
      values.push(s);
      idx++;
    }

    query += ` ORDER BY inv.date DESC`;
    const res = await localPg.query<InvoiceRecord>(query, values);
    return res.rows;
  },

  async getInvoiceById(id: string): Promise<InvoiceRecord | null> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<InvoiceRecord>(`
      SELECT inv.id, inv.invoice_number as "invoiceNumber", inv.customer_id as "customerId",
             c.name as "customerName", c.place as "customerPlace",
             inv.payment_type as "paymentType", inv.total_amount as "totalAmount",
             inv.date, inv.notes, inv.created_by as "createdBy", inv.created_at as "createdAt"
      FROM invoices inv
      LEFT JOIN customers c ON inv.customer_id = c.id
      WHERE inv.id = $1 AND inv.tenant_id = $2
    `, [id, tenantId]);

    if (res.rows.length === 0) return null;
    const invoice = res.rows[0];

    const itemsRes = await localPg.query(`
      SELECT ii.id, ii.item_id as "itemId", it.name as "itemName",
             ii.entered_qty as "enteredQty", ii.unit_id as "unitId", u.name as "unitName",
             ii.base_qty as "baseQty", ii.sale_rate as "saleRate", ii.total_amount as "totalAmount"
      FROM invoice_items ii
      JOIN items it ON ii.item_id = it.id
      JOIN units u ON ii.unit_id = u.id
      WHERE ii.invoice_id = $1 AND ii.tenant_id = $2
    `, [id, tenantId]);

    invoice.items = itemsRes.rows;
    return invoice;
  },

  async getBusinessDashboardMetrics(params: { startDate?: string; endDate?: string }) {
    const tenantId = getRequiredTenantId();
    const start = parseDateSafe(params.startDate);
    const end = parseDateSafe(params.endDate);
    if (end) {
      end.setHours(23, 59, 59, 999);
    }

    // 1. Sales & COGS & Profit
    let salesQuery = `
      SELECT 
        COALESCE(SUM(inv.total_amount), 0)::numeric as "totalSale",
        COALESCE(SUM(CASE WHEN inv.payment_type = 'CASH' THEN inv.total_amount ELSE 0 END), 0)::numeric as "cashSale",
        COALESCE(SUM(CASE WHEN inv.payment_type = 'ON_ACCOUNT' THEN inv.total_amount ELSE 0 END), 0)::numeric as "onAccountSale",
        COUNT(DISTINCT inv.id)::int as "invoicesCount"
      FROM invoices inv
      WHERE inv.tenant_id = $1
    `;
    const salesVals: any[] = [tenantId];
    let sIdx = 2;
    if (start) {
      salesQuery += ` AND inv.date >= $${sIdx++}`;
      salesVals.push(start);
    }
    if (end) {
      salesQuery += ` AND inv.date <= $${sIdx++}`;
      salesVals.push(end);
    }
    const salesRes = await localPg.query<any>(salesQuery, salesVals);
    const totalSale = Number(salesRes.rows[0]?.totalSale || 0);
    const cashSale = Number(salesRes.rows[0]?.cashSale || 0);
    const onAccountSale = Number(salesRes.rows[0]?.onAccountSale || 0);
    const invoicesCount = Number(salesRes.rows[0]?.invoicesCount || 0);

    // COGS based on fixed purchase price of items
    let cogsQuery = `
      SELECT COALESCE(SUM(ii.base_qty * COALESCE(it.cost_price_per_base_unit, 0)), 0)::numeric as "totalCOGS"
      FROM invoice_items ii
      JOIN invoices inv ON ii.invoice_id = inv.id
      JOIN items it ON ii.item_id = it.id
      WHERE inv.tenant_id = $1
    `;
    const cogsVals: any[] = [tenantId];
    let cIdx = 2;
    if (start) {
      cogsQuery += ` AND inv.date >= $${cIdx++}`;
      cogsVals.push(start);
    }
    if (end) {
      cogsQuery += ` AND inv.date <= $${cIdx++}`;
      cogsVals.push(end);
    }
    const cogsRes = await localPg.query<any>(cogsQuery, cogsVals);
    const totalCOGS = Number(cogsRes.rows[0]?.totalCOGS || 0);
    const profit = totalSale - totalCOGS;
    const profitMargin = totalSale > 0 ? (profit / totalSale) * 100 : 0;

    // 2. Purchases (Inventory Inward)
    let purchaseQuery = `
      SELECT 
        COALESCE(SUM(COALESCE(il.total_cost, il.base_qty * COALESCE(it.cost_price_per_base_unit, 0))), 0)::numeric as "totalPurchase",
        COUNT(il.id)::int as "inwardCount",
        COALESCE(SUM(il.transporter_amount), 0)::numeric as "totalFreight"
      FROM inventory_ledger il
      JOIN items it ON il.item_id = it.id
      WHERE il.tenant_id = $1 AND il.movement_type = 'INWARD'
    `;
    const purVals: any[] = [tenantId];
    let pIdx = 2;
    if (start) {
      purchaseQuery += ` AND il.date >= $${pIdx++}`;
      purVals.push(start);
    }
    if (end) {
      purchaseQuery += ` AND il.date <= $${pIdx++}`;
      purVals.push(end);
    }
    const purRes = await localPg.query<any>(purchaseQuery, purVals);
    const totalPurchase = Number(purRes.rows[0]?.totalPurchase || 0);
    const inwardCount = Number(purRes.rows[0]?.inwardCount || 0);
    const totalFreight = Number(purRes.rows[0]?.totalFreight || 0);

    // 3. Customer Due
    const custDueRes = await localPg.query<{ totalDue: string }>(`
      SELECT COALESCE(SUM(CASE WHEN current_balance > 0 THEN current_balance ELSE 0 END), 0)::numeric as "totalDue"
      FROM customers
      WHERE tenant_id = $1
    `, [tenantId]);
    const totalCustomerDue = Number(custDueRes.rows[0]?.totalDue || 0);

    let custPayQuery = `
      SELECT COALESCE(SUM(amount), 0)::numeric as "paymentsReceived"
      FROM customer_ledger
      WHERE tenant_id = $1 AND entry_type = 'PAYMENT_RECEIVED'
    `;
    const cPayVals: any[] = [tenantId];
    let cpIdx = 2;
    if (start) {
      custPayQuery += ` AND date >= $${cpIdx++}`;
      cPayVals.push(start);
    }
    if (end) {
      custPayQuery += ` AND date <= $${cpIdx++}`;
      cPayVals.push(end);
    }
    const custPayRes = await localPg.query<any>(custPayQuery, cPayVals);
    const customerPaymentsReceived = Number(custPayRes.rows[0]?.paymentsReceived || 0);

    // 4. Salary Due
    const salDueRes = await localPg.query<{ totalSalaryDue: string }>(`
      SELECT COALESCE(SUM(salary_amount), 0)::numeric as "totalSalaryDue"
      FROM salary_credits
      WHERE tenant_id = $1 AND is_credited = FALSE
    `, [tenantId]);
    const totalSalaryDue = Number(salDueRes.rows[0]?.totalSalaryDue || 0);

    let salRecvQuery = `
      SELECT COALESCE(SUM(salary_amount), 0)::numeric as "salaryReceived"
      FROM salary_credits
      WHERE tenant_id = $1 AND is_credited = TRUE
    `;
    const salVals: any[] = [tenantId];
    let salIdx = 2;
    if (start) {
      salRecvQuery += ` AND credited_date >= $${salIdx++}`;
      salVals.push(start);
    }
    if (end) {
      salRecvQuery += ` AND credited_date <= $${salIdx++}`;
      salVals.push(end);
    }
    const salRecvRes = await localPg.query<any>(salRecvQuery, salVals);
    const salaryReceivedInPeriod = Number(salRecvRes.rows[0]?.salaryReceived || 0);

    // 5. Transporters Payable & Payouts in period
    const transPayableRes = await localPg.query<{ totalTransPayable: string }>(`
      SELECT COALESCE(SUM(CASE WHEN current_balance > 0 THEN current_balance ELSE 0 END), 0)::numeric as "totalTransPayable"
      FROM transporters
      WHERE tenant_id = $1
    `, [tenantId]);
    const totalTransporterPayable = Number(transPayableRes.rows[0]?.totalTransPayable || 0);

    let transPayoutQuery = `
      SELECT COALESCE(SUM(amount), 0)::numeric as "transporterPayouts"
      FROM transporter_ledger
      WHERE tenant_id = $1 AND entry_type IN ('PAYMENT', 'PAYMENT_MADE')
    `;
    const tpVals: any[] = [tenantId];
    let tpIdx = 2;
    if (start) {
      transPayoutQuery += ` AND date >= $${tpIdx++}`;
      tpVals.push(start);
    }
    if (end) {
      transPayoutQuery += ` AND date <= $${tpIdx++}`;
      tpVals.push(end);
    }
    const transPayoutRes = await localPg.query<any>(transPayoutQuery, tpVals);
    const transporterPayoutsInPeriod = Number(transPayoutRes.rows[0]?.transporterPayouts || 0);

    // 6. Company Balance (Cash in hand & net worth)
    const cashInflow = cashSale + customerPaymentsReceived;
    const cashOutflow = transporterPayoutsInPeriod;
    const netCashFlow = cashInflow - cashOutflow;
    const companyBalance = netCashFlow + totalCustomerDue + totalSalaryDue - totalTransporterPayable;

    // 7. Top 5 Profitable Products in period
    let topItemsQuery = `
      SELECT 
        it.id, 
        it.name, 
        COALESCE(SUM(ii.total_amount), 0)::numeric as "salesAmount",
        COALESCE(SUM(ii.base_qty), 0)::numeric as "qtySold",
        COALESCE(SUM(ii.total_amount - (ii.base_qty * COALESCE(it.cost_price_per_base_unit, 0))), 0)::numeric as "itemProfit"
      FROM invoice_items ii
      JOIN invoices inv ON ii.invoice_id = inv.id
      JOIN items it ON ii.item_id = it.id
      WHERE inv.tenant_id = $1
    `;
    const tiVals: any[] = [tenantId];
    let tiIdx = 2;
    if (start) {
      topItemsQuery += ` AND inv.date >= $${tiIdx++}`;
      tiVals.push(start);
    }
    if (end) {
      topItemsQuery += ` AND inv.date <= $${tiIdx++}`;
      tiVals.push(end);
    }
    topItemsQuery += ` GROUP BY it.id, it.name ORDER BY "itemProfit" DESC LIMIT 5`;
    const topItemsRes = await localPg.query<any>(topItemsQuery, tiVals);

    return {
      period: {
        startDate: params.startDate || null,
        endDate: params.endDate || null,
      },
      profit: {
        totalProfit: profit,
        profitMargin: Number(profitMargin.toFixed(2)),
        totalSale,
        totalCOGS,
      },
      sales: {
        totalSale,
        cashSale,
        onAccountSale,
        invoicesCount,
      },
      purchase: {
        totalPurchase,
        inwardCount,
        totalFreight,
      },
      customerDue: {
        totalCustomerDue,
        paymentsReceivedInPeriod: customerPaymentsReceived,
        newCreditSalesInPeriod: onAccountSale,
      },
      salaryDue: {
        totalSalaryDue,
        salaryReceivedInPeriod,
      },
      companyBalance: {
        companyBalance,
        netCashFlow,
        cashInflow,
        cashOutflow,
        totalTransporterPayable,
      },
      topProfitableItems: topItemsRes.rows,
    };
  },

  // -------------------------------------------------------------
  // SALARY CREDIT & CONTRACT COMPANY TRACKING (Admin Only)
  // -------------------------------------------------------------
  async listSalaryCompanies(): Promise<SalaryCompanyRecord[]> {
    const tenantId = getRequiredTenantId();
    const query = `
      SELECT 
        c.id, 
        c.name, 
        c.contact_person as "contactPerson", 
        c.notes, 
        c.created_at as "createdAt",
        COALESCE(emp.emp_count, 0)::int as "activeEmployeesCount",
        COALESCE(emp.total_salary, 0)::numeric as "totalMonthlySalary",
        COALESCE(due.pending_amount, 0)::numeric as "totalPendingDues",
        COALESCE(due.overdue_count, 0)::int as "overdueCount"
      FROM salary_companies c
      LEFT JOIN (
        SELECT company_id, COUNT(*) as emp_count, SUM(monthly_salary) as total_salary
        FROM company_employees
        WHERE tenant_id = $1 AND is_active = TRUE
        GROUP BY company_id
      ) emp ON emp.company_id = c.id
      LEFT JOIN (
        SELECT 
          COALESCE(sc.company_id, c2.id) as comp_id, 
          SUM(sc.salary_amount) as pending_amount,
          COUNT(CASE WHEN (sc.year < EXTRACT(YEAR FROM CURRENT_DATE) OR (sc.year = EXTRACT(YEAR FROM CURRENT_DATE) AND sc.month < EXTRACT(MONTH FROM CURRENT_DATE))) THEN 1 END) as overdue_count
        FROM salary_credits sc
        LEFT JOIN salary_companies c2 ON c2.tenant_id = $1 AND LOWER(TRIM(c2.name)) = LOWER(TRIM(sc.company_name))
        WHERE sc.tenant_id = $1 AND sc.is_credited = FALSE
        GROUP BY COALESCE(sc.company_id, c2.id)
      ) due ON due.comp_id = c.id
      WHERE c.tenant_id = $1
      ORDER BY c.name ASC
    `;
    const res = await localPg.query<SalaryCompanyRecord>(query, [tenantId]);
    return res.rows;
  },

  async createSalaryCompany(data: {
    name: string;
    contactPerson?: string;
    notes?: string;
  }): Promise<SalaryCompanyRecord> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const res = await localPg.query<SalaryCompanyRecord>(
      `INSERT INTO salary_companies (id, tenant_id, name, contact_person, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, contact_person as "contactPerson", notes, created_at as "createdAt"`,
      [id, tenantId, data.name.trim(), data.contactPerson?.trim() || null, data.notes?.trim() || null]
    );
    await this.enqueueOutbox('salary_companies', id, 'INSERT', res.rows[0]);
    return res.rows[0];
  },

  async deleteSalaryCompany(id: string): Promise<{ success: boolean }> {
    const tenantId = getRequiredTenantId();
    await localPg.query(
      `DELETE FROM salary_credits WHERE tenant_id = $1 AND (company_id = $2 OR LOWER(company_name) IN (SELECT LOWER(name) FROM salary_companies WHERE id = $2 AND tenant_id = $1))`,
      [tenantId, id]
    );
    await localPg.query(`DELETE FROM salary_companies WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    await this.enqueueOutbox('salary_companies', id, 'DELETE', { id });
    return { success: true };
  },

  async listCompanyEmployees(companyId?: string): Promise<CompanyEmployeeRecord[]> {
    const tenantId = getRequiredTenantId();
    let query = `
      SELECT id, company_id as "companyId", company_name as "companyName",
             name, designation, monthly_salary as "monthlySalary",
             is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
      FROM company_employees
      WHERE tenant_id = $1
    `;
    const values: any[] = [tenantId];
    if (companyId) {
      query += ` AND company_id = $2`;
      values.push(companyId);
    }
    query += ` ORDER BY company_name ASC, name ASC`;
    const res = await localPg.query<CompanyEmployeeRecord>(query, values);
    return res.rows;
  },

  async createCompanyEmployee(data: {
    companyId: string;
    name: string;
    designation?: string;
    monthlySalary: number;
  }): Promise<CompanyEmployeeRecord> {
    const tenantId = getRequiredTenantId();
    const compRes = await localPg.query<{ name: string }>(`SELECT name FROM salary_companies WHERE id = $1 AND tenant_id = $2`, [data.companyId, tenantId]);
    const companyName = compRes.rows[0]?.name || 'Contract Company';
    const id = uuidv4();
    const res = await localPg.query<CompanyEmployeeRecord>(
      `INSERT INTO company_employees (id, tenant_id, company_id, company_name, name, designation, monthly_salary, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
       RETURNING id, company_id as "companyId", company_name as "companyName",
                 name, designation, monthly_salary as "monthlySalary",
                 is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"`,
      [id, tenantId, data.companyId, companyName, data.name.trim(), data.designation?.trim() || null, data.monthlySalary]
    );
    await this.enqueueOutbox('company_employees', id, 'INSERT', res.rows[0]);
    return res.rows[0];
  },

  async updateCompanyEmployee(
    id: string,
    data: { name?: string; designation?: string; monthlySalary?: number; isActive?: boolean }
  ): Promise<CompanyEmployeeRecord> {
    const tenantId = getRequiredTenantId();
    let query = `UPDATE company_employees SET updated_at = CURRENT_TIMESTAMP`;
    const params: any[] = [];
    let idx = 1;
    if (data.name !== undefined) {
      query += `, name = $${idx++}`;
      params.push(data.name.trim());
    }
    if (data.designation !== undefined) {
      query += `, designation = $${idx++}`;
      params.push(data.designation.trim() || null);
    }
    if (data.monthlySalary !== undefined) {
      query += `, monthly_salary = $${idx++}`;
      params.push(data.monthlySalary);
    }
    if (data.isActive !== undefined) {
      query += `, is_active = $${idx++}`;
      params.push(Boolean(data.isActive));
    }
    query += ` WHERE id = $${idx++} AND tenant_id = $${idx} RETURNING id, company_id as "companyId", company_name as "companyName",
               name, designation, monthly_salary as "monthlySalary",
               is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"`;
    params.push(id, tenantId);
    const res = await localPg.query<CompanyEmployeeRecord>(query, params);
    if (res.rows[0]) {
      await this.enqueueOutbox('company_employees', id, 'UPDATE', res.rows[0]);
    }
    return res.rows[0];
  },

  async deleteCompanyEmployee(id: string): Promise<{ success: boolean }> {
    const tenantId = getRequiredTenantId();
    await localPg.query(`DELETE FROM company_employees WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    await this.enqueueOutbox('company_employees', id, 'DELETE', { id });
    return { success: true };
  },

  async generateMonthlySalaryCredits(data: {
    month: number;
    year: number;
    companyId?: string;
  }): Promise<{ generatedCount: number; skippedCount: number; records: SalaryCreditRecord[] }> {
    const tenantId = getRequiredTenantId();
    let empQuery = `SELECT id, company_id as "companyId", company_name as "companyName", name, monthly_salary as "monthlySalary" FROM company_employees WHERE tenant_id = $1 AND is_active = TRUE`;
    const empValues: any[] = [tenantId];
    if (data.companyId) {
      empQuery += ` AND company_id = $2`;
      empValues.push(data.companyId);
    }
    const empRes = await localPg.query<any>(empQuery, empValues);

    let generatedCount = 0;
    let skippedCount = 0;
    const createdRecords: SalaryCreditRecord[] = [];

    for (const emp of empRes.rows) {
      const existing = await localPg.query(
        `SELECT id FROM salary_credits 
         WHERE tenant_id = $1
           AND (company_employee_id = $2 OR (employee_name = $3 AND company_name = $4))
           AND month = $5 AND year = $6`,
        [tenantId, emp.id, emp.name, emp.companyName, data.month, data.year]
      );
      if (existing.rows.length > 0) {
        skippedCount++;
        continue;
      }

      const recId = uuidv4();
      const insertRes = await localPg.query<SalaryCreditRecord>(
        `INSERT INTO salary_credits (id, tenant_id, company_id, company_name, company_employee_id, employee_name, month, year, salary_amount, is_credited)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE)
         RETURNING id, company_id as "companyId", company_name as "companyName",
                   company_employee_id as "companyEmployeeId", employee_name as "employeeName",
                   month, year, salary_amount as "salaryAmount", is_credited as "isCredited",
                   credited_date as "creditedDate", remarks, created_at as "createdAt"`,
        [recId, tenantId, emp.companyId, emp.companyName, emp.id, emp.name, data.month, data.year, emp.monthlySalary]
      );
      await this.enqueueOutbox('salary_credits', recId, 'INSERT', insertRes.rows[0]);
      createdRecords.push(insertRes.rows[0]);
      generatedCount++;
    }

    return { generatedCount, skippedCount, records: createdRecords };
  },

  async settleCompanyMonthlyDues(data: {
    companyId?: string;
    companyName?: string;
    month: number;
    year: number;
    creditedDate?: string;
    remarks?: string;
  }): Promise<{ settledCount: number }> {
    const tenantId = getRequiredTenantId();
    const date = data.creditedDate ? new Date(data.creditedDate) : new Date();
    let query = `
      UPDATE salary_credits 
      SET is_credited = TRUE, credited_date = $1, remarks = COALESCE($2, remarks), updated_at = CURRENT_TIMESTAMP
      WHERE tenant_id = $3 AND is_credited = FALSE AND month = $4 AND year = $5
    `;
    const params: any[] = [date, data.remarks || null, tenantId, data.month, data.year];
    let idx = 6;
    if (data.companyId) {
      query += ` AND company_id = $${idx++}`;
      params.push(data.companyId);
    } else if (data.companyName) {
      query += ` AND LOWER(company_name) = LOWER($${idx++})`;
      params.push(data.companyName.trim());
    }

    query += ` RETURNING id`;
    const res = await localPg.query<{ id: string }>(query, params);
    for (const r of res.rows) {
      await this.enqueueOutbox('salary_credits', r.id, 'UPDATE', { id: r.id, isCredited: true });
    }
    return { settledCount: res.rows.length };
  },

  async listSalaryCredits(params: {
    companyId?: string;
    companyName?: string;
    month?: number;
    year?: number;
    isCredited?: boolean;
    onlyOverdue?: boolean;
    startDate?: string;
    endDate?: string;
  }): Promise<SalaryCreditRecord[]> {
    const tenantId = getRequiredTenantId();
    let query = `
      SELECT id, company_id as "companyId", company_name as "companyName",
             company_employee_id as "companyEmployeeId", employee_name as "employeeName",
             month, year, salary_amount as "salaryAmount", is_credited as "isCredited",
             credited_date as "creditedDate", remarks, created_at as "createdAt",
             GREATEST(0, (EXTRACT(YEAR FROM CURRENT_DATE) * 12 + EXTRACT(MONTH FROM CURRENT_DATE)) - (year * 12 + month))::int as "monthsOverdue",
             (NOT is_credited AND (year < EXTRACT(YEAR FROM CURRENT_DATE) OR (year = EXTRACT(YEAR FROM CURRENT_DATE) AND month < EXTRACT(MONTH FROM CURRENT_DATE)))) as "isOverdue"
      FROM salary_credits
      WHERE tenant_id = $1
    `;
    const values: any[] = [tenantId];
    let idx = 2;

    if (params.companyId) {
      query += ` AND company_id = $${idx++}`;
      values.push(params.companyId);
    }
    if (params.companyName) {
      query += ` AND LOWER(company_name) LIKE LOWER($${idx++})`;
      values.push(`%${params.companyName}%`);
    }
    if (params.month) {
      query += ` AND month = $${idx++}`;
      values.push(params.month);
    }
    if (params.year) {
      query += ` AND year = $${idx++}`;
      values.push(params.year);
    }
    if (typeof params.isCredited === 'boolean') {
      query += ` AND is_credited = $${idx++}`;
      values.push(params.isCredited);
    }
    if (params.onlyOverdue) {
      query += ` AND is_credited = FALSE AND (year < EXTRACT(YEAR FROM CURRENT_DATE) OR (year = EXTRACT(YEAR FROM CURRENT_DATE) AND month < EXTRACT(MONTH FROM CURRENT_DATE)))`;
    }
    const start = parseDateSafe(params.startDate);
    if (start) {
      query += ` AND created_at >= $${idx++}`;
      values.push(start);
    }
    const end = parseDateSafe(params.endDate);
    if (end) {
      end.setHours(23, 59, 59, 999);
      query += ` AND created_at <= $${idx++}`;
      values.push(end);
    }

    query += ` ORDER BY year DESC, month DESC, company_name ASC, employee_name ASC`;
    const res = await localPg.query<SalaryCreditRecord>(query, values);
    return res.rows;
  },

  async createSalaryCredit(data: {
    employeeName: string;
    companyName: string;
    companyId?: string;
    companyEmployeeId?: string;
    month: number;
    year: number;
    salaryAmount: number;
    isCredited?: boolean;
    creditedDate?: string;
    remarks?: string;
  }): Promise<SalaryCreditRecord> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    const date = data.isCredited ? (data.creditedDate ? new Date(data.creditedDate) : new Date()) : null;

    let resolvedCompanyId = data.companyId || null;
    let resolvedEmployeeId = data.companyEmployeeId || null;

    if (!resolvedCompanyId && data.companyName) {
      const compRes = await localPg.query<{ id: string }>(
        `SELECT id FROM salary_companies WHERE tenant_id = $1 AND LOWER(TRIM(name)) = LOWER(TRIM($2))`,
        [tenantId, data.companyName]
      );
      if (compRes.rows[0]) {
        resolvedCompanyId = compRes.rows[0].id;
      }
    }

    if (!resolvedEmployeeId && data.employeeName) {
      const empRes = await localPg.query<{ id: string }>(
        `SELECT id FROM company_employees WHERE tenant_id = $1 AND LOWER(TRIM(name)) = LOWER(TRIM($2)) ${resolvedCompanyId ? 'AND company_id = $3' : ''
        }`,
        resolvedCompanyId ? [tenantId, data.employeeName, resolvedCompanyId] : [tenantId, data.employeeName]
      );
      if (empRes.rows[0]) {
        resolvedEmployeeId = empRes.rows[0].id;
      }
    }

    const res = await localPg.query<SalaryCreditRecord>(
      `INSERT INTO salary_credits (id, tenant_id, company_id, company_name, company_employee_id, employee_name, month, year, salary_amount, is_credited, credited_date, remarks)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id, company_id as "companyId", company_name as "companyName",
                 company_employee_id as "companyEmployeeId", employee_name as "employeeName",
                 month, year, salary_amount as "salaryAmount", is_credited as "isCredited",
                 credited_date as "creditedDate", remarks, created_at as "createdAt"`,
      [
        id,
        tenantId,
        resolvedCompanyId,
        data.companyName.trim(),
        resolvedEmployeeId,
        data.employeeName.trim(),
        data.month,
        data.year,
        data.salaryAmount,
        Boolean(data.isCredited),
        date,
        data.remarks || null,
      ]
    );
    await this.enqueueOutbox('salary_credits', id, 'INSERT', res.rows[0]);
    return res.rows[0];
  },

  async updateSalaryCreditStatus(id: string, isCredited: boolean, creditedDate?: string, remarks?: string): Promise<SalaryCreditRecord> {
    const tenantId = getRequiredTenantId();
    const date = isCredited ? (creditedDate ? new Date(creditedDate) : new Date()) : null;

    let query = `UPDATE salary_credits SET is_credited = $1, credited_date = $2, updated_at = CURRENT_TIMESTAMP`;
    const params: any[] = [isCredited, date];
    let idx = 3;

    if (remarks !== undefined) {
      query += `, remarks = $${idx++}`;
      params.push(remarks);
    }

    query += ` WHERE id = $${idx++} AND tenant_id = $${idx} RETURNING id, company_id as "companyId", company_name as "companyName",
               company_employee_id as "companyEmployeeId", employee_name as "employeeName",
               month, year, salary_amount as "salaryAmount", is_credited as "isCredited",
               credited_date as "creditedDate", remarks, created_at as "createdAt"`;
    params.push(id, tenantId);

    const res = await localPg.query<SalaryCreditRecord>(query, params);
    if (res.rows[0]) {
      await this.enqueueOutbox('salary_credits', id, 'UPDATE', res.rows[0]);
    }
    return res.rows[0];
  },

  // -------------------------------------------------------------
  // DND (DAMAGE / REPLACEMENT TRACKING & INVENTORY DEDUCTION)
  // -------------------------------------------------------------
  async createDndRecord(data: {
    itemId: string;
    enteredQty: number;
    enteredUnitId: string;
    baseQty: number;
    userId?: string;
  }): Promise<DndRecord> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();

    // 1. Subtract baseQty from inventory stock
    await this.updateItemStock(data.itemId, -data.baseQty);

    // 2. Insert OUTWARD_DND into inventory_ledger
    const moveId = uuidv4();
    await localPg.query(
      `INSERT INTO inventory_ledger (id, tenant_id, item_id, movement_type, entered_qty, entered_unit_id, base_qty, date, remarks, created_by_user_id)
       VALUES ($1, $2, $3, 'OUTWARD_DND', $4, $5, $6, CURRENT_TIMESTAMP, $7, $8)`,
      [moveId, tenantId, data.itemId, data.enteredQty, data.enteredUnitId, data.baseQty, `DND Outward (${data.enteredQty} units)`, data.userId || null]
    );

    // 3. Insert into dnd_records with automatic current timestamp
    const res = await localPg.query<DndRecord>(
      `INSERT INTO dnd_records (id, tenant_id, item_id, entered_qty, entered_unit_id, base_qty, status, date)
       VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', CURRENT_TIMESTAMP)
       RETURNING id, item_id as "itemId", entered_qty as "enteredQty", entered_unit_id as "enteredUnitId",
                 base_qty as "baseQty", status, date, cleared_at as "clearedAt", created_at as "createdAt"`,
      [id, tenantId, data.itemId, data.enteredQty, data.enteredUnitId, data.baseQty]
    );

    await this.enqueueOutbox('dnd_records', id, 'INSERT', res.rows[0]);
    return res.rows[0];
  },

  async equalizeDndRecord(id: string): Promise<DndRecord> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<DndRecord>(
      `UPDATE dnd_records
       SET status = 'CLEARED', cleared_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND tenant_id = $2
       RETURNING id, item_id as "itemId", entered_qty as "enteredQty", entered_unit_id as "enteredUnitId",
                 base_qty as "baseQty", status, date, cleared_at as "clearedAt", created_at as "createdAt"`,
      [id, tenantId]
    );
    if (res.rows[0]) {
      await this.enqueueOutbox('dnd_records', id, 'UPDATE', res.rows[0]);
    }
    return res.rows[0];
  },

  async equalizeProductDnd(itemId: string): Promise<{ count: number }> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query(
      `UPDATE dnd_records
       SET status = 'CLEARED', cleared_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE item_id = $1 AND tenant_id = $2 AND status = 'PENDING'`,
      [itemId, tenantId]
    );
    return { count: res.rowCount || 0 };
  },

  async listDndRecords(params?: { status?: string; itemId?: string }): Promise<DndRecord[]> {
    const tenantId = getRequiredTenantId();
    let query = `
      SELECT d.id, d.item_id as "itemId", i.name as "itemName", i.sku as "itemSku",
             d.entered_qty as "enteredQty", d.entered_unit_id as "enteredUnitId",
             u.name as "enteredUnitName", d.base_qty as "baseQty",
             d.status, d.date, d.cleared_at as "clearedAt", d.created_at as "createdAt"
      FROM dnd_records d
      JOIN items i ON d.item_id = i.id
      JOIN units u ON d.entered_unit_id = u.id
      WHERE d.tenant_id = $1
    `;
    const values: any[] = [tenantId];
    let idx = 2;

    if (params?.status) {
      query += ` AND d.status = $${idx++}`;
      values.push(params.status);
    }
    if (params?.itemId) {
      query += ` AND d.item_id = $${idx++}`;
      values.push(params.itemId);
    }

    query += ` ORDER BY d.date DESC, d.created_at DESC`;

    const res = await localPg.query<DndRecord>(query, values);
    return res.rows;
  },

  async getDndSummary(): Promise<DndSummaryItem[]> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<DndSummaryItem>(`
      SELECT d.item_id as "itemId", i.name as "itemName", i.sku as "itemSku",
             bu.name as "baseUnitName",
             COALESCE(SUM(d.base_qty), 0) as "totalDndUsed",
             COALESCE(SUM(CASE WHEN d.status = 'PENDING' THEN d.base_qty ELSE 0 END), 0) as "pendingToCollect",
             COALESCE(SUM(CASE WHEN d.status = 'CLEARED' THEN d.base_qty ELSE 0 END), 0) as "clearedQty",
             COALESCE(COUNT(CASE WHEN d.status = 'CLEARED' THEN 1 END), 0) as "clearedCount"
      FROM dnd_records d
      JOIN items i ON d.item_id = i.id
      LEFT JOIN units bu ON i.base_unit_id = bu.id
      WHERE d.tenant_id = $1
      GROUP BY d.item_id, i.name, i.sku, bu.name
      ORDER BY "pendingToCollect" DESC, "totalDndUsed" DESC
    `, [tenantId]);
    return res.rows;
  },

  // -------------------------------------------------------------
  // COUPONS SECTION
  // -------------------------------------------------------------
  async createCouponRecord(data: { itemId: string; amount: number; date: Date; vendorId?: string | null }): Promise<ProductCouponRecord> {
    const tenantId = getRequiredTenantId();
    const id = uuidv4();
    let vendorId = data.vendorId || null;
    if (!vendorId) {
      const itemRes = await localPg.query<{ vendor_id: string }>(`SELECT vendor_id FROM items WHERE id = $1 AND tenant_id = $2`, [data.itemId, tenantId]);
      vendorId = itemRes.rows[0]?.vendor_id || null;
    }
    const res = await localPg.query<ProductCouponRecord>(
      `INSERT INTO product_coupons (id, tenant_id, item_id, amount, date, status, vendor_id)
       VALUES ($1, $2, $3, $4, $5, 'PENDING', $6)
       RETURNING id, item_id as "itemId", amount, date, status, vendor_id as "vendorId", collected_at as "collectedAt", created_at as "createdAt"`,
      [id, tenantId, data.itemId, data.amount, data.date, vendorId]
    );

    await this.enqueueOutbox('product_coupons', id, 'INSERT', res.rows[0]);
    return res.rows[0];
  },

  async markCouponCollected(
    id: string,
    overrideVendorId?: string,
    user?: { id: string; username: string; fullName: string; role: string }
  ): Promise<ProductCouponRecord & { assignedVendor?: { id: string; name: string } | null }> {
    const tenantId = getRequiredTenantId();
    const existingRes = await localPg.query<any>(
      `SELECT c.id, c.item_id as "itemId", c.amount, c.status, c.vendor_id as "couponVendorId",
              i.name as "itemName", i.sku as "itemSku", i.vendor_id as "itemVendorId",
              v.name as "itemVendorName"
       FROM product_coupons c
       JOIN items i ON c.item_id = i.id
       LEFT JOIN vendors v ON COALESCE(c.vendor_id, i.vendor_id) = v.id
       WHERE c.id = $1 AND c.tenant_id = $2`,
      [id, tenantId]
    );

    const coupon = existingRes.rows[0];
    if (!coupon) {
      throw new Error('Coupon record not found');
    }

    if (coupon.status === 'COLLECTED') {
      throw new Error('Coupon is already marked as collected');
    }

    const targetVendorId = overrideVendorId || coupon.couponVendorId || coupon.itemVendorId;
    if (!targetVendorId) {
      throw new Error('No vendor is assigned to this product. Please select a vendor to deposit the coupon amount.');
    }

    const vendor = await this.findVendorById(targetVendorId);
    if (!vendor) {
      throw new Error('Selected vendor not found');
    }

    const couponAmount = Number(coupon.amount);

    // Record vendor deposit transaction
    await this.recordVendorTransaction({
      vendorId: targetVendorId,
      type: 'DEPOSIT',
      amount: couponAmount,
      date: new Date(),
      description: `Coupon reimbursement deposit for ${coupon.itemName} (${coupon.itemSku})`,
    });

    if (user) {
      await this.logActivity({
        userId: user.id,
        username: user.username,
        userFullName: user.fullName,
        userRole: user.role,
        actionType: 'COUPON_COLLECTED',
        entityType: 'VENDOR',
        entityId: targetVendorId,
        entityName: vendor.name,
        description: `Collected coupon ₹${couponAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} for ${coupon.itemName} and deposited to Vendor ${vendor.name}`,
        amount: couponAmount,
        details: {
          couponId: id,
          itemId: coupon.itemId,
          itemName: coupon.itemName,
          vendorId: targetVendorId,
          vendorName: vendor.name,
          amount: couponAmount,
        },
      });
    }

    const res = await localPg.query<ProductCouponRecord>(
      `UPDATE product_coupons
       SET status = 'COLLECTED', vendor_id = $2, collected_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND tenant_id = $3
       RETURNING id, item_id as "itemId", amount, date, status, vendor_id as "vendorId", collected_at as "collectedAt", created_at as "createdAt"`,
      [id, targetVendorId, tenantId]
    );
    if (res.rows[0]) {
      await this.enqueueOutbox('product_coupons', id, 'UPDATE', res.rows[0]);
    }
    return {
      ...res.rows[0],
      itemName: coupon.itemName,
      itemSku: coupon.itemSku,
      vendorName: vendor.name,
      assignedVendor: { id: vendor.id, name: vendor.name },
    };
  },

  async markProductCouponsCollected(
    itemId: string,
    overrideVendorId?: string,
    user?: { id: string; username: string; fullName: string; role: string }
  ): Promise<{ count: number; amount: number; assignedVendor?: { id: string; name: string } | null }> {
    const tenantId = getRequiredTenantId();
    const pendingRes = await localPg.query<any>(
      `SELECT c.id, c.item_id as "itemId", c.amount,
              i.name as "itemName", i.sku as "itemSku", i.vendor_id as "itemVendorId"
       FROM product_coupons c
       JOIN items i ON c.item_id = i.id
       WHERE c.item_id = $1 AND c.tenant_id = $2 AND c.status = 'PENDING'`,
      [itemId, tenantId]
    );

    const pendingCoupons = pendingRes.rows;
    if (pendingCoupons.length === 0) {
      return { count: 0, amount: 0, assignedVendor: null };
    }

    const first = pendingCoupons[0];
    const targetVendorId = overrideVendorId || first.itemVendorId;
    if (!targetVendorId) {
      throw new Error('No vendor is assigned to this product. Please select a vendor to deposit the coupon amount.');
    }

    const vendor = await this.findVendorById(targetVendorId);
    if (!vendor) {
      throw new Error('Selected vendor not found');
    }

    const totalAmount = pendingCoupons.reduce((sum, c) => sum + Number(c.amount), 0);

    // Record vendor deposit transaction
    await this.recordVendorTransaction({
      vendorId: targetVendorId,
      type: 'DEPOSIT',
      amount: totalAmount,
      date: new Date(),
      description: `Bulk coupon collection (${pendingCoupons.length} coupons) for ${first.itemName} (${first.itemSku})`,
    });

    if (user) {
      await this.logActivity({
        userId: user.id,
        username: user.username,
        userFullName: user.fullName,
        userRole: user.role,
        actionType: 'COUPONS_BULK_COLLECTED',
        entityType: 'VENDOR',
        entityId: targetVendorId,
        entityName: vendor.name,
        description: `Bulk collected ${pendingCoupons.length} coupons total ₹${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} for ${first.itemName} and deposited to Vendor ${vendor.name}`,
        amount: totalAmount,
        details: {
          itemId,
          itemName: first.itemName,
          vendorId: targetVendorId,
          vendorName: vendor.name,
          couponCount: pendingCoupons.length,
          totalAmount,
        },
      });
    }

    const res = await localPg.query<{ id: string }>(
      `UPDATE product_coupons
       SET status = 'COLLECTED', vendor_id = $2, collected_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE item_id = $1 AND tenant_id = $3 AND status = 'PENDING'
       RETURNING id`,
      [itemId, targetVendorId, tenantId]
    );

    for (const row of res.rows) {
      await this.enqueueOutbox('product_coupons', row.id, 'UPDATE', { id: row.id, status: 'COLLECTED', vendorId: targetVendorId });
    }

    return {
      count: res.rowCount || 0,
      amount: totalAmount,
      assignedVendor: { id: vendor.id, name: vendor.name },
    };
  },

  async listCoupons(params?: { status?: string; itemId?: string }): Promise<ProductCouponRecord[]> {
    const tenantId = getRequiredTenantId();
    let query = `
      SELECT c.id, c.item_id as "itemId", i.name as "itemName", i.sku as "itemSku",
             COALESCE(c.vendor_id, i.vendor_id) as "vendorId",
             v.name as "vendorName",
             c.amount, c.date, c.status, c.collected_at as "collectedAt", c.created_at as "createdAt"
      FROM product_coupons c
      JOIN items i ON c.item_id = i.id
      LEFT JOIN vendors v ON COALESCE(c.vendor_id, i.vendor_id) = v.id
      WHERE c.tenant_id = $1
    `;
    const values: any[] = [tenantId];
    let idx = 2;

    if (params?.status) {
      query += ` AND c.status = $${idx++}`;
      values.push(params.status);
    }
    if (params?.itemId) {
      query += ` AND c.item_id = $${idx++}`;
      values.push(params.itemId);
    }

    query += ` ORDER BY c.date DESC, c.created_at DESC`;

    const res = await localPg.query<ProductCouponRecord>(query, values);
    return res.rows;
  },

  async getCouponsSummary(): Promise<CouponSummaryItem[]> {
    const tenantId = getRequiredTenantId();
    const res = await localPg.query<CouponSummaryItem>(`
      SELECT c.item_id as "itemId", i.name as "itemName", i.sku as "itemSku",
             i.vendor_id as "vendorId", v.name as "vendorName",
             COALESCE(SUM(c.amount), 0) as "totalCouponsAmount",
             COALESCE(SUM(CASE WHEN c.status = 'PENDING' THEN c.amount ELSE 0 END), 0) as "pendingAmount",
             COALESCE(SUM(CASE WHEN c.status = 'COLLECTED' THEN c.amount ELSE 0 END), 0) as "collectedAmount",
             COUNT(*) as "couponsCount"
      FROM product_coupons c
      JOIN items i ON c.item_id = i.id
      LEFT JOIN vendors v ON i.vendor_id = v.id
      WHERE c.tenant_id = $1
      GROUP BY c.item_id, i.name, i.sku, i.vendor_id, v.name
      ORDER BY "pendingAmount" DESC, "totalCouponsAmount" DESC
    `, [tenantId]);
    return res.rows;
  },

  // -------------------------------------------------------------
  // OUTBOX SYNC QUEUE
  // -------------------------------------------------------------
  async enqueueOutbox(tableName: string, recordId: string, operation: string, payload: any) {
    const tenantId = getTenantId() || null;
    await localPg.query(
      `INSERT INTO sync_outbox (tenant_id, table_name, record_id, operation, payload)
       VALUES ($1, $2, $3, $4, $5)`,
      [tenantId, tableName, recordId, operation, JSON.stringify(payload)]
    );
  },

  async getPendingOutbox(take: number = 50): Promise<SyncOutboxRecord[]> {
    const res = await localPg.query<SyncOutboxRecord>(
      `SELECT id, table_name as "tableName", record_id as "recordId", operation, payload, created_at as "createdAt"
       FROM sync_outbox WHERE synced = FALSE ORDER BY id ASC LIMIT $1`,
      [take]
    );
    return res.rows;
  },

  async markOutboxSynced(ids: number[]) {
    if (ids.length === 0) return;
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(',');
    await localPg.query(`UPDATE sync_outbox SET synced = TRUE, synced_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`, ids);
  },

  async countPendingOutbox(): Promise<number> {
    const res = await localPg.query<{ count: string }>(`SELECT COUNT(*) as count FROM sync_outbox WHERE synced = FALSE`);
    return parseInt(res.rows[0].count, 10);
  },

  // =============================================================
  // ADVANCED BUSINESS REPORTS & AUDIT SUITE
  // =============================================================

  async getReportsSummary(params: { startDate?: string; endDate?: string }) {
    const tenantId = getRequiredTenantId();
    const start = parseDateSafe(params.startDate);
    const end = parseDateSafe(params.endDate);
    if (end) end.setHours(23, 59, 59, 999);

    // 1. Sales Summary
    let salesQuery = `
      SELECT 
        COALESCE(SUM(inv.total_amount), 0)::numeric as "totalBilled",
        COALESCE(SUM(CASE WHEN inv.payment_type = 'CASH' THEN inv.total_amount ELSE 0 END), 0)::numeric as "cashBilled",
        COALESCE(SUM(CASE WHEN inv.payment_type = 'ON_ACCOUNT' THEN inv.total_amount ELSE 0 END), 0)::numeric as "onAccountBilled",
        COUNT(DISTINCT inv.id)::int as "invoicesCount"
      FROM invoices inv
      WHERE inv.tenant_id = $1
    `;
    const salesVals: any[] = [tenantId];
    let sIdx = 2;
    if (start) {
      salesQuery += ` AND inv.date >= $${sIdx++}`;
      salesVals.push(start);
    }
    if (end) {
      salesQuery += ` AND inv.date <= $${sIdx++}`;
      salesVals.push(end);
    }
    const salesRes = await localPg.query<any>(salesQuery, salesVals);
    const sales = salesRes.rows[0] || {};

    // 2. Purchases Summary
    let purQuery = `
      SELECT 
        COALESCE(SUM(COALESCE(il.total_cost, il.base_qty * COALESCE(it.cost_price_per_base_unit, 0))), 0)::numeric as "totalPurchase",
        COUNT(il.id)::int as "inwardCount",
        COALESCE(SUM(il.transporter_amount), 0)::numeric as "totalFreight"
      FROM inventory_ledger il
      JOIN items it ON il.item_id = it.id
      WHERE il.tenant_id = $1 AND il.movement_type IN ('INWARD', 'INWARD_PURCHASE')
    `;
    const purVals: any[] = [tenantId];
    let pIdx = 2;
    if (start) {
      purQuery += ` AND il.date >= $${pIdx++}`;
      purVals.push(start);
    }
    if (end) {
      purQuery += ` AND il.date <= $${pIdx++}`;
      purVals.push(end);
    }
    const purRes = await localPg.query<any>(purQuery, purVals);
    const purchase = purRes.rows[0] || {};

    // 3. Customer Dues
    const custRes = await localPg.query<any>(`
      SELECT 
        COALESCE(SUM(CASE WHEN current_balance > 0 THEN current_balance ELSE 0 END), 0)::numeric as "totalCustomerDue",
        COUNT(CASE WHEN current_balance > 0 THEN 1 END)::int as "customersWithDueCount"
      FROM customers
      WHERE tenant_id = $1
    `, [tenantId]);
    const cust = custRes.rows[0] || {};

    // 4. Vendor Payables & Period Activity
    const vendorDueRes = await localPg.query<any>(`
      SELECT 
        COALESCE(SUM(CASE WHEN current_balance > 0 THEN current_balance ELSE 0 END), 0)::numeric as "totalVendorDue",
        COUNT(CASE WHEN current_balance > 0 THEN 1 END)::int as "vendorsWithDueCount"
      FROM vendors
      WHERE tenant_id = $1
    `, [tenantId]);
    const vendorDue = vendorDueRes.rows[0] || {};

    let vPeriodQuery = `
      SELECT 
        COALESCE(SUM(CASE WHEN entry_type IN ('PURCHASE_INWARD', 'PURCHASE') THEN amount ELSE 0 END), 0)::numeric as "vendorPurchasesInPeriod",
        COALESCE(SUM(CASE WHEN entry_type IN ('PAYMENT_MADE', 'PAYMENT') THEN amount ELSE 0 END), 0)::numeric as "vendorPaymentsInPeriod"
      FROM vendor_ledger
      WHERE tenant_id = $1
    `;
    const vPeriodVals: any[] = [tenantId];
    let vpIdx = 2;
    if (start) {
      vPeriodQuery += ` AND date >= $${vpIdx++}`;
      vPeriodVals.push(start);
    }
    if (end) {
      vPeriodQuery += ` AND date <= $${vpIdx++}`;
      vPeriodVals.push(end);
    }
    const vPeriodRes = await localPg.query<any>(vPeriodQuery, vPeriodVals);
    const vendorPeriod = vPeriodRes.rows[0] || {};

    // 5. Transporter Dues & Period Freight
    const transDueRes = await localPg.query<any>(`
      SELECT 
        COALESCE(SUM(CASE WHEN current_balance > 0 THEN current_balance ELSE 0 END), 0)::numeric as "totalTransporterDue",
        COUNT(CASE WHEN current_balance > 0 THEN 1 END)::int as "transportersWithDueCount"
      FROM transporters
      WHERE tenant_id = $1
    `, [tenantId]);
    const transDue = transDueRes.rows[0] || {};

    let tPeriodQuery = `
      SELECT 
        COALESCE(SUM(CASE WHEN entry_type IN ('FREIGHT_ACCRUAL', 'ACCRUAL') THEN amount ELSE 0 END), 0)::numeric as "freightAccruedInPeriod",
        COALESCE(SUM(CASE WHEN entry_type IN ('PAYMENT', 'PAYMENT_MADE') THEN amount ELSE 0 END), 0)::numeric as "freightPayoutsInPeriod"
      FROM transporter_ledger
      WHERE tenant_id = $1
    `;
    const tPeriodVals: any[] = [tenantId];
    let tpIdx = 2;
    if (start) {
      tPeriodQuery += ` AND date >= $${tpIdx++}`;
      tPeriodVals.push(start);
    }
    if (end) {
      tPeriodQuery += ` AND date <= $${tpIdx++}`;
      tPeriodVals.push(end);
    }
    const tPeriodRes = await localPg.query<any>(tPeriodQuery, tPeriodVals);
    const transPeriod = tPeriodRes.rows[0] || {};

    // 6. Audit Actions Count
    let auditCountQuery = `SELECT COUNT(*)::int as "totalAuditActions" FROM activity_logs WHERE tenant_id = $1`;
    const auditVals: any[] = [tenantId];
    let aIdx = 2;
    if (start) {
      auditCountQuery += ` AND created_at >= $${aIdx++}`;
      auditVals.push(start);
    }
    if (end) {
      auditCountQuery += ` AND created_at <= $${aIdx++}`;
      auditVals.push(end);
    }
    const auditRes = await localPg.query<any>(auditCountQuery, auditVals);

    return {
      period: {
        startDate: params.startDate || null,
        endDate: params.endDate || null,
      },
      sales: {
        totalBilled: Number(sales.totalBilled || 0),
        cashBilled: Number(sales.cashBilled || 0),
        onAccountBilled: Number(sales.onAccountBilled || 0),
        invoicesCount: Number(sales.invoicesCount || 0),
      },
      purchase: {
        totalPurchase: Number(purchase.totalPurchase || 0),
        inwardCount: Number(purchase.inwardCount || 0),
        totalFreight: Number(purchase.totalFreight || 0),
      },
      customerDues: {
        totalCustomerDue: Number(cust.totalCustomerDue || 0),
        customersWithDueCount: Number(cust.customersWithDueCount || 0),
      },
      vendorPayables: {
        totalVendorDue: Number(vendorDue.totalVendorDue || 0),
        vendorsWithDueCount: Number(vendorDue.vendorsWithDueCount || 0),
        vendorPurchasesInPeriod: Number(vendorPeriod.vendorPurchasesInPeriod || 0),
        vendorPaymentsInPeriod: Number(vendorPeriod.vendorPaymentsInPeriod || 0),
      },
      transporterPayables: {
        totalTransporterDue: Number(transDue.totalTransporterDue || 0),
        transportersWithDueCount: Number(transDue.transportersWithDueCount || 0),
        freightAccruedInPeriod: Number(transPeriod.freightAccruedInPeriod || 0),
        freightPayoutsInPeriod: Number(transPeriod.freightPayoutsInPeriod || 0),
      },
      audit: {
        totalAuditActions: Number(auditRes.rows[0]?.totalAuditActions || 0),
      },
    };
  },

  async getDailySalesReport(params: { startDate?: string; endDate?: string }) {
    const tenantId = getRequiredTenantId();
    const start = parseDateSafe(params.startDate);
    const end = parseDateSafe(params.endDate);
    if (end) end.setHours(23, 59, 59, 999);

    let query = `
      SELECT 
        TO_CHAR(inv.date, 'YYYY-MM-DD') AS "billDate",
        COUNT(DISTINCT inv.id)::int AS "invoicesCount",
        COALESCE(SUM(CASE WHEN inv.payment_type = 'CASH' THEN inv.total_amount ELSE 0 END), 0)::numeric AS "cashAmount",
        COALESCE(SUM(CASE WHEN inv.payment_type = 'ON_ACCOUNT' THEN inv.total_amount ELSE 0 END), 0)::numeric AS "onAccountAmount",
        COALESCE(SUM(inv.total_amount), 0)::numeric AS "totalAmount"
      FROM invoices inv
      WHERE inv.tenant_id = $1
    `;
    const vals: any[] = [tenantId];
    let idx = 2;
    if (start) {
      query += ` AND inv.date >= $${idx++}`;
      vals.push(start);
    }
    if (end) {
      query += ` AND inv.date <= $${idx++}`;
      vals.push(end);
    }
    query += `
      GROUP BY TO_CHAR(inv.date, 'YYYY-MM-DD')
      ORDER BY "billDate" DESC
    `;

    const res = await localPg.query<any>(query, vals);
    return res.rows.map(row => ({
      billDate: row.billDate,
      invoicesCount: Number(row.invoicesCount),
      cashAmount: Number(row.cashAmount),
      onAccountAmount: Number(row.onAccountAmount),
      totalAmount: Number(row.totalAmount),
    }));
  },

  async getDailySalesInvoices(dateStr: string) {
    const tenantId = getRequiredTenantId();
    const query = `
      SELECT 
        inv.id,
        inv.invoice_number AS "invoiceNumber",
        inv.customer_id AS "customerId",
        COALESCE(c.name, 'Walk-in / Cash') AS "customerName",
        COALESCE(c.place, '-') AS "customerPlace",
        inv.payment_type AS "paymentType",
        inv.total_amount AS "totalAmount",
        inv.date,
        inv.notes,
        inv.created_by AS "createdBy",
        COUNT(ii.id)::int AS "itemsCount"
      FROM invoices inv
      LEFT JOIN customers c ON inv.customer_id = c.id
      LEFT JOIN invoice_items ii ON ii.invoice_id = inv.id
      WHERE inv.tenant_id = $1 AND TO_CHAR(inv.date, 'YYYY-MM-DD') = $2
      GROUP BY inv.id, inv.invoice_number, inv.customer_id, c.name, c.place, inv.payment_type, inv.total_amount, inv.date, inv.notes, inv.created_by
      ORDER BY inv.date DESC
    `;
    const res = await localPg.query<any>(query, [tenantId, dateStr]);
    return res.rows;
  },

  async getItemWisePurchaseReport(params: { startDate?: string; endDate?: string; search?: string }) {
    const tenantId = getRequiredTenantId();
    const start = parseDateSafe(params.startDate);
    const end = parseDateSafe(params.endDate);
    if (end) end.setHours(23, 59, 59, 999);

    let query = `
      SELECT 
        it.id AS "itemId",
        it.sku AS "sku",
        it.name AS "itemName",
        u.name AS "baseUnitName",
        COALESCE(SUM(il.base_qty), 0)::numeric AS "totalBaseQty",
        COUNT(il.id)::int AS "inwardEntriesCount",
        COALESCE(AVG(NULLIF(il.cost_price, 0)), it.cost_price_per_base_unit, 0)::numeric AS "avgCostPrice",
        COALESCE(SUM(COALESCE(il.total_cost, il.base_qty * COALESCE(it.cost_price_per_base_unit, 0))), 0)::numeric AS "totalSpent",
        COALESCE(SUM(il.transporter_amount), 0)::numeric AS "totalFreightSpent",
        MAX(il.date) AS "lastInwardDate"
      FROM inventory_ledger il
      JOIN items it ON il.item_id = it.id
      LEFT JOIN units u ON it.base_unit_id = u.id
      WHERE il.tenant_id = $1 AND il.movement_type IN ('INWARD', 'INWARD_PURCHASE')
    `;
    const vals: any[] = [tenantId];
    let idx = 2;
    if (start) {
      query += ` AND il.date >= $${idx++}`;
      vals.push(start);
    }
    if (end) {
      query += ` AND il.date <= $${idx++}`;
      vals.push(end);
    }
    if (params.search && params.search.trim()) {
      query += ` AND (LOWER(it.name) LIKE $${idx} OR LOWER(it.sku) LIKE $${idx})`;
      vals.push(`%${params.search.trim().toLowerCase()}%`);
      idx++;
    }
    query += `
      GROUP BY it.id, it.sku, it.name, u.name, it.cost_price_per_base_unit
      ORDER BY "totalSpent" DESC, "totalBaseQty" DESC
    `;

    const res = await localPg.query<any>(query, vals);
    return res.rows.map(row => ({
      itemId: row.itemId,
      sku: row.sku,
      itemName: row.itemName,
      baseUnitName: row.baseUnitName || 'Unit',
      totalBaseQty: Number(row.totalBaseQty),
      inwardEntriesCount: Number(row.inwardEntriesCount),
      avgCostPrice: Number(row.avgCostPrice),
      totalSpent: Number(row.totalSpent),
      totalFreightSpent: Number(row.totalFreightSpent),
      lastInwardDate: row.lastInwardDate,
    }));
  },

  async getItemPurchaseDetails(itemId: string, params: { startDate?: string; endDate?: string }) {
    const tenantId = getRequiredTenantId();
    const start = parseDateSafe(params.startDate);
    const end = parseDateSafe(params.endDate);
    if (end) end.setHours(23, 59, 59, 999);

    let query = `
      SELECT 
        il.id,
        il.item_id AS "itemId",
        it.name AS "itemName",
        it.sku,
        il.entered_qty AS "enteredQty",
        u.name AS "enteredUnitName",
        il.base_qty AS "baseQty",
        il.cost_price AS "costPrice",
        COALESCE(il.total_cost, il.base_qty * COALESCE(il.cost_price, it.cost_price_per_base_unit, 0)) AS "totalCost",
        il.transporter_amount AS "transporterAmount",
        il.vendor_id AS "vendorId",
        v.name AS "vendorName",
        il.transporter_id AS "transporterId",
        t.name AS "transporterName",
        il.date,
        il.remarks,
        il.created_by_user_id AS "createdByUserId"
      FROM inventory_ledger il
      JOIN items it ON il.item_id = it.id
      LEFT JOIN units u ON il.entered_unit_id = u.id
      LEFT JOIN vendors v ON il.vendor_id = v.id
      LEFT JOIN transporters t ON il.transporter_id = t.id
      WHERE il.tenant_id = $1 AND il.item_id = $2 AND il.movement_type IN ('INWARD', 'INWARD_PURCHASE')
    `;
    const vals: any[] = [tenantId, itemId];
    let idx = 3;
    if (start) {
      query += ` AND il.date >= $${idx++}`;
      vals.push(start);
    }
    if (end) {
      query += ` AND il.date <= $${idx++}`;
      vals.push(end);
    }
    query += ` ORDER BY il.date DESC`;

    const res = await localPg.query<any>(query, vals);
    return res.rows;
  },

  async getCustomerDuesReport(params?: { place?: string; search?: string; onlyWithDue?: boolean }) {
    const tenantId = getRequiredTenantId();
    let query = `
      SELECT 
        c.id,
        c.name,
        c.place,
        c.current_balance AS "currentBalance",
        c.credit_score AS "creditScore",
        COALESCE(inv_stats.total_invoiced, 0)::numeric AS "totalInvoiced",
        COALESCE(pay_stats.total_paid, 0)::numeric AS "totalPaid",
        last_tx.last_activity_date AS "lastActivityDate"
      FROM customers c
      LEFT JOIN (
        SELECT customer_id, SUM(total_amount) AS total_invoiced
        FROM invoices WHERE tenant_id = $1 GROUP BY customer_id
      ) inv_stats ON inv_stats.customer_id = c.id
      LEFT JOIN (
        SELECT customer_id, SUM(amount) AS total_paid
        FROM customer_ledger WHERE tenant_id = $1 AND entry_type IN ('PAYMENT_RECEIVED', 'PAYMENT_CREDIT') GROUP BY customer_id
      ) pay_stats ON pay_stats.customer_id = c.id
      LEFT JOIN (
        SELECT customer_id, MAX(date) AS last_activity_date
        FROM customer_ledger WHERE tenant_id = $1 GROUP BY customer_id
      ) last_tx ON last_tx.customer_id = c.id
      WHERE c.tenant_id = $1
    `;
    const vals: any[] = [tenantId];
    let idx = 2;

    if (params?.onlyWithDue !== false) {
      query += ` AND c.current_balance > 0`;
    }
    if (params?.place && params.place.trim()) {
      query += ` AND LOWER(c.place) = $${idx++}`;
      vals.push(params.place.trim().toLowerCase());
    }
    if (params?.search && params.search.trim()) {
      query += ` AND (LOWER(c.name) LIKE $${idx} OR LOWER(c.place) LIKE $${idx})`;
      vals.push(`%${params.search.trim().toLowerCase()}%`);
      idx++;
    }

    query += ` ORDER BY c.current_balance DESC, c.name ASC`;
    const res = await localPg.query<any>(query, vals);
    return res.rows.map(row => ({
      id: row.id,
      name: row.name,
      place: row.place,
      currentBalance: Number(row.currentBalance || 0),
      creditScore: Number(row.creditScore || 1),
      totalInvoiced: Number(row.totalInvoiced || 0),
      totalPaid: Number(row.totalPaid || 0),
      lastActivityDate: row.lastActivityDate,
    }));
  },

  async getVendorReport(params: { startDate?: string; endDate?: string; search?: string }) {
    const tenantId = getRequiredTenantId();
    const start = parseDateSafe(params.startDate);
    const end = parseDateSafe(params.endDate);
    if (end) end.setHours(23, 59, 59, 999);

    let periodWhere = `WHERE vl.tenant_id = $1`;
    const periodVals: any[] = [tenantId];
    let pIdx = 2;
    if (start) {
      periodWhere += ` AND vl.date >= $${pIdx++}`;
      periodVals.push(start);
    }
    if (end) {
      periodWhere += ` AND vl.date <= $${pIdx++}`;
      periodVals.push(end);
    }

    let query = `
      SELECT 
        v.id,
        v.name,
        v.phone,
        v.place,
        v.current_balance AS "currentBalance",
        COALESCE(period_stats.purchases_in_period, 0)::numeric AS "purchasesInPeriod",
        COALESCE(period_stats.payments_in_period, 0)::numeric AS "paymentsInPeriod",
        COALESCE(period_stats.inward_count, 0)::int AS "inwardCount",
        period_stats.last_transaction_date AS "lastTransactionDate"
      FROM vendors v
      LEFT JOIN (
        SELECT 
          vl.vendor_id,
          SUM(CASE WHEN vl.entry_type IN ('PURCHASE_INWARD', 'PURCHASE') THEN vl.amount ELSE 0 END) AS purchases_in_period,
          SUM(CASE WHEN vl.entry_type IN ('PAYMENT_MADE', 'PAYMENT') THEN vl.amount ELSE 0 END) AS payments_in_period,
          COUNT(CASE WHEN vl.entry_type IN ('PURCHASE_INWARD', 'PURCHASE') THEN 1 END) AS inward_count,
          MAX(vl.date) AS last_transaction_date
        FROM vendor_ledger vl
        ${periodWhere}
        GROUP BY vl.vendor_id
      ) period_stats ON period_stats.vendor_id = v.id
      WHERE v.tenant_id = $1
    `;

    const vals = [...periodVals];
    let idx = pIdx;
    if (params.search && params.search.trim()) {
      query += ` AND (LOWER(v.name) LIKE $${idx} OR LOWER(COALESCE(v.place, '')) LIKE $${idx})`;
      vals.push(`%${params.search.trim().toLowerCase()}%`);
      idx++;
    }

    query += ` ORDER BY v.current_balance DESC, "purchasesInPeriod" DESC, v.name ASC`;

    const res = await localPg.query<any>(query, vals);
    return res.rows.map(row => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
      place: row.place,
      currentBalance: Number(row.currentBalance || 0),
      purchasesInPeriod: Number(row.purchasesInPeriod || 0),
      paymentsInPeriod: Number(row.paymentsInPeriod || 0),
      inwardCount: Number(row.inwardCount || 0),
      lastTransactionDate: row.lastTransactionDate,
    }));
  },

  async getTransporterReport(params: { startDate?: string; endDate?: string; search?: string }) {
    const tenantId = getRequiredTenantId();
    const start = parseDateSafe(params.startDate);
    const end = parseDateSafe(params.endDate);
    if (end) end.setHours(23, 59, 59, 999);

    let periodWhere = `WHERE tl.tenant_id = $1`;
    const periodVals: any[] = [tenantId];
    let pIdx = 2;
    if (start) {
      periodWhere += ` AND tl.date >= $${pIdx++}`;
      periodVals.push(start);
    }
    if (end) {
      periodWhere += ` AND tl.date <= $${pIdx++}`;
      periodVals.push(end);
    }

    let query = `
      SELECT 
        t.id,
        t.name,
        t.current_balance AS "currentBalance",
        t.kacha_balance AS "kachaBalance",
        t.pakka_balance AS "pakkaBalance",
        COALESCE(period_stats.freight_accrued, 0)::numeric AS "freightAccruedInPeriod",
        COALESCE(period_stats.payouts_made, 0)::numeric AS "payoutsInPeriod",
        COALESCE(period_stats.trips_count, 0)::int AS "tripsCount",
        period_stats.last_trip_date AS "lastTripDate"
      FROM transporters t
      LEFT JOIN (
        SELECT 
          tl.transporter_id,
          SUM(CASE WHEN tl.entry_type IN ('FREIGHT_ACCRUAL', 'ACCRUAL') THEN tl.amount ELSE 0 END) AS freight_accrued,
          SUM(CASE WHEN tl.entry_type IN ('PAYMENT', 'PAYMENT_MADE') THEN tl.amount ELSE 0 END) AS payouts_made,
          COUNT(CASE WHEN tl.entry_type IN ('FREIGHT_ACCRUAL', 'ACCRUAL') THEN 1 END) AS trips_count,
          MAX(tl.date) AS last_trip_date
        FROM transporter_ledger tl
        ${periodWhere}
        GROUP BY tl.transporter_id
      ) period_stats ON period_stats.transporter_id = t.id
      WHERE t.tenant_id = $1
    `;

    const vals = [...periodVals];
    let idx = pIdx;
    if (params.search && params.search.trim()) {
      query += ` AND LOWER(t.name) LIKE $${idx++}`;
      vals.push(`%${params.search.trim().toLowerCase()}%`);
    }

    query += ` ORDER BY t.current_balance DESC, "freightAccruedInPeriod" DESC, t.name ASC`;

    const res = await localPg.query<any>(query, vals);
    return res.rows.map(row => ({
      id: row.id,
      name: row.name,
      currentBalance: Number(row.currentBalance || 0),
      kachaBalance: Number(row.kachaBalance || 0),
      pakkaBalance: Number(row.pakkaBalance || 0),
      freightAccruedInPeriod: Number(row.freightAccruedInPeriod || 0),
      payoutsInPeriod: Number(row.payoutsInPeriod || 0),
      tripsCount: Number(row.tripsCount || 0),
      lastTripDate: row.lastTripDate,
    }));
  },

  async getAuditTrailReport(params: {
    startDate?: string;
    endDate?: string;
    userId?: string;
    actionType?: string;
    limit?: number;
    offset?: number;
  }) {
    const tenantId = getRequiredTenantId();
    let whereClause = `WHERE al.tenant_id = $1`;
    const queryParams: any[] = [tenantId];
    let idx = 2;

    const start = parseDateSafe(params.startDate);
    const end = parseDateSafe(params.endDate);
    if (end) end.setHours(23, 59, 59, 999);

    if (start) {
      whereClause += ` AND al.created_at >= $${idx++}`;
      queryParams.push(start);
    }
    if (end) {
      whereClause += ` AND al.created_at <= $${idx++}`;
      queryParams.push(end);
    }
    if (params.userId && params.userId !== 'ALL') {
      whereClause += ` AND al.user_id = $${idx++}`;
      queryParams.push(params.userId);
    }
    if (params.actionType && params.actionType !== 'ALL') {
      whereClause += ` AND al.action_type = $${idx++}`;
      queryParams.push(params.actionType);
    }

    const countRes = await localPg.query<{ count: string }>(
      `SELECT COUNT(*)::int as count FROM activity_logs al ${whereClause}`,
      queryParams
    );
    const totalCount = parseInt(countRes.rows[0]?.count || '0', 10);

    const limit = params.limit || 100;
    const offset = params.offset || 0;

    const logsQuery = `
      SELECT al.id, al.user_id as "userId", al.username, al.user_full_name as "userFullName",
             al.user_role as "userRole", al.action_type as "actionType", al.entity_type as "entityType",
             al.entity_id as "entityId", al.entity_name as "entityName", al.description,
             al.amount, al.details, al.created_at as "createdAt"
      FROM activity_logs al
      ${whereClause}
      ORDER BY al.created_at DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    const logsVals = [...queryParams, limit, offset];
    const logsRes = await localPg.query<any>(logsQuery, logsVals);

    const actionTypesRes = await localPg.query<{ action_type: string }>(
      `SELECT DISTINCT action_type FROM activity_logs WHERE tenant_id = $1 ORDER BY action_type ASC`,
      [tenantId]
    );
    const usersRes = await localPg.query<any>(
      `SELECT id, username, full_name as "fullName", role FROM users WHERE tenant_id = $1 ORDER BY full_name ASC`,
      [tenantId]
    );

    return {
      totalCount,
      limit,
      offset,
      logs: logsRes.rows,
      actionTypes: actionTypesRes.rows.map(r => r.action_type),
      usersList: usersRes.rows,
    };
  }
};

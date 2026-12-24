import { db } from '../db/repository';
import { AuthenticatedUser } from '../middlewares/auth';

export async function listVendors() {
  return await db.listVendors();
}

export async function createVendor(data: { name: string; phone?: string; place?: string }) {
  if (!data.name || data.name.trim() === '') {
    throw new Error('Vendor name is required');
  }
  return await db.createVendor(data);
}

export async function deleteVendor(id: string) {
  const existing = await db.findVendorById(id);
  if (!existing) {
    throw new Error('Vendor not found');
  }
  return await db.deleteVendor(id);
}

export async function recordVendorPayment(
  dto: {
    vendorId: string;
    amount: number;
    notes?: string;
    date?: string;
  },
  user?: AuthenticatedUser
) {
  if (dto.amount <= 0) {
    throw new Error('Payment amount must be greater than zero');
  }

  const paymentDate = dto.date ? new Date(dto.date) : new Date();
  const vendor = await db.findVendorById(dto.vendorId);

  if (!vendor) {
    throw new Error('Vendor not found');
  }

  // Payment reduces payable
  const newBalance = Number(vendor.currentBalance) - dto.amount;
  await db.updateVendorBalance(dto.vendorId, -dto.amount);

  const entry = await db.recordVendorLedger({
    vendorId: dto.vendorId,
    entryType: 'PAYMENT_MADE',
    amount: dto.amount,
    runningBalance: newBalance,
    date: paymentDate,
    notes: dto.notes?.trim() || `Payment made of ₹ ${dto.amount.toLocaleString('en-IN')}`,
  });

  await db.enqueueOutbox('VendorLedger', entry.id, 'INSERT', {
    vendorId: dto.vendorId,
    amount: dto.amount,
    date: paymentDate,
  });

  if (user) {
    await db.logActivity({
      userId: user.id,
      username: user.username,
      userFullName: user.fullName,
      userRole: user.role,
      actionType: 'VENDOR_PAYMENT',
      entityType: 'VENDOR',
      entityId: dto.vendorId,
      entityName: vendor.name,
      description: `Paid ₹${dto.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} to Vendor ${vendor.name}`,
      amount: dto.amount,
      details: {
        vendorId: dto.vendorId,
        amount: dto.amount,
        notes: dto.notes,
      },
    });
  }

  return entry;
}

export async function recordVendorAdjustment(dto: {
  vendorId: string;
  amount: number;
  type: 'ADD' | 'SUBTRACT';
  description: string;
  date?: string;
}) {
  if (dto.amount <= 0) {
    throw new Error('Adjustment amount must be greater than zero');
  }
  if (!dto.description || dto.description.trim() === '') {
    throw new Error('Description is required for balance adjustment');
  }

  const adjDate = dto.date ? new Date(dto.date) : new Date();
  const vendor = await db.findVendorById(dto.vendorId);

  if (!vendor) {
    throw new Error('Vendor not found');
  }

  const delta = dto.type === 'ADD' ? dto.amount : -dto.amount;
  const newBalance = Number(vendor.currentBalance) + delta;
  await db.updateVendorBalance(dto.vendorId, delta);

  const entry = await db.recordVendorLedger({
    vendorId: dto.vendorId,
    entryType: 'ADJUSTMENT',
    amount: delta,
    runningBalance: newBalance,
    date: adjDate,
    notes: `[${dto.type === 'ADD' ? '+ ADDED' : '- SUBTRACTED'}] ${dto.description.trim()}`,
  });

  await db.enqueueOutbox('VendorLedger', entry.id, 'INSERT', {
    vendorId: dto.vendorId,
    amount: delta,
    date: adjDate,
  });

  return entry;
}

export async function getVendorLedger(params: {
  vendorId: string;
  startDate?: string;
  endDate?: string;
}) {
  return await db.getVendorLedger(params.vendorId, params.startDate, params.endDate);
}

export async function createItemWithPurchasePrice(data: {
  sku: string;
  name: string;
  description?: string;
  baseUnitId: string;
  vendorId?: string | null;
  costPricePerBaseUnit?: number;
  conversions?: { unitId: string; multiplier: number; parentUnitId?: string }[];
}) {
  if (!data.sku || !data.name || !data.baseUnitId) {
    throw new Error('SKU, product name, and base unit are required');
  }
  return await db.createItem({
    sku: data.sku.trim(),
    name: data.name.trim(),
    description: data.description?.trim(),
    baseUnitId: data.baseUnitId,
    vendorId: data.vendorId || null,
    trackTransporter: false,
    costPricePerBaseUnit: data.costPricePerBaseUnit !== undefined ? Number(data.costPricePerBaseUnit) : null,
    conversions: data.conversions,
  });
}

export async function updateItemPurchasePriceAndVendor(
  itemId: string,
  purchasePrice: number,
  vendorId?: string | null
) {
  if (purchasePrice < 0) {
    throw new Error('Purchase price cannot be negative');
  }
  return await db.updateItemPurchasePrice(itemId, purchasePrice, vendorId);
}

export async function getVendorTransactions(params: {
  vendorId: string;
  includeSettled?: boolean;
}) {
  return await db.getVendorTransactions(params.vendorId, params.includeSettled);
}

export async function recordVendorTransaction(
  dto: {
    vendorId: string;
    type: 'WITHDRAW' | 'DEPOSIT';
    amount: number;
    date?: string;
    description?: string;
    underReview?: boolean;
  },
  user?: AuthenticatedUser
) {
  if (dto.amount <= 0) {
    throw new Error('Transaction amount must be greater than zero');
  }
  const vendor = await db.findVendorById(dto.vendorId);
  const transaction = await db.recordVendorTransaction({
    vendorId: dto.vendorId,
    type: dto.type,
    amount: dto.amount,
    date: dto.date,
    description: dto.description?.trim(),
    underReview: dto.underReview,
  });

  if (user && vendor) {
    await db.logActivity({
      userId: user.id,
      username: user.username,
      userFullName: user.fullName,
      userRole: user.role,
      actionType: 'VENDOR_TRANSACTION',
      entityType: 'VENDOR',
      entityId: dto.vendorId,
      entityName: vendor.name,
      description: `Recorded ${dto.type === 'DEPOSIT' ? 'Deposit / Payout' : 'Withdrawal / Debit'} of ₹${dto.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} for Vendor ${vendor.name}`,
      amount: dto.amount,
      details: {
        vendorId: dto.vendorId,
        type: dto.type,
        amount: dto.amount,
        description: dto.description,
        underReview: dto.underReview,
      },
    });
  }

  return transaction;
}

export async function updateVendorTransaction(
  id: string,
  dto: {
    amount?: number;
    type?: 'WITHDRAW' | 'DEPOSIT';
    date?: string;
    description?: string;
    underReview?: boolean;
  },
  user?: AuthenticatedUser
) {
  if (dto.amount !== undefined && dto.amount <= 0) {
    throw new Error('Transaction amount must be greater than zero');
  }
  return await db.updateVendorTransaction(
    id,
    {
      amount: dto.amount,
      type: dto.type,
      date: dto.date,
      description: dto.description?.trim(),
      underReview: dto.underReview,
    },
    user
  );
}

export async function settleVendorTransactions(
  dto: {
    vendorId: string;
    transactionIds: string[];
    roundingAmount?: number;
    settlementDate?: string;
  },
  user?: AuthenticatedUser
) {
  const result = await db.settleVendorTransactions({
    vendorId: dto.vendorId,
    transactionIds: dto.transactionIds,
    roundingAmount: Number(dto.roundingAmount || 0),
    settlementDate: dto.settlementDate,
  });

  if (user) {
    const vendor = await db.findVendorById(dto.vendorId);
    await db.logActivity({
      userId: user.id,
      username: user.username,
      userFullName: user.fullName,
      userRole: user.role,
      actionType: 'VENDOR_SETTLEMENT',
      entityType: 'VENDOR',
      entityId: dto.vendorId,
      entityName: vendor?.name || dto.vendorId,
      description: `Settled ${dto.transactionIds.length} transactions for Vendor ${vendor?.name || ''} (Total: ₹${result.totalDeposit.toLocaleString('en-IN', { minimumFractionDigits: 2 })})`,
      amount: result.totalDeposit,
      details: {
        vendorId: dto.vendorId,
        transactionIds: dto.transactionIds,
        settlementId: result.settlementId,
        totalDeposit: result.totalDeposit,
        totalWithdraw: result.totalWithdraw,
        roundingAmount: result.roundingAmount,
      },
    });
  }

  return result;
}


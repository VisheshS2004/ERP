import { db } from '../db/repository';
import { convertToBaseQty, formatBreakdown } from './unitConverter';
import { AuthenticatedUser } from '../middlewares/auth';

export interface RecordDndDTO {
  itemId: string;
  enteredQty: number;
  enteredUnitId?: string;
}

export interface RecordCouponDTO {
  itemId: string;
  amount: number;
  date: string;
  vendorId?: string;
}

// -------------------------------------------------------------
// DND SERVICE METHODS
// -------------------------------------------------------------
export async function recordDndOutward(dto: RecordDndDTO, userId?: string) {
  const item = await db.findItemById(dto.itemId);
  if (!item) {
    throw new Error('Product not found');
  }

  const qty = Number(dto.enteredQty);
  if (isNaN(qty) || qty <= 0) {
    throw new Error('DND quantity must be greater than 0');
  }

  const unitId = dto.enteredUnitId || item.baseUnitId;
  const { baseQty } = await convertToBaseQty(dto.itemId, unitId, qty);

  const record = await db.createDndRecord({
    itemId: dto.itemId,
    enteredQty: qty,
    enteredUnitId: unitId,
    baseQty,
    userId,
  });

  return record;
}

export async function equalizeDnd(id: string) {
  const updated = await db.equalizeDndRecord(id);
  if (!updated) {
    throw new Error('DND record not found');
  }
  return updated;
}

export async function equalizeProductDnd(itemId: string) {
  return await db.equalizeProductDnd(itemId);
}

export async function listDndRecords(filter?: { status?: string; itemId?: string }) {
  return await db.listDndRecords(filter);
}

export async function getDndSummary() {
  const summary = await db.getDndSummary();
  return await Promise.all(
    summary.map(async (s) => {
      const pendingBreakdown = await formatBreakdown(s.itemId, Number(s.pendingToCollect));
      const totalBreakdown = await formatBreakdown(s.itemId, Number(s.totalDndUsed));
      return {
        ...s,
        pendingBreakdown,
        totalBreakdown,
      };
    })
  );
}

// -------------------------------------------------------------
// COUPONS SERVICE METHODS
// -------------------------------------------------------------
export async function recordCouponReceived(dto: RecordCouponDTO) {
  const item = await db.findItemById(dto.itemId);
  if (!item) {
    throw new Error('Product not found');
  }

  const amount = Number(dto.amount);
  if (isNaN(amount) || amount <= 0) {
    throw new Error('Coupon amount must be greater than 0');
  }

  const dateObj = dto.date ? new Date(dto.date) : new Date();
  if (isNaN(dateObj.getTime())) {
    throw new Error('Invalid coupon date provided');
  }

  return await db.createCouponRecord({
    itemId: dto.itemId,
    amount,
    date: dateObj,
    vendorId: dto.vendorId,
  });
}

export async function markCouponCollected(
  id: string,
  vendorId?: string,
  user?: AuthenticatedUser
) {
  const updated = await db.markCouponCollected(id, vendorId, user);
  if (!updated) {
    throw new Error('Coupon record not found');
  }
  return updated;
}

export async function markProductCouponsCollected(
  itemId: string,
  vendorId?: string,
  user?: AuthenticatedUser
) {
  return await db.markProductCouponsCollected(itemId, vendorId, user);
}

export async function listCoupons(filter?: { status?: string; itemId?: string }) {
  return await db.listCoupons(filter);
}

export async function getCouponsSummary() {
  return await db.getCouponsSummary();
}

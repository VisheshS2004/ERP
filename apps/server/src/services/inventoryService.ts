import { db } from '../db/repository';
import { convertToBaseQty, formatBreakdown, invalidateUnitFactorsCache } from './unitConverter';
import { AuthenticatedUser } from '../middlewares/auth';
import { maskItemForEmployee, maskInventoryLedgerForEmployee } from '../middlewares/fieldMasker';

export interface CreateItemDTO {
  sku: string;
  name: string;
  description?: string;
  baseUnitId: string;
  trackTransporter?: boolean;
  costPricePerBaseUnit?: number;
  kachaFreightRate?: number;
  pakkaFreightRate?: number;
  conversions?: {
    unitId: string;
    multiplier: number;
    parentUnitId?: string;
  }[];
}

export interface InwardStockDTO {
  itemId: string;
  enteredQty: number;
  enteredUnitId: string;
  costPrice?: number;
  transporterId?: string;
  transporterAmount?: number;
  kachaQty?: number;
  pakkaQty?: number;
  vendorId?: string;
  date?: string;
  remarks?: string;
}

export async function createItem(dto: CreateItemDTO) {
  const item = await db.createItem({
    sku: dto.sku.trim(),
    name: dto.name.trim(),
    description: dto.description?.trim(),
    baseUnitId: dto.baseUnitId,
    trackTransporter: dto.trackTransporter ?? false,
    costPricePerBaseUnit: dto.costPricePerBaseUnit,
    kachaFreightRate: dto.kachaFreightRate,
    pakkaFreightRate: dto.pakkaFreightRate,
    conversions: dto.conversions,
  });

  await db.enqueueOutbox('Item', item.id, 'INSERT', { id: item.id, sku: item.sku, name: item.name });
  invalidateUnitFactorsCache(item.id);
  return item;
}

export async function updateItemPackagingUnits(
  itemId: string,
  conversions: { unitId: string; multiplier: number; parentUnitId?: string }[],
  user?: AuthenticatedUser
) {
  const item = await db.findItemById(itemId);
  if (!item) {
    throw new Error('Item not found');
  }

  const updatedItem = await db.updateItemPackagingUnits(itemId, conversions);
  invalidateUnitFactorsCache(itemId);
  await db.enqueueOutbox('Item', updatedItem.id, 'UPDATE', { id: updatedItem.id, conversions });
  return maskItemForEmployee(updatedItem, user);
}

export async function updateItem(
  id: string,
  dto: {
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
  },
  user?: AuthenticatedUser
) {
  const existing = await db.findItemById(id);
  if (!existing) {
    throw new Error('Item not found');
  }

  const updated = await db.updateItem(id, dto);
  invalidateUnitFactorsCache(id);
  return maskItemForEmployee(updated, user);
}

export async function recordInwardStock(dto: InwardStockDTO, user: AuthenticatedUser) {
  const item = await db.findItemById(dto.itemId);
  if (!item) {
    throw new Error('Item not found');
  }

  const { baseQty } = await convertToBaseQty(dto.itemId, dto.enteredUnitId, dto.enteredQty);
  const entryDate = dto.date ? new Date(dto.date) : new Date();

  // Automatic purchase price calculation:
  // If item has a configured costPricePerBaseUnit, scale it to the entered unit!
  let unitCostPrice: number | null = null;
  if (item.costPricePerBaseUnit !== null && item.costPricePerBaseUnit !== undefined) {
    const baseRate = Number(item.costPricePerBaseUnit);
    const multiplier = dto.enteredQty > 0 ? (baseQty / dto.enteredQty) : 1;
    unitCostPrice = Math.round((baseRate * multiplier + Number.EPSILON) * 100) / 100;
  } else if (dto.costPrice !== undefined && dto.costPrice !== null) {
    unitCostPrice = Number(dto.costPrice);
  }

  const totalCost = unitCostPrice ? Number((unitCostPrice * dto.enteredQty).toFixed(2)) : null;

  // Determine vendor: either from dto.vendorId or item.vendorId
  const vendorId = dto.vendorId || item.vendorId || null;

  // Transporter management (Quantity credit: Kacha + Pakka)
  const hasTransporter = !!dto.transporterId;
  const kachaQty = dto.kachaQty !== undefined && dto.kachaQty !== null ? Number(dto.kachaQty) : 0;
  const pakkaQty = dto.pakkaQty !== undefined && dto.pakkaQty !== null ? Number(dto.pakkaQty) : 0;

  if (hasTransporter) {
    if (kachaQty < 0 || pakkaQty < 0) {
      throw new Error('Kacha and Pakka quantities cannot be negative.');
    }
    const diff = Math.abs((kachaQty + pakkaQty) - dto.enteredQty);
    if (diff > 0.001) {
      throw new Error(
        `The sum of Kacha (${kachaQty}) and Pakka (${pakkaQty}) must equal total inward quantity (${dto.enteredQty}).`
      );
    }
  }

  let freightRupees = 0;
  if (hasTransporter) {
    if (dto.transporterAmount !== undefined && dto.transporterAmount !== null && !isNaN(Number(dto.transporterAmount)) && Number(dto.transporterAmount) > 0) {
      freightRupees = Number(Number(dto.transporterAmount).toFixed(2));
    } else {
      // Auto-compute from item's freight fare if configured
      const kRate = item.kachaFreightRate !== null && item.kachaFreightRate !== undefined ? Number(item.kachaFreightRate) : 0;
      const pRate = item.pakkaFreightRate !== null && item.pakkaFreightRate !== undefined ? Number(item.pakkaFreightRate) : 0;
      if (kRate > 0 || pRate > 0) {
        const multiplier = dto.enteredQty > 0 ? (baseQty / dto.enteredQty) : 1;
        const unitKachaRate = Math.round((kRate * multiplier + Number.EPSILON) * 100) / 100;
        const unitPakkaRate = Math.round((pRate * multiplier + Number.EPSILON) * 100) / 100;
        freightRupees = Math.round(((kachaQty * unitKachaRate) + (pakkaQty * unitPakkaRate) + Number.EPSILON) * 100) / 100;
      }
    }
  }

  // 1. Create Inventory Ledger
  const ledger = await db.recordInwardLedger({
    itemId: dto.itemId,
    transporterId: hasTransporter ? dto.transporterId : null,
    vendorId,
    enteredQty: dto.enteredQty,
    enteredUnitId: dto.enteredUnitId,
    baseQty,
    costPrice: unitCostPrice,
    totalCost,
    transporterAmount: hasTransporter && freightRupees > 0 ? freightRupees : null,
    kachaQty: hasTransporter ? kachaQty : 0,
    pakkaQty: hasTransporter ? pakkaQty : 0,
    date: entryDate,
    remarks: dto.remarks?.trim(),
    createdByUserId: user.id,
  });

  // 2. Increment Item Stock
  await db.updateItemStock(dto.itemId, baseQty);

  // 3. If vendor is specified and total payable is calculated, credit Vendor Ledger automatically
  if (vendorId && totalCost && totalCost > 0) {
    const vendor = await db.findVendorById(vendorId);
    if (vendor) {
      const newVendorBalance = Number(vendor.currentBalance) + totalCost;
      await db.updateVendorBalance(vendorId, totalCost);

      const units = await db.listUnits();
      const unit = units.find((u) => u.id === dto.enteredUnitId);
      const unitName = unit ? unit.name : 'units';

      await db.recordVendorLedger({
        vendorId,
        entryType: 'PURCHASE_INWARD',
        itemId: item.id,
        quantity: dto.enteredQty,
        unitName,
        rate: unitCostPrice,
        amount: totalCost,
        runningBalance: newVendorBalance,
        date: entryDate,
        notes: `Stock Inward: ${dto.enteredQty} ${unitName} of ${item.name} @ ₹${unitCostPrice?.toLocaleString('en-IN')}/${unitName}`,
        inventoryLedgerId: ledger.id,
      });
    }
  }

  // 4. If transporter tracked, credit freight charges (in ₹) to Transporter financial balance,
  // and credit physical packaging quantities (Kacha & Pakka) to physical balance
  if (hasTransporter && dto.transporterId) {
    const transporter = await db.findTransporterById(dto.transporterId);
    if (transporter) {
      const newBalance = Number(transporter.currentBalance) + freightRupees;
      await db.updateTransporterBalance(dto.transporterId, freightRupees, kachaQty, pakkaQty);

      const units = await db.listUnits();
      const unit = units.find((u) => u.id === dto.enteredUnitId);
      const unitName = unit ? unit.name : 'units';

      await db.recordTransporterLedger({
        transporterId: dto.transporterId,
        entryType: 'FREIGHT_ACCRUAL',
        amount: freightRupees,
        kachaQty,
        pakkaQty,
        unitName,
        runningBalance: newBalance,
        date: entryDate,
        notes: `Inward for ${item.name}: ${kachaQty} Kacha + ${pakkaQty} Pakka (${dto.enteredQty} ${unitName})${freightRupees > 0 ? ` • Freight: ₹${freightRupees.toLocaleString('en-IN')}` : ''}`,
        inventoryLedgerId: ledger.id,
      });
    }
  }

  await db.enqueueOutbox('InventoryLedger', ledger.id, 'INSERT', {
    id: ledger.id,
    itemId: dto.itemId,
    baseQty,
    date: entryDate,
  });

  const units = await db.listUnits();
  const unit = units.find((u) => u.id === dto.enteredUnitId);
  await db.logActivity({
    userId: user.id,
    username: user.username,
    userFullName: user.fullName,
    userRole: user.role,
    actionType: 'STOCK_INWARD',
    entityType: 'INVENTORY',
    entityId: dto.itemId,
    entityName: item.name,
    description: `Inwarded ${dto.enteredQty} ${unit?.name || 'units'} of ${item.name}${totalCost ? ` (Cost: ₹${totalCost.toLocaleString('en-IN')})` : ''}`,
    amount: totalCost || 0,
    details: {
      itemId: dto.itemId,
      enteredQty: dto.enteredQty,
      baseQty,
      vendorId,
      transporterId: dto.transporterId,
    },
  });

  return maskInventoryLedgerForEmployee(ledger, user);
}

export async function listItemsWithStock(user?: AuthenticatedUser) {
  const items = await db.listItems();

  return await Promise.all(
    items.map(async (item) => {
      const breakdown = await formatBreakdown(item, Number(item.currentStockBaseQty));
      const masked = maskItemForEmployee(item, user);
      return {
        ...masked,
        stockBreakdown: breakdown,
      };
    })
  );
}

export async function getInventoryHistory(filter: {
  itemId?: string;
  startDate?: string;
  endDate?: string;
  user?: AuthenticatedUser;
}) {
  const history = await db.getInventoryHistory(filter);
  return history.map((log) => maskInventoryLedgerForEmployee(log, filter.user));
}

export async function deleteInwardStock(id: string, user: AuthenticatedUser) {
  const { deletedEntry, newStockBaseQty } = await db.deleteInwardEntry(id);

  await db.logActivity({
    userId: user.id,
    username: user.username,
    userFullName: user.fullName,
    userRole: user.role,
    actionType: 'DELETE_INWARD',
    entityType: 'INVENTORY',
    entityId: deletedEntry.itemId,
    entityName: deletedEntry.itemName,
    description: `Deleted inward entry of ${deletedEntry.enteredQty} ${deletedEntry.enteredUnitName || 'units'} for ${deletedEntry.itemName} (Stock updated to ${newStockBaseQty})`,
    amount: Number(deletedEntry.totalCost || 0),
    details: {
      inwardLedgerId: id,
      itemId: deletedEntry.itemId,
      enteredQty: deletedEntry.enteredQty,
      baseQty: deletedEntry.baseQty,
      newStockBaseQty,
    },
  });

  return {
    message: 'Inward stock entry deleted and stock updated',
    deletedEntry,
    newStockBaseQty,
  };
}

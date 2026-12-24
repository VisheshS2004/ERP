import { Router } from 'express';
import { db } from '../db/repository';
import { authenticateToken, AuthRequest, requireAdmin, requireSuperAdmin } from '../middlewares/auth';
import {
  createItem,
  updateItem,
  updateItemPackagingUnits,
  recordInwardStock,
  deleteInwardStock,
  listItemsWithStock,
  getInventoryHistory,
} from '../services/inventoryService';

const router = Router();

// List master units
router.get('/units', authenticateToken, async (req, res) => {
  try {
    const units = await db.listUnits();
    res.json(units);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create custom unit
router.post('/units', authenticateToken, async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Unit name is required' });

    const unit = await db.createUnit(name);
    res.status(201).json(unit);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// List items with stock breakdown (Cost prices masked for Employees)
router.get('/items', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const items = await listItemsWithStock(req.user);
    res.json(items);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create item with base unit and hierarchical conversions
router.post('/items', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { sku, name, description, baseUnitId, trackTransporter, costPricePerBaseUnit, kachaFreightRate, pakkaFreightRate, conversions } = req.body;

    if (!sku || !name || !baseUnitId) {
      return res.status(400).json({ error: 'SKU, name, and base unit are required' });
    }

    const item = await createItem({
      sku,
      name,
      description,
      baseUnitId,
      trackTransporter: Boolean(trackTransporter || Number(kachaFreightRate || 0) > 0 || Number(pakkaFreightRate || 0) > 0),
      costPricePerBaseUnit: req.user?.role === 'ADMIN' ? costPricePerBaseUnit : null,
      kachaFreightRate: kachaFreightRate !== undefined && kachaFreightRate !== null && !isNaN(Number(kachaFreightRate)) ? Number(kachaFreightRate) : undefined,
      pakkaFreightRate: pakkaFreightRate !== undefined && pakkaFreightRate !== null && !isNaN(Number(pakkaFreightRate)) ? Number(pakkaFreightRate) : undefined,
      conversions,
    });

    res.status(201).json(item);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: Edit entire item master
router.put('/items/:id', authenticateToken, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const updated = await updateItem(id, req.body, req.user);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update item' });
  }
});

// Admin: Fix or update item purchase price (cost price per base unit)
router.patch('/items/:id/purchase-price', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { purchasePrice } = req.body;
    if (purchasePrice === undefined || purchasePrice === null || isNaN(Number(purchasePrice))) {
      return res.status(400).json({ error: 'A valid purchase price number is required' });
    }

    const updated = await db.updateItemPurchasePrice(id, Number(purchasePrice));
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: Update packaging unit conversions (including compound units)
router.put('/items/:id/conversions', authenticateToken, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { conversions } = req.body;
    if (!Array.isArray(conversions)) {
      return res.status(400).json({ error: 'Conversions must be an array' });
    }
    const updated = await updateItemPackagingUnits(id, conversions, req.user);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: Delete an item from the system
router.delete('/items/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.deleteItem(id);
    if (!result.success) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json({ message: 'Item and its associated records deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Inward stock entry (date-tracked, transporter credited if enabled)
router.post('/inward', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const {
      itemId,
      enteredQty,
      enteredUnitId,
      costPrice,
      transporterId,
      transporterAmount,
      kachaQty,
      pakkaQty,
      vendorId,
      date,
      remarks,
    } = req.body;

    if (!itemId || !enteredQty || !enteredUnitId) {
      return res.status(400).json({ error: 'Item, quantity, and unit are required' });
    }

    const result = await recordInwardStock(
      {
        itemId,
        enteredQty: Number(enteredQty),
        enteredUnitId,
        costPrice: costPrice ? Number(costPrice) : undefined,
        transporterId,
        transporterAmount: transporterAmount ? Number(transporterAmount) : undefined,
        kachaQty: kachaQty !== undefined && kachaQty !== null ? Number(kachaQty) : undefined,
        pakkaQty: pakkaQty !== undefined && pakkaQty !== null ? Number(pakkaQty) : undefined,
        vendorId: vendorId || undefined,
        date,
        remarks,
      },
      req.user!
    );

    res.status(201).json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Inventory stock movements ledger with date-range filtering
router.get('/history', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { itemId, startDate, endDate } = req.query;

    const history = await getInventoryHistory({
      itemId: itemId as string,
      startDate: startDate as string,
      endDate: endDate as string,
      user: req.user,
    });

    res.json(history);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: Delete an inward stock entry (blocked if entry baseQty > available stock)
router.delete('/inward/:id', authenticateToken, requireSuperAdmin, async (req: AuthRequest, res) => {
  try {
    const result = await deleteInwardStock(req.params.id, req.user!);
    res.json(result);
  } catch (error: any) {
    const msg = error.message || 'Failed to delete inward entry';
    const status = msg.includes('not found') ? 404 : 400;
    res.status(status).json({ error: msg });
  }
});

export default router;

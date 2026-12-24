import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middlewares/auth';
import * as dndCouponsService from '../services/dndCouponsService';

const router = Router();

// Apply auth to all DND & Coupons endpoints
router.use(authenticateToken);

// -------------------------------------------------------------
// DND ENDPOINTS
// -------------------------------------------------------------

// 1. List DND records (defaults to pending if ?all is not true, or filter by ?status=)
router.get('/dnd', async (req: AuthRequest, res: Response) => {
  try {
    const { status, itemId, all } = req.query;
    const filterStatus = all === 'true' ? undefined : (status ? String(status) : 'PENDING');
    const records = await dndCouponsService.listDndRecords({
      status: filterStatus,
      itemId: itemId ? String(itemId) : undefined,
    });
    res.json(records);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to list DND records' });
  }
});

// 2. Summary per product for DND
router.get('/dnd/summary', async (req: AuthRequest, res: Response) => {
  try {
    const summary = await dndCouponsService.getDndSummary();
    res.json(summary);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to get DND summary' });
  }
});

// 3. Record DND Outward (automatically subtracts from inventory, auto date)
router.post('/dnd', async (req: AuthRequest, res: Response) => {
  try {
    const { itemId, enteredQty, enteredUnitId } = req.body;
    if (!itemId) {
      return res.status(400).json({ error: 'Product is required' });
    }
    if (!enteredQty || Number(enteredQty) <= 0) {
      return res.status(400).json({ error: 'Valid DND quantity is required' });
    }

    const record = await dndCouponsService.recordDndOutward(
      {
        itemId,
        enteredQty: Number(enteredQty),
        enteredUnitId,
      },
      req.user?.id
    );

    res.status(201).json({
      message: 'DND outward recorded and deducted from inventory',
      record,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to record DND outward' });
  }
});

// 4. Equalize / Clear DND record (collected from company)
router.post('/dnd/:id/equalize', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const record = await dndCouponsService.equalizeDnd(id);
    res.json({
      message: 'DND claim successfully equalized and cleared from company',
      record,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to equalize DND record' });
  }
});

// 5. Equalize all pending DND for a product
router.post('/dnd/equalize-product', async (req: AuthRequest, res: Response) => {
  try {
    const { itemId } = req.body;
    if (!itemId) {
      return res.status(400).json({ error: 'Product ID is required' });
    }
    const result = await dndCouponsService.equalizeProductDnd(itemId);
    res.json({
      message: `Successfully equalized ${result.count} DND records for product`,
      count: result.count,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to equalize product DND' });
  }
});

// -------------------------------------------------------------
// COUPONS ENDPOINTS
// -------------------------------------------------------------

// 1. List coupons (defaults to pending if ?all is not true, or filter by ?status=)
router.get('/coupons', async (req: AuthRequest, res: Response) => {
  try {
    const { status, itemId, all } = req.query;
    const filterStatus = all === 'true' ? undefined : (status ? String(status) : 'PENDING');
    const records = await dndCouponsService.listCoupons({
      status: filterStatus,
      itemId: itemId ? String(itemId) : undefined,
    });
    res.json(records);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to list coupons' });
  }
});

// 2. Summary per product for coupons
router.get('/coupons/summary', async (req: AuthRequest, res: Response) => {
  try {
    const summary = await dndCouponsService.getCouponsSummary();
    res.json(summary);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to get coupons summary' });
  }
});

// 3. Add received coupon (Product, Amount, Manual Date)
router.post('/coupons', async (req: AuthRequest, res: Response) => {
  try {
    const { itemId, amount, date, vendorId } = req.body;
    if (!itemId) {
      return res.status(400).json({ error: 'Product is required' });
    }
    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Valid coupon amount is required' });
    }
    if (!date) {
      return res.status(400).json({ error: 'Coupon date is required' });
    }

    const coupon = await dndCouponsService.recordCouponReceived({
      itemId,
      amount: Number(amount),
      date: String(date),
      vendorId: vendorId ? String(vendorId) : undefined,
    });

    res.status(201).json({
      message: 'Coupon received recorded successfully',
      coupon,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to record coupon' });
  }
});

// 4. Mark coupon as collected from company and deposit to vendor
router.post('/coupons/:id/collect', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { vendorId } = req.body || {};
    const coupon = await dndCouponsService.markCouponCollected(id, vendorId, req.user);
    res.json({
      message: `Coupon marked as collected and ₹${Number(coupon.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} deposited to vendor ${coupon.vendorName || ''}`,
      coupon,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to mark coupon as collected' });
  }
});

// 5. Mark all pending coupons for a product as collected and deposit to vendor
router.post('/coupons/collect-product', async (req: AuthRequest, res: Response) => {
  try {
    const { itemId, vendorId } = req.body;
    if (!itemId) {
      return res.status(400).json({ error: 'Product ID is required' });
    }
    const result = await dndCouponsService.markProductCouponsCollected(itemId, vendorId, req.user);
    res.json({
      message: `Successfully marked ${result.count} coupons as collected and deposited ₹${(result.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} to vendor ${result.assignedVendor?.name || ''}`,
      ...result,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to mark product coupons collected' });
  }
});

export default router;

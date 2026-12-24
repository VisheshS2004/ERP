import { Router } from 'express';
import { authenticateToken, requireAdmin, AuthRequest } from '../middlewares/auth';
import {
  listVendors,
  createVendor,
  deleteVendor,
  recordVendorPayment,
  recordVendorAdjustment,
  getVendorLedger,
  createItemWithPurchasePrice,
  updateItemPurchasePriceAndVendor,
  getVendorTransactions,
  recordVendorTransaction,
  updateVendorTransaction,
  settleVendorTransactions,
} from '../services/vendorService';

const router = Router();

// Authenticate all routes
router.use(authenticateToken);

// List all vendors (accessible to employees and admins for stock inwarding)
router.get('/', async (req, res) => {
  try {
    const vendors = await listVendors();
    res.json(vendors);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin-only management & financial actions
router.use(requireAdmin);

// Create new vendor
router.post('/', async (req, res) => {
  try {
    const { name, phone, place } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Vendor name is required' });
    }

    const vendor = await createVendor({ name, phone, place });
    res.status(201).json(vendor);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete vendor (Admin Only)
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await deleteVendor(id);
    if (!result.success) {
      return res.status(404).json({ error: 'Vendor not found' });
    }
    res.json({ message: 'Vendor and associated records deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Record payout to vendor
router.post('/payment', async (req, res) => {
  try {
    const { vendorId, amount, notes, date } = req.body;

    if (!vendorId || amount === undefined || amount === null) {
      return res.status(400).json({ error: 'Vendor ID and amount are required' });
    }

    const entry = await recordVendorPayment(
      {
        vendorId,
        amount: Number(amount),
        notes,
        date,
      },
      (req as any).user
    );

    res.status(201).json(entry);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Record manual balance adjustment (+ / -) with description
router.post('/adjustment', async (req, res) => {
  try {
    const { vendorId, amount, type, description, date } = req.body;

    if (!vendorId || !amount || !type || !description) {
      return res.status(400).json({
        error: 'Vendor ID, amount, type (ADD/SUBTRACT), and description are required',
      });
    }

    if (type !== 'ADD' && type !== 'SUBTRACT') {
      return res.status(400).json({ error: "Adjustment type must be 'ADD' or 'SUBTRACT'" });
    }

    const entry = await recordVendorAdjustment({
      vendorId,
      amount: Number(amount),
      type,
      description: description.trim(),
      date,
    });

    res.status(201).json(entry);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Vendor ledger statement with date-range filtering
router.get('/:id/ledger', async (req, res) => {
  try {
    const { id } = req.params;
    const { startDate, endDate } = req.query;

    const ledger = await getVendorLedger({
      vendorId: id,
      startDate: startDate as string,
      endDate: endDate as string,
    });

    res.json(ledger);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create new item under vendor with purchase price
router.post('/items', async (req, res) => {
  try {
    const item = await createItemWithPurchasePrice(req.body);
    res.status(201).json(item);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update item purchase price & vendor association
router.patch('/items/:id/price', async (req, res) => {
  try {
    const { id } = req.params;
    const { purchasePrice, vendorId } = req.body;

    if (purchasePrice === undefined || purchasePrice === null || isNaN(Number(purchasePrice))) {
      return res.status(400).json({ error: 'A valid purchase price number is required' });
    }

    const updated = await updateItemPurchasePriceAndVendor(id, Number(purchasePrice), vendorId);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get vendor transactions (unsettled by default, or all if includeSettled=true)
router.get('/:id/transactions', async (req, res) => {
  try {
    const { id } = req.params;
    const includeSettled = req.query.includeSettled === 'true';
    const result = await getVendorTransactions({ vendorId: id, includeSettled });
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Record vendor transaction (Withdraw/Debit or Deposit/Credit)
router.post('/transaction', async (req, res) => {
  try {
    const { vendorId, type, amount, date, description, underReview } = req.body;
    if (!vendorId || amount === undefined || amount === null || !type) {
      return res.status(400).json({ error: 'Vendor ID, amount, and type are required' });
    }

    const transaction = await recordVendorTransaction(
      {
        vendorId,
        type,
        amount: Number(amount),
        date,
        description,
        underReview: !!underReview,
      },
      (req as any).user
    );

    res.status(201).json(transaction);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Update vendor transaction (amount, type, date, description, underReview)
router.put('/transactions/:id', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { amount, type, date, description, underReview } = req.body;

    const updated = await updateVendorTransaction(
      id,
      {
        amount: amount !== undefined ? Number(amount) : undefined,
        type,
        date,
        description,
        underReview: underReview !== undefined ? !!underReview : undefined,
      },
      req.user
    );

    res.json(updated);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Settle selected vendor transactions with rounding
router.post('/settle', async (req: AuthRequest, res) => {
  try {
    const { vendorId, transactionIds, roundingAmount, settlementDate } = req.body;
    if (!vendorId || !transactionIds || !Array.isArray(transactionIds) || transactionIds.length === 0) {
      return res.status(400).json({ error: 'vendorId and transactionIds array are required' });
    }

    const result = await settleVendorTransactions(
      {
        vendorId,
        transactionIds,
        roundingAmount,
        settlementDate,
      },
      req.user
    );

    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;

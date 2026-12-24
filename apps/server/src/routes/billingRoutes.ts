import { Router } from 'express';
import { authenticateToken, AuthRequest, requireAdmin } from '../middlewares/auth';
import { db } from '../db/repository';
import {
  createCustomer,
  listCustomers,
  recordCustomerPayment,
  getCustomerLedger,
  recordCustomerTransaction,
  updateCustomerTransaction,
  getCustomerTransactions,
  settleCustomerTransactions,
  generateInvoice,
  updateInvoice,
  listInvoices,
  getInvoiceDetails,
} from '../services/billingService';

const router = Router();

router.use(authenticateToken);

// Admin Business Dashboard with Date Filtering
router.get('/business-dashboard', requireAdmin, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const metrics = await db.getBusinessDashboardMetrics({
      startDate: startDate as string,
      endDate: endDate as string,
    });
    res.json(metrics);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Employee Daily Activity & Audit Report (Accessible to Admin & Read-Only Admin)
router.get('/employee-activity', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate, userId } = req.query;
    const report = await db.getEmployeeActivityReport({
      startDate: startDate as string,
      endDate: endDate as string,
      userId: userId as string,
    });
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// List customers
router.get('/customers', async (req, res) => {
  try {
    const customers = await listCustomers();
    res.json(customers);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create customer (name, place)
router.post('/customers', async (req, res) => {
  try {
    const { name, place } = req.body;
    if (!name || !place) {
      return res.status(400).json({ error: 'Customer name and place are required' });
    }

    const customer = await createCustomer({ name, place });
    res.status(201).json(customer);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Record customer payment
router.post('/customers/payment', async (req: AuthRequest, res) => {
  try {
    const { customerId, amount, date, description } = req.body;
    if (!customerId || !amount) {
      return res.status(400).json({ error: 'Customer ID and amount are required' });
    }

    const ledger = await recordCustomerPayment(
      {
        customerId,
        amount: Number(amount),
        date,
        description,
      },
      req.user
    );

    res.status(201).json(ledger);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Customer ledger statement with date-range filtering
router.get('/customers/:id/ledger', async (req, res) => {
  try {
    const { id } = req.params;
    const { startDate, endDate } = req.query;

    const ledger = await getCustomerLedger({
      customerId: id,
      startDate: startDate as string,
      endDate: endDate as string,
    });

    res.json(ledger);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get customer transactions (unsettled by default, or all if includeSettled=true)
router.get('/customers/:id/transactions', async (req, res) => {
  try {
    const { id } = req.params;
    const includeSettled = req.query.includeSettled === 'true';
    const result = await getCustomerTransactions({ customerId: id, includeSettled });
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Record customer transaction (Withdraw or Deposit)
router.post('/customers/transaction', async (req: AuthRequest, res) => {
  try {
    const { customerId, type, amount, date, description, underReview, creditScore } = req.body;
    if (!customerId || amount === undefined || amount === null || !type) {
      return res.status(400).json({ error: 'Customer ID, amount, and type are required' });
    }

    const transaction = await recordCustomerTransaction(
      {
        customerId,
        type,
        amount: Number(amount),
        date,
        description,
        underReview: !!underReview,
        creditScore: creditScore !== undefined ? Number(creditScore) : undefined,
      },
      req.user
    );

    res.status(201).json(transaction);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Update customer transaction (amount, type, date, description, underReview)
router.put('/customers/transactions/:id', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { amount, type, date, description, underReview } = req.body;

    const updated = await updateCustomerTransaction(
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

// Settle selected customer transactions with rounding
router.post('/customers/settle', async (req: AuthRequest, res) => {
  try {
    const { customerId, transactionIds, roundingAmount, settlementDate } = req.body;
    if (!customerId || !transactionIds || !Array.isArray(transactionIds) || transactionIds.length === 0) {
      return res.status(400).json({ error: 'customerId and transactionIds array are required' });
    }

    const result = await settleCustomerTransactions(
      {
        customerId,
        transactionIds,
        roundingAmount: Number(roundingAmount || 0),
        settlementDate,
      },
      req.user
    );

    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Generate Invoice (Dynamic saleRate per item, CASH vs ON_ACCOUNT)
router.post('/invoices', async (req: AuthRequest, res) => {
  try {
    const { customerId, paymentType, date, notes, items } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'At least one item is required in the invoice' });
    }

    const invoice = await generateInvoice(
      {
        customerId,
        paymentType: paymentType || 'ON_ACCOUNT',
        date,
        notes,
        items,
      },
      req.user!
    );

    res.status(201).json(invoice);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// List invoices with date filtering
router.get('/invoices', async (req, res) => {
  try {
    const { startDate, endDate, customerId, paymentType, search } = req.query;

    const invoices = await listInvoices({
      startDate: startDate as string,
      endDate: endDate as string,
      customerId: customerId as string,
      paymentType: paymentType as string,
      search: search as string,
    });

    res.json(invoices);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get single invoice for viewing and printing
router.get('/invoices/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const invoice = await getInvoiceDetails(id);

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    res.json(invoice);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Edit existing invoice
router.put('/invoices/:id', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { customerId, paymentType, date, notes, items } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'At least one item is required in the invoice' });
    }

    const updated = await updateInvoice(
      id,
      {
        customerId,
        paymentType: paymentType || 'ON_ACCOUNT',
        date,
        notes,
        items,
      },
      req.user!
    );

    res.json(updated);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;

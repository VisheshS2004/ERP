import { Router } from 'express';
import { authenticateToken, requireAdmin, AuthRequest } from '../middlewares/auth';
import { db } from '../db/repository';

const router = Router();

// Reports are secured for Administrators and Read-Only Administrators
router.use(authenticateToken);
router.use(requireAdmin);

/**
 * GET /api/reports/summary
 * Global KPI totals across Sales, Purchases, Customer Dues, Vendor Dues, Transporter Dues, and Audits
 */
router.get('/summary', async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate } = req.query;
    const summary = await db.getReportsSummary({
      startDate: startDate as string,
      endDate: endDate as string,
    });
    res.json(summary);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch reports summary' });
  }
});

/**
 * GET /api/reports/sales-daily
 * Aggregated daily sales and billing breakdown
 */
router.get('/sales-daily', async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate } = req.query;
    const report = await db.getDailySalesReport({
      startDate: startDate as string,
      endDate: endDate as string,
    });
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch daily sales report' });
  }
});

/**
 * GET /api/reports/sales-daily/invoices
 * Invoices list for a specific selected date
 */
router.get('/sales-daily/invoices', async (req: AuthRequest, res) => {
  try {
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({ error: 'Date is required (YYYY-MM-DD)' });
    }
    const invoices = await db.getDailySalesInvoices(date as string);
    res.json(invoices);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch daily invoices' });
  }
});

/**
 * GET /api/reports/purchases/item-wise
 * Item-wise purchase quantity and total money spent breakdown
 */
router.get('/purchases/item-wise', async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate, search } = req.query;
    const report = await db.getItemWisePurchaseReport({
      startDate: startDate as string,
      endDate: endDate as string,
      search: search as string,
    });
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch item-wise purchase report' });
  }
});

/**
 * GET /api/reports/purchases/item/:itemId
 * Inward consignment drill-down for a specific item
 */
router.get('/purchases/item/:itemId', async (req: AuthRequest, res) => {
  try {
    const { itemId } = req.params;
    const { startDate, endDate } = req.query;
    const details = await db.getItemPurchaseDetails(itemId, {
      startDate: startDate as string,
      endDate: endDate as string,
    });
    res.json(details);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch item purchase details' });
  }
});

/**
 * GET /api/reports/customer-dues
 * Customer pending balance report
 */
router.get('/customer-dues', async (req: AuthRequest, res) => {
  try {
    const { place, search, onlyWithDue } = req.query;
    const dues = await db.getCustomerDuesReport({
      place: place as string,
      search: search as string,
      onlyWithDue: onlyWithDue !== 'false',
    });
    res.json(dues);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch customer dues report' });
  }
});

/**
 * GET /api/reports/vendors
 * Vendor purchases, payments made, and current payable balance report
 */
router.get('/vendors', async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate, search } = req.query;
    const vendors = await db.getVendorReport({
      startDate: startDate as string,
      endDate: endDate as string,
      search: search as string,
    });
    res.json(vendors);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch vendor report' });
  }
});

/**
 * GET /api/reports/transporters
 * Transporter freight accruals, payouts, and net balances report
 */
router.get('/transporters', async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate, search } = req.query;
    const transporters = await db.getTransporterReport({
      startDate: startDate as string,
      endDate: endDate as string,
      search: search as string,
    });
    res.json(transporters);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch transporter report' });
  }
});

/**
 * GET /api/reports/audit-trail
 * Chronological business activity and audit logs
 */
router.get('/audit-trail', async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate, userId, actionType, limit, offset } = req.query;
    const auditData = await db.getAuditTrailReport({
      startDate: startDate as string,
      endDate: endDate as string,
      userId: userId as string,
      actionType: actionType as string,
      limit: limit ? parseInt(limit as string, 10) : undefined,
      offset: offset ? parseInt(offset as string, 10) : undefined,
    });
    res.json(auditData);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch audit trail report' });
  }
});

export default router;

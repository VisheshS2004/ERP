import { Router } from 'express';
import { authenticateToken, requireAdmin } from '../middlewares/auth';
import {
  createTransporter,
  listTransporters,
  recordTransporterPayment,
  getTransporterLedger,
} from '../services/transporterService';

const router = Router();

// Authenticate all routes
router.use(authenticateToken);

// List all transporters (accessible to employees and admins for stock inwarding)
router.get('/', async (req, res) => {
  try {
    const transporters = await listTransporters();
    res.json(transporters);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin-only management actions
router.use(requireAdmin);

// Create new transporter (name only, no phone/vehicle)
router.post('/', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Transporter name is required' });
    }

    const transporter = await createTransporter(name);
    res.status(201).json(transporter);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Record payout to transporter (e.g. 5,000, 10,000)
router.post('/payment', async (req, res) => {
  try {
    const { transporterId, amount, notes, date } = req.body;

    if (!transporterId || !amount) {
      return res.status(400).json({ error: 'Transporter ID and amount are required' });
    }

    const entry = await recordTransporterPayment({
      transporterId,
      amount: Number(amount),
      notes,
      date,
    });

    res.status(201).json(entry);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Transporter ledger statement with date-range filtering
router.get('/:id/ledger', async (req, res) => {
  try {
    const { id } = req.params;
    const { startDate, endDate } = req.query;

    const ledger = await getTransporterLedger({
      transporterId: id,
      startDate: startDate as string,
      endDate: endDate as string,
    });

    res.json(ledger);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;

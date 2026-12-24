import { Router } from 'express';
import { authenticateToken, requireAdmin } from '../middlewares/auth';
import { getSyncStatus, processSyncOutbox } from '../services/syncEngine';

const router = Router();

router.use(authenticateToken);
router.use(requireAdmin);

router.get('/status', async (req, res) => {
  try {
    const status = await getSyncStatus();
    res.json(status);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/trigger', async (req, res) => {
  try {
    await processSyncOutbox();
    const status = await getSyncStatus();
    res.json({ message: 'Sync cycle triggered', status });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;

import express from 'express';
import cors from 'cors';
import { config } from './config';
import authRoutes from './routes/authRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import transporterRoutes from './routes/transporterRoutes';
import billingRoutes from './routes/billingRoutes';
import salaryRoutes from './routes/salaryRoutes';
import vendorRoutes from './routes/vendorRoutes';
import dndCouponsRoutes from './routes/dndCouponsRoutes';
import syncRoutes from './routes/syncRoutes';
import reportRoutes from './routes/reportRoutes';
import { startSyncDaemon } from './services/syncEngine';
import { initLocalDatabase, localPg } from './db/initDb';

const app = express();

// Security Response Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Secure CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, or same-origin)
      if (!origin) return callback(null, true);
      if (
        config.allowedOrigins.includes(origin) ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:')
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked: Origin ${origin} not allowed`), false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '10mb' }));

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'ERP Express Backend (Restored & Healthy)',
  });
});

// Modular Routes
app.use('/api/auth', authRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/transporters', transporterRoutes);
app.use('/api/vendors', vendorRoutes);
app.use('/api/dnd-coupons', dndCouponsRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/salaries', salaryRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/reports', reportRoutes);

// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('[ERP Server Error]', err);
  const isProd = config.nodeEnv === 'production';
  const errorMessage = isProd && !err.isCustomError ? 'Internal server error' : (err.message || 'Internal server error');
  res.status(err.status || 500).json({ error: errorMessage });
});

async function bootstrap() {
  try {
    await initLocalDatabase();
    const server = app.listen(config.port, () => {
      console.log(`[ERP Server] Running on http://localhost:${config.port}`);
      startSyncDaemon();
    });

    const shutdown = async () => {
      console.log('\n[ERP Server] Gracefully shutting down database & server...');
      server.close();
      try {
        await localPg.close();
      } catch (e) {
        // silent
      }
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Failed to start ERP server:', err);
    process.exit(1);
  }
}

bootstrap();

export default app;

/**
 * Main Server Entry Point
 * Initializes Express app and middleware
 */

import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import cookieParser from 'cookie-parser';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import type { Server } from 'http';
import recordingRoutes from './routes/recordingRoutes';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import pricingRoutes from './routes/pricingRoutes';
import folderRoutes from './routes/folderRoutes';
import shareRoutes from './routes/shareRoutes';
import feedbackRoutes from './routes/feedbackRoutes';
import { isDatabaseHealthy } from './db/database';
import { syncUploadsWithMetadata } from './utils/syncUploads';
import { startPeriodicCleanup } from './utils/sessionStore';
import { apiLimiter } from './middlewares/rateLimiter';
import { config } from './config/env';
import { logger, pinoLogger } from './utils/logger';

const app = express();
const UPLOADS_DIR = path.isAbsolute(config.UPLOADS_DIR)
  ? config.UPLOADS_DIR
  : path.resolve(__dirname, '../', config.UPLOADS_DIR);

if (config.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Request logging & correlation IDs
app.use(
  pinoHttp({
    logger: pinoLogger,
    autoLogging: config.NODE_ENV !== 'test',
    genReqId: (req, res) => {
      const existingId = req.headers['x-request-id'];
      const id =
        typeof existingId === 'string' && existingId.trim().length > 0
          ? existingId.trim()
          : crypto.randomUUID();
      res.setHeader('X-Request-Id', id);
      return id;
    },
  })
);

// CORS Configuration
const corsOriginOption =
  config.CORS_ORIGINS.length === 1
    ? config.CORS_ORIGIN
    : (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
        if (!origin || config.CORS_ORIGINS.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS'));
        }
      };

app.use(
  cors({
    origin: corsOriginOption,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

// Security Headers (Helmet + explicit XSS/Permissions policy preserving existing test contracts)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        mediaSrc: ["'self'", 'blob:'],
        connectSrc: ["'self'", ...config.CORS_ORIGINS],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    xXssProtection: false,
  })
);

app.use((_req, res, next) => {
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
  next();
});

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Sync uploads folder with metadata on startup
logger.info('Syncing uploads with metadata...');
syncUploadsWithMetadata();

// Schedule periodic cleanup of expired session revocations outside test runner
if (config.NODE_ENV !== 'test') {
  const cleanupTimer = startPeriodicCleanup();
  if (typeof (cleanupTimer as NodeJS.Timeout).unref === 'function') {
    (cleanupTimer as NodeJS.Timeout).unref();
  }
}

// Liveness & readiness probes
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    version: '2.0.0',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.get('/ready', (_req, res) => {
  const dbOk = isDatabaseHealthy();
  let uploadsOk: boolean;
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.accessSync(UPLOADS_DIR, fs.constants.R_OK | fs.constants.W_OK);
    uploadsOk = true;
  } catch {
    uploadsOk = false;
  }

  const ready = dbOk && uploadsOk;
  return res.status(ready ? 200 : 503).json({
    status: ready ? 'ready' : 'degraded',
    version: '2.0.0',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    checks: {
      database: dbOk ? 'ok' : 'error',
      uploads: uploadsOk ? 'ok' : 'error',
    },
  });
});

// Global API rate limiter
app.use('/api', apiLimiter);

// API Routes
app.use('/auth', authRoutes);
app.use('/api/recordings', recordingRoutes);
app.use('/api/user', userRoutes);
app.use('/api/pricing', pricingRoutes);
app.use('/api/folders', folderRoutes);
app.use('/api/share', shareRoutes);
app.use('/api/feedback', feedbackRoutes);

// Root endpoint
app.get('/', (_req, res) => {
  res.json({
    message: 'VNotes Backend API',
    version: '1.0.0',
    status: 'running',
  });
});

// 404 handler
app.use((req, res) => {
  logger.warn('404 Not Found', { path: req.path, method: req.method });
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    path: req.path,
  });
});

interface HttpError extends Error {
  statusCode?: number;
  code?: string;
}

// Error handler middleware
app.use(
  (err: HttpError, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const statusCode =
      err.statusCode || (err.message === 'Only audio and video files are allowed' ? 400 : 500);
    logger.error('Unhandled error', { message: err.message, statusCode, code: err.code });
    res.status(statusCode).json({
      success: false,
      message: statusCode >= 500 ? 'Internal server error' : err.message,
      code: err.code,
    });
  }
);

// Export app
export { app };
export default app;

// Start server
const PORT = config.PORT;
let serverInstance: Server | null = null;

if (process.env.NODE_ENV !== 'test') {
  serverInstance = app.listen(PORT, () => {
    logger.info(`Server running on port ${PORT}`, { environment: config.NODE_ENV });
  });
}

export { serverInstance };

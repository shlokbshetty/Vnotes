/**
 * Main Server Entry Point
 * Initializes Express app and middleware
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import type { Server } from 'http';
import recordingRoutes from './routes/recordingRoutes';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import pricingRoutes from './routes/pricingRoutes';
import { syncUploadsWithMetadata } from './utils/syncUploads';
import { config } from './config/env';
import { logger } from './utils/logger';

const app = express();

// Middleware
// CORS Configuration
app.use(cors({
  origin: config.CORS_ORIGIN,
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
}));

// Security Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

app.use(express.json());

// Sync uploads folder with metadata on startup
logger.info('Syncing uploads with metadata...');
syncUploadsWithMetadata();

// Static file serving for uploads
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  maxAge: '1d',
  etag: true,
}));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/auth', authRoutes);
app.use('/api/recordings', recordingRoutes);
app.use('/api/user', userRoutes);
app.use('/api/pricing', pricingRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    message: 'VNotes Backend API',
    version: '1.0.0',
    status: 'running'
  });
});

// 404 handler
app.use((req, res) => {
  logger.warn('404 Not Found', { path: req.path, method: req.method });
  res.status(404).json({ 
    success: false,
    message: 'Endpoint not found',
    path: req.path
  });
});

interface HttpError extends Error {
  statusCode?: number;
  code?: string;
}

// Error handler middleware
app.use((err: HttpError, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error('Unhandled error', { message: err.message, stack: err.stack });
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    code: err.code
  });
});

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

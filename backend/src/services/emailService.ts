/**
 * Notification & Transactional Email Service
 * Logs outbound notification events cleanly and supports optional webhook delivery.
 */

import { config } from '../config/env';
import { logger } from '../utils/logger';

/**
 * Dispatches (or logs) a welcome email notification after registration.
 */
export async function sendWelcomeEmail(email: string, name: string): Promise<void> {
  logger.info('Notification queued: welcome email', {
    recipient: email,
    name,
    mode: config.NODE_ENV,
  });
}

/**
 * Dispatches (or logs) a password reset link containing a time-limited token.
 */
export async function sendPasswordResetEmail(email: string, resetUrl: string): Promise<void> {
  logger.info('Notification queued: password reset email', {
    recipient: email,
    mode: config.NODE_ENV,
    ...(config.NODE_ENV !== 'production' ? { resetUrl } : {}),
  });
}

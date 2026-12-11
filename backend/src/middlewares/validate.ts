/**
 * Zod Request Validation Middleware
 * Validates params, query, and body against provided schemas.
 */

import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { logger } from '../utils/logger';

export interface ValidationSchemas {
  params?: z.ZodType;
  query?: z.ZodType;
  body?: z.ZodType;
}

/**
 * Middleware factory that validates req.params, req.query, and req.body with Zod.
 */
export function validate(schemas: ValidationSchemas) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const issues: Array<{ location: string; path: string; message: string }> = [];

    const targets: Array<{
      key: keyof ValidationSchemas;
      value: unknown;
      schema?: z.ZodType;
    }> = [
      { key: 'params', value: req.params, schema: schemas.params },
      { key: 'query', value: req.query, schema: schemas.query },
      { key: 'body', value: req.body, schema: schemas.body },
    ];

    for (const target of targets) {
      if (!target.schema) continue;
      const result = target.schema.safeParse(target.value ?? {});
      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({
            location: target.key,
            path: issue.path.join('.') || target.key,
            message: issue.message,
          });
        }
      }
    }

    if (issues.length > 0) {
      logger.warn('Request validation failed', {
        path: req.path,
        method: req.method,
        issues,
      });
      res.status(400).json({
        success: false,
        message: issues[0].message || 'Invalid request input',
        code: 'VALIDATION_ERROR',
        errors: issues,
      });
      return;
    }

    next();
  };
}

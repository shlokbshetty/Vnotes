import { describe, expect, it } from 'vitest';
import {
  AppError,
  categorizeDatabaseError,
  categorizeOAuthError,
  createErrorResponse,
  createSuccessResponse,
} from '../src/utils/errorHandler';

describe('errorHandler Unit Tests', () => {
  it('formats error responses with timestamp and optional code/details', () => {
    const basic = createErrorResponse('Something failed');
    expect(basic.success).toBe(false);
    expect(basic.message).toBe('Something failed');
    expect(basic.code).toBeUndefined();
    expect(basic.details).toBeUndefined();
    expect(new Date(basic.timestamp!).toString()).not.toBe('Invalid Date');

    const detailed = createErrorResponse('Bad input', 'BAD_INPUT', { field: 'code' });
    expect(detailed.code).toBe('BAD_INPUT');
    expect(detailed.details).toEqual({ field: 'code' });
  });

  it('formats success responses', () => {
    expect(createSuccessResponse({ count: 3 })).toEqual({
      success: true,
      data: { count: 3 },
    });
  });

  it('constructs AppError preserving status code and code', () => {
    const err = new AppError('Unauthorized', 401, 'NO_AUTH', 'Missing token');
    expect(err.name).toBe('AppError');
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe('NO_AUTH');
    expect(err.internalMessage).toBe('Missing token');
  });

  it('categorizes OAuth error conditions without exposing secrets', () => {
    expect(categorizeOAuthError(new Error('invalid_grant')).code).toBe('INVALID_AUTH_CODE');
    expect(categorizeOAuthError(new Error('invalid_grant')).statusCode).toBe(400);

    expect(categorizeOAuthError(new Error('invalid_client')).statusCode).toBe(500);
    expect(categorizeOAuthError(new Error('redirect_uri_mismatch')).code).toBe('CONFIG_ERROR');
    expect(categorizeOAuthError(new Error('network_error')).code).toBe('NETWORK_ERROR');

    expect(categorizeOAuthError(new Error('invalid_signature')).statusCode).toBe(401);
    expect(categorizeOAuthError(new Error('Token expired')).code).toBe('EXPIRED_ID_TOKEN');
    expect(categorizeOAuthError(new Error('invalid_audience')).statusCode).toBe(401);
    expect(categorizeOAuthError(new Error('invalid_issuer')).statusCode).toBe(401);
    expect(categorizeOAuthError(new Error('missing required fields')).statusCode).toBe(400);
    expect(categorizeOAuthError('unexpected crash').code).toBe('OAUTH_ERROR');
  });

  it('categorizes database error conditions generically', () => {
    expect(categorizeDatabaseError(new Error('ECONNREFUSED postgres')).code).toBe(
      'DB_CONNECTION_ERROR'
    );
    expect(categorizeDatabaseError(new Error('SQL syntax error in query')).code).toBe(
      'DB_QUERY_ERROR'
    );
    expect(categorizeDatabaseError(new Error('record not found')).statusCode).toBe(404);
    expect(categorizeDatabaseError('other error').code).toBe('SERVICE_ERROR');
  });
});

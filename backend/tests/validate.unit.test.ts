import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { validate } from '../src/middlewares/validate';

describe('validate Middleware', () => {
  const app = express();
  app.use(express.json());

  app.post(
    '/items/:id',
    validate({
      params: z.object({ id: z.string().min(2, 'Id too short') }),
      query: z.object({ tag: z.string().max(10, 'Tag too long').optional() }),
      body: z.object({ title: z.string().min(1, 'Title required') }),
    }),
    (req, res) => {
      res.status(200).json({ success: true, id: req.params.id, body: req.body });
    }
  );

  it('passes valid params, query, and body to route handler', async () => {
    const res = await request(app).post('/items/abc?tag=work').send({ title: 'Sprint' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.id).toBe('abc');
  });

  it('collects and returns structured 400 VALIDATION_ERROR on invalid inputs', async () => {
    const res = await request(app).post('/items/a?tag=waytoolongtag').send({ title: '' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
  });
});

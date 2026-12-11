/**
 * Folder Routes
 * Manages user-created folders for organizing recordings.
 */

import crypto from 'crypto';
import express, { Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/database';
import { authMiddleware } from '../middlewares/authMiddleware';
import { validate } from '../middlewares/validate';
import { createErrorResponse, createSuccessResponse } from '../utils/errorHandler';

const router = express.Router();

const FOLDER_COLORS = ['blue', 'green', 'red', 'amber', 'violet'] as const;

const folderIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(128),
});

const createFolderSchema = z.object({
  name: z.string().trim().min(1, 'Folder name is required').max(60, 'Folder name too long'),
  color: z.enum(FOLDER_COLORS).default('blue'),
});

const updateFolderSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  color: z.enum(FOLDER_COLORS).optional(),
});

router.get('/', authMiddleware, (req: Request, res: Response) => {
  const userId = req.userId!;
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT f.id, f.user_id, f.name, f.color, f.created_at,
              COUNT(r.id) AS recording_count
       FROM folders f
       LEFT JOIN recordings r ON r.folder_id = f.id AND r.user_id = f.user_id
       WHERE f.user_id = ?
       GROUP BY f.id
       ORDER BY f.created_at ASC`
    )
    .all(userId) as Array<{
    id: string;
    name: string;
    color: string;
    created_at: string;
    recording_count: number;
  }>;

  return res.json(
    createSuccessResponse(
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        color: row.color,
        createdAt: row.created_at,
        recordingCount: Number(row.recording_count) || 0,
      }))
    )
  );
});

router.post(
  '/',
  authMiddleware,
  validate({ body: createFolderSchema }),
  (req: Request, res: Response) => {
    const userId = req.userId!;
    const { name, color } = req.body as z.infer<typeof createFolderSchema>;
    const id = `fld_${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();

    const db = getDb();
    db.prepare(
      'INSERT INTO folders (id, user_id, name, color, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, userId, name, color, createdAt);

    return res.status(201).json(
      createSuccessResponse({
        id,
        name,
        color,
        createdAt,
        recordingCount: 0,
      })
    );
  }
);

router.patch(
  '/:id',
  authMiddleware,
  validate({ params: folderIdParamsSchema, body: updateFolderSchema }),
  (req: Request, res: Response) => {
    const userId = req.userId!;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const patch = req.body as z.infer<typeof updateFolderSchema>;

    const db = getDb();
    const existing = db
      .prepare('SELECT id, name, color, created_at FROM folders WHERE id = ? AND user_id = ?')
      .get(id, userId) as
      { id: string; name: string; color: string; created_at: string } | undefined;

    if (!existing) {
      return res.status(404).json(createErrorResponse('Folder not found', 'NOT_FOUND'));
    }

    const nextName = patch.name ?? existing.name;
    const nextColor = patch.color ?? existing.color;
    db.prepare('UPDATE folders SET name = ?, color = ? WHERE id = ? AND user_id = ?').run(
      nextName,
      nextColor,
      id,
      userId
    );

    return res.json(
      createSuccessResponse({
        id: existing.id,
        name: nextName,
        color: nextColor,
        createdAt: existing.created_at,
      })
    );
  }
);

router.delete(
  '/:id',
  authMiddleware,
  validate({ params: folderIdParamsSchema }),
  (req: Request, res: Response) => {
    const userId = req.userId!;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const db = getDb();

    db.prepare('UPDATE recordings SET folder_id = NULL WHERE folder_id = ? AND user_id = ?').run(
      id,
      userId
    );
    const result = db.prepare('DELETE FROM folders WHERE id = ? AND user_id = ?').run(id, userId);

    if (Number(result.changes) === 0) {
      return res.status(404).json(createErrorResponse('Folder not found', 'NOT_FOUND'));
    }

    return res.json(createSuccessResponse({ message: 'Folder deleted successfully' }));
  }
);

export default router;

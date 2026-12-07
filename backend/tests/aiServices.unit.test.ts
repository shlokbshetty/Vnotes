import { afterEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { summaryService } from '../src/services/summaryService';
import { transcriptionService } from '../src/services/transcriptionService';

describe('AI Services Unit Tests', () => {
  const tempFiles: string[] = [];

  afterEach(() => {
    while (tempFiles.length > 0) {
      const target = tempFiles.pop();
      if (target && fs.existsSync(target)) {
        fs.rmSync(target, { force: true });
      }
    }
  });

  describe('summaryService', () => {
    it('returns empty fields for empty or whitespace-only transcriptions', async () => {
      expect(await summaryService.generateSummary('')).toEqual({
        summary: '',
        keyPoints: [],
        actionItems: [],
      });
      expect(await summaryService.generateSummary('   \n\t  ')).toEqual({
        summary: '',
        keyPoints: [],
        actionItems: [],
      });
    });

    it('extracts concise summary, key points, and action items using fallback analyzer', async () => {
      const transcript = [
        'We opened the Q4 architecture review.',
        'An important finding was identified around metadata caching.',
        'The team discovered a latency spike in file reads.',
        'We recommend adding an in-memory map index.',
        'We must ship unit tests before Friday.',
        'Sarah will follow up on CI automation.',
        'Mark should verify rate limits next step.',
        'Backend engineers need to document the endpoints.',
      ].join(' ');

      const result = await summaryService.generateSummary(transcript);

      expect(result.summary.length).toBeGreaterThan(0);
      expect(result.keyPoints.length).toBeGreaterThan(0);
      expect(result.keyPoints.length).toBeLessThanOrEqual(3);
      expect(result.actionItems.length).toBeGreaterThan(0);
      expect(result.actionItems.length).toBeLessThanOrEqual(3);
    });
  });

  describe('transcriptionService', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('returns placeholder fallback transcription with file basename when API key is missing or request fails', async () => {
      const tempPath = path.join(os.tmpdir(), `vnotes-sample-${Date.now()}.wav`);
      fs.writeFileSync(tempPath, Buffer.alloc(2048, 1));
      tempFiles.push(tempPath);

      vi.spyOn(axios, 'post').mockRejectedValueOnce(new Error('API key not configured'));

      const result = await transcriptionService.transcribeAudio(tempPath);

      expect(result.text).toContain(path.basename(tempPath));
      expect(result.text).toContain('Reason:');
      expect(result.confidence).toBe(0);
    });

    it('handles missing audio file gracefully without throwing', async () => {
      const result = await transcriptionService.transcribeAudio(
        path.join(os.tmpdir(), 'nonexistent-audio-file.wav')
      );

      expect(result.confidence).toBe(0);
      expect(result.text).toContain('nonexistent-audio-file.wav');
    });

    it('testAPIConnectivity returns boolean and fails cleanly when API call is rejected', async () => {
      vi.spyOn(axios, 'get').mockRejectedValueOnce(new Error('Unauthorized'));
      const connected = await transcriptionService.testAPIConnectivity();
      expect(connected).toBe(false);
    });
  });
});

import { describe, expect, it, vi } from 'vitest';
import {
  buildCsvExport,
  buildJsonExport,
  buildMarkdownExport,
  buildTextExport,
  downloadExportedRecording,
  ExportableRecording,
} from './exportUtils';

const sampleRec: ExportableRecording = {
  id: 'rec-1',
  title: 'Architecture Review',
  date: '2026-12-11',
  duration: 185,
  tags: ['backend', 'sqlite'],
  notes: 'Finalized SQLite WAL setup.',
  summary: 'Moved persistence to node:sqlite with zero external DB.',
  keyPoints: ['WAL mode active', 'Range streaming added'],
  actionItems: ['Deploy staging build'],
  keyMoments: [{ time: '01:15', label: 'Decision on WAL' }],
  transcript: 'Let us enable WAL mode on SQLite for concurrent reads.',
};

describe('exportUtils', () => {
  it('builds structured Markdown export with and without timestamps', () => {
    const md = buildMarkdownExport(sampleRec, { includeTimestamps: true });
    expect(md).toContain('# Architecture Review');
    expect(md).toContain('## AI Summary');
    expect(md).toContain('**[01:15]** Decision on WAL');
    expect(md).toContain('- [ ] Deploy staging build');

    const mdNoTs = buildMarkdownExport(sampleRec, { includeTimestamps: false });
    expect(mdNoTs).toContain('- Decision on WAL');
    expect(mdNoTs).not.toContain('**[01:15]**');
  });

  it('builds plain text, JSON, and CSV exports accurately', () => {
    const txt = buildTextExport(sampleRec);
    expect(txt).toContain('Architecture Review');
    expect(txt).toContain('[01:15] Decision on WAL');

    const json = JSON.parse(buildJsonExport(sampleRec));
    expect(json.recording.title).toBe('Architecture Review');
    expect(json.recording.keyPoints).toEqual(['WAL mode active', 'Range streaming added']);

    const csv = buildCsvExport(sampleRec);
    expect(csv).toContain('"Title","Date","Duration"');
    expect(csv).toContain('"Architecture Review"');
  });

  it('triggers browser print for PDF export and file download for document formats', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    downloadExportedRecording(sampleRec, 'pdf');
    expect(printSpy).toHaveBeenCalledTimes(1);

    const createObjectURL = vi.fn().mockReturnValue('blob:mock-url');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { writable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { writable: true, value: revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadExportedRecording(sampleRec, 'md');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });
});

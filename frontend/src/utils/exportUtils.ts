import { KeyMoment } from '../types';
import { formatDuration } from './formatters';

export interface ExportableRecording {
  id: string;
  title: string;
  date?: string;
  duration?: number;
  notes?: string;
  transcript?: string;
  summary?: string;
  keyPoints?: string[];
  actionItems?: string[];
  keyMoments?: KeyMoment[];
  tags?: string[];
}

export interface ExportOptions {
  includeTimestamps?: boolean;
  includeSpeakerLabels?: boolean;
}

function sanitizeFilename(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'vnotes-recording';
}

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/"/g, '""');
  return `"${normalized}"`;
}

export function buildMarkdownExport(rec: ExportableRecording, options: ExportOptions = {}): string {
  const lines: string[] = [`# ${rec.title || 'Untitled Recording'}`, ''];

  if (rec.date) lines.push(`- **Date:** ${rec.date}`);
  if (typeof rec.duration === 'number') {
    lines.push(`- **Duration:** ${formatDuration(rec.duration)}`);
  }
  if (rec.tags && rec.tags.length > 0) {
    lines.push(`- **Tags:** ${rec.tags.join(', ')}`);
  }
  lines.push('');

  if (rec.notes?.trim()) {
    lines.push('## Notes', '', rec.notes.trim(), '');
  }

  if (rec.summary?.trim()) {
    lines.push('## AI Summary', '', rec.summary.trim(), '');
  }

  if (rec.keyPoints && rec.keyPoints.length > 0) {
    lines.push('## Key Points', '');
    for (const point of rec.keyPoints) {
      lines.push(`- ${point}`);
    }
    lines.push('');
  }

  if (rec.actionItems && rec.actionItems.length > 0) {
    lines.push('## Action Items', '');
    for (const item of rec.actionItems) {
      lines.push(`- [ ] ${item}`);
    }
    lines.push('');
  }

  if (rec.keyMoments && rec.keyMoments.length > 0) {
    lines.push('## Key Moments', '');
    for (const moment of rec.keyMoments) {
      lines.push(
        options.includeTimestamps === false
          ? `- ${moment.label}`
          : `- **[${moment.time}]** ${moment.label}`
      );
    }
    lines.push('');
  }

  if (rec.transcript?.trim()) {
    lines.push('## Transcript', '', rec.transcript.trim(), '');
  }

  return lines.join('\n').trim() + '\n';
}

export function buildTextExport(rec: ExportableRecording, options: ExportOptions = {}): string {
  const parts: string[] = [
    `${rec.title || 'Untitled Recording'}`,
    '='.repeat((rec.title || 'Untitled Recording').length),
  ];
  if (rec.date) parts.push(`Date: ${rec.date}`);
  if (typeof rec.duration === 'number') parts.push(`Duration: ${formatDuration(rec.duration)}`);
  if (rec.notes?.trim()) {
    parts.push('', 'NOTES', rec.notes.trim());
  }
  if (rec.summary?.trim()) {
    parts.push('', 'SUMMARY', rec.summary.trim());
  }
  if (rec.keyMoments && rec.keyMoments.length > 0) {
    parts.push('', 'KEY MOMENTS');
    for (const moment of rec.keyMoments) {
      parts.push(
        options.includeTimestamps === false
          ? `* ${moment.label}`
          : `[${moment.time}] ${moment.label}`
      );
    }
  }
  if (rec.transcript?.trim()) {
    parts.push('', 'TRANSCRIPT', rec.transcript.trim());
  }
  return parts.join('\n') + '\n';
}

export function buildJsonExport(rec: ExportableRecording, options: ExportOptions = {}): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      options,
      recording: rec,
    },
    null,
    2
  );
}

export function buildCsvExport(rec: ExportableRecording): string {
  const header = ['Title', 'Date', 'Duration', 'Tags', 'Summary', 'Notes', 'Transcript'];
  const row = [
    rec.title || 'Untitled Recording',
    rec.date || '',
    typeof rec.duration === 'number' ? formatDuration(rec.duration) : '00:00',
    (rec.tags || []).join('; '),
    rec.summary || '',
    rec.notes || '',
    rec.transcript || '',
  ];
  return `${header.map(escapeCsvCell).join(',')}\n${row.map(escapeCsvCell).join(',')}\n`;
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadExportedRecording(
  rec: ExportableRecording,
  format: 'md' | 'txt' | 'json' | 'csv' | 'pdf',
  options: ExportOptions = {}
): void {
  if (format === 'pdf') {
    window.print();
    return;
  }

  const baseName = sanitizeFilename(rec.title || rec.id);
  switch (format) {
    case 'md':
      triggerFileDownload(
        buildMarkdownExport(rec, options),
        `${baseName}.md`,
        'text/markdown;charset=utf-8'
      );
      break;
    case 'txt':
      triggerFileDownload(
        buildTextExport(rec, options),
        `${baseName}.txt`,
        'text/plain;charset=utf-8'
      );
      break;
    case 'json':
      triggerFileDownload(
        buildJsonExport(rec, options),
        `${baseName}.json`,
        'application/json;charset=utf-8'
      );
      break;
    case 'csv':
      triggerFileDownload(buildCsvExport(rec), `${baseName}.csv`, 'text/csv;charset=utf-8');
      break;
  }
}

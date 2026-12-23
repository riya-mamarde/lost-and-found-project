import type { LostFoundItem } from './types';

/**
 * Strips spaces, uppercases, and validates a BT ID.
 * Accepts 24BT, 25BT, or 26BT followed by 3 or 4 digits (not all zeros).
 */
export function normalizeBtId(raw: string): string {
  return String(raw || '').replace(/\s+/g, '').toUpperCase();
}

export function isValidBtId(raw: string): boolean {
  const clean = normalizeBtId(raw);
  return /^(24|25|26)BT(?!0{3,4}$)\d{3,4}$/.test(clean);
}

/**
 * Code.gs enforces 4 digits on student IDs; pad a valid 3-digit BT ID (e.g. 24BT076 -> 24BT0076)
 * when sending to the Apps Script backend so 3-digit IDs never get rejected server-side.
 */
export function toBackendBtId(raw: string): string {
  const clean = normalizeBtId(raw);
  const match = clean.match(/^(24|25|26)BT(\d{3})$/);
  if (match) {
    return `${match[1]}BT0${match[2]}`;
  }
  return clean;
}

/**
 * Strips a single leading apostrophe that Code.gs prepends to prevent Sheet formula injection.
 */
export function unescapeSheetCell(value: unknown): string {
  const s = String(value ?? '');
  return s.startsWith("'") ? s.slice(1) : s;
}

/**
 * Safe cell prefix for Google Sheets / CSV export to neutralize formula injection (= + - @ \t \r).
 */
export function sanitizeFormulaCell(value: unknown): string {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function escapeCsvField(value: unknown): string {
  const safe = sanitizeFormulaCell(value);
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildAdminCsv(items: LostFoundItem[]): string {
  const headers = [
    'ID',
    'Type',
    'Status',
    'Title',
    'Category',
    'Location',
    'Date',
    'Holding',
    'Place',
    'Department',
    'Description',
    'Poster Name',
    'Poster Email',
    'Poster Phone',
    'Student ID',
    'Likes',
    'Reports/Flags',
    'Comments Count',
    'Created At',
    'Photo URL',
  ];

  const rows = items.map((item) => [
    item.id,
    item.type,
    item.status,
    item.title,
    item.category,
    item.location,
    item.date,
    item.holding || '',
    item.place || '',
    item.department || '',
    item.description,
    item.name,
    item.email,
    item.phone,
    item.studentId || '',
    String(item.likes),
    String(item.flags ?? 0),
    String(item.comments.length),
    item.createdAt,
    item.photo,
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvField).join(','))
    .join('\r\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Validates URLs before placing into href or src attributes.
 */
export function isSafeHttpUrl(url: string): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/webp;base64,')
  );
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = String(input || '').trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function extractDriveFileId(url: string): string | null {
  const m = String(url || '').match(/[?&]id=([\w-]+)|\/d\/([\w-]+)/);
  return m ? m[1] || m[2] : null;
}

export function timeAgo(isoOrDate: string): string {
  const time = new Date(isoOrDate).getTime();
  if (Number.isNaN(time)) return '';
  const diffSec = Math.floor((Date.now() - time) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  return `${diffMo}mo ago`;
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  return dateStr;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getShareUrl(itemId: string): string {
  const base = window.location.href.split('#')[0];
  return `${base}#item-${encodeURIComponent(itemId)}`;
}

/**
 * Possible matches scoring (exact MASTER_PROMPT spec):
 * - Opposite type (lost <-> found), same category, status open.
 * - Score: same location = +2, each shared title word = +1.
 * - Return top 3 with score > 0.
 */
const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'near',
  'from',
  'lost',
  'found',
  'item',
  'my',
  'a',
  'an',
  'in',
  'on',
  'at',
  'of',
  'to',
  'is',
]);

function tokenizeTitle(title: string): Set<string> {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return new Set(words);
}

export interface ScoredMatch {
  item: LostFoundItem;
  score: number;
  reasons: string[];
}

export function findPossibleMatches(
  target: { id?: string; type: 'lost' | 'found'; category: string; location: string; title: string },
  allItems: LostFoundItem[]
): ScoredMatch[] {
  if (!target.category || !target.type) return [];
  const oppositeType = target.type === 'lost' ? 'found' : 'lost';
  const targetWords = tokenizeTitle(target.title || '');
  const targetLoc = (target.location || '').trim().toLowerCase();

  const scored: ScoredMatch[] = [];

  for (const candidate of allItems) {
    if (candidate.id === target.id) continue;
    if (candidate.status !== 'open') continue;
    if (candidate.type !== oppositeType) continue;
    if (candidate.category.toLowerCase() !== target.category.toLowerCase()) continue;

    let score = 0;
    const reasons: string[] = [];

    if (targetLoc && candidate.location.trim().toLowerCase() === targetLoc) {
      score += 2;
      reasons.push('Same location');
    }

    if (targetWords.size > 0) {
      const candWords = tokenizeTitle(candidate.title);
      const shared: string[] = [];
      targetWords.forEach((word) => {
        if (candWords.has(word)) {
          shared.push(word);
        }
      });
      if (shared.length > 0) {
        score += shared.length;
        reasons.push(shared.length === 1 ? `Matches "${shared[0]}"` : `${shared.length} shared words`);
      }
    }

    if (score > 0) {
      scored.push({ item: candidate, score, reasons });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 3);
}

/**
 * Resizes an image File to a maximum dimension of 800px and encodes as JPEG.
 * Returns raw base64 (without data: prefix) plus preview data URL and sizes.
 */
export async function resizeImageToJpeg(
  file: File,
  maxSize = 800,
  quality = 0.82
): Promise<{
  base64: string;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image is too large (max 15 MB before resizing).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not decode the selected image.'));
    image.src = dataUrl;
  });

  let { width, height } = img;
  if (width > maxSize || height > maxSize) {
    if (width >= height) {
      height = Math.max(1, Math.round((height * maxSize) / width));
      width = maxSize;
    } else {
      width = Math.max(1, Math.round((width * maxSize) / height));
      height = maxSize;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is unavailable in this browser.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let currentQuality = quality;
  let outputUrl = canvas.toDataURL('image/jpeg', currentQuality);
  let base64 = outputUrl.split(',')[1] || '';

  // Ensure it stays comfortably below Code.gs's 2,000,000 base64 char limit
  while (base64.length > 1_800_000 && currentQuality > 0.45) {
    currentQuality -= 0.1;
    outputUrl = canvas.toDataURL('image/jpeg', currentQuality);
    base64 = outputUrl.split(',')[1] || '';
  }

  if (base64.length > 1_950_000) {
    throw new Error('Compressed photo is still too large. Try a smaller image.');
  }

  const compressedBytes = Math.round((base64.length * 3) / 4);
  return {
    base64,
    previewUrl: outputUrl,
    originalBytes: file.size,
    compressedBytes,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

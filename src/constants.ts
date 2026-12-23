import type { CampusLocation, Category, Item } from './types';

export const CATEGORIES: readonly Category[] = [
  'Electronics',
  'ID Card',
  'Keys',
  'Wallet',
  'Books',
  'Clothing',
  'Bag',
  'Other',
];

export const LOCATIONS: readonly CampusLocation[] = [
  'Main Library',
  'Canteen',
  'Academic Block',
  'Auditorium',
  'Parking Area',
  'Main Gate',
  'Hostel',
  'Sports Ground',
  'Other',
];

export const PAGE_SIZE = 10;
export const POLL_INTERVAL_MS = 30_000;
export const SESSION_BT_ID_KEY = 'campus_lf_bt_id';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'near', 'lost', 'found',
  'item', 'my', 'your', 'in', 'on', 'at', 'of', 'to', 'a', 'an', 'is', 'it',
]);

export function normalizeBtIdInput(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

/**
 * Accepts 24BT, 25BT, or 26BT followed by 3 or 4 digits (not all zeros).
 * Ignores spaces and case. Pads 3-digit entries to 4 digits so the backend
 * regex /^(24|25|26)BT(?!0000)\d{4}$/ accepts them seamlessly.
 */
export function parseAndValidateBtId(raw: string): { valid: boolean; normalized: string; error?: string } {
  const cleaned = normalizeBtIdInput(raw);
  if (!cleaned) {
    return { valid: false, normalized: '', error: 'Enter your BT ID (for example, 24BT0076).' };
  }
  const match = /^(24|25|26)BT(\d{3,4})$/.exec(cleaned);
  if (!match) {
    return {
      valid: false,
      normalized: '',
      error: 'Use 24BT, 25BT, or 26BT followed by 3 or 4 digits (e.g. 24BT0076).',
    };
  }
  const digits = match[2];
  if (/^0+$/.test(digits)) {
    return { valid: false, normalized: '', error: 'BT ID digits cannot be all zeros.' };
  }
  const padded = digits.length === 3 ? `0${digits}` : digits;
  return { valid: true, normalized: `${match[1]}BT${padded}` };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  return trimmed === '' || /^\d{10}$/.test(trimmed);
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

export function safeExternalPhotoUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function getTodayDateInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeDateString(raw: unknown): string {
  if (!raw) return '';
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return s;
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReadableDate(raw: string): string {
  const normalized = normalizeDateString(raw);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return raw || 'Unknown date';
  const [y, m, d] = normalized.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return normalized;
  return dt.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatTimeAgo(raw: string): string {
  if (!raw) return 'Recently';
  const time = new Date(raw).getTime();
  if (Number.isNaN(time)) return 'Recently';
  const diffSec = Math.floor((Date.now() - time) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMon = Math.floor(diffDay / 30);
  if (diffMon < 12) return `${diffMon}mo ago`;
  const diffYr = Math.floor(diffDay / 365);
  return `${diffYr}y ago`;
}

export function formatDateTime(raw: string): string {
  if (!raw) return '';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function titleWords(title: string): Set<string> {
  const tokens = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return new Set(tokens);
}

export interface ScoredMatch {
  item: Item;
  score: number;
  sameLocation: boolean;
  sharedWords: string[];
}

/**
 * Possible matches: opposite type, same category, status open.
 * Same location = +2, each shared title word = +1. Top 3 above 0.
 */
export function findPossibleMatches(target: Item, allItems: Item[]): ScoredMatch[] {
  const oppositeType = target.type === 'lost' ? 'found' : 'lost';
  const targetWords = titleWords(target.title);
  const targetLoc = target.location.trim().toLowerCase();
  const targetCat = target.category.trim().toLowerCase();

  const matches: ScoredMatch[] = [];

  for (const candidate of allItems) {
    if (candidate.id === target.id) continue;
    if (candidate.type !== oppositeType) continue;
    if (candidate.status !== 'open') continue;
    if (candidate.category.trim().toLowerCase() !== targetCat) continue;

    let score = 0;
    const sameLocation = Boolean(
      targetLoc && candidate.location.trim().toLowerCase() === targetLoc
    );
    if (sameLocation) score += 2;

    const candidateWords = titleWords(candidate.title);
    const sharedWords: string[] = [];
    for (const word of targetWords) {
      if (candidateWords.has(word)) {
        sharedWords.push(word);
        score += 1;
      }
    }

    if (score > 0) {
      matches.push({ item: candidate, score, sameLocation, sharedWords });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 3);
}

/**
 * Neutralizes CSV formula injection by prefixing cells starting with
 * =, +, -, @, tab, or carriage return with an apostrophe.
 */
export function csvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildItemShareUrl(itemId: string): string {
  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return `${base}#item-${encodeURIComponent(itemId)}`;
}

export function parseHashRoute(hash: string): { mode: 'admin' } | { mode: 'item'; itemId: string } | { mode: 'home' } {
  const cleaned = hash.trim();
  if (cleaned === '#admin') {
    return { mode: 'admin' };
  }
  if (cleaned.startsWith('#item-')) {
    const rawId = cleaned.slice('#item-'.length).trim();
    if (rawId) {
      try {
        return { mode: 'item', itemId: decodeURIComponent(rawId) };
      } catch {
        return { mode: 'item', itemId: rawId };
      }
    }
  }
  return { mode: 'home' };
}

export function normalizeItem(raw: Partial<Item>): Item {
  return {
    id: String(raw.id ?? ''),
    type: raw.type === 'found' ? 'found' : 'lost',
    title: String(raw.title ?? '').trim(),
    category: String(raw.category ?? 'Other').trim() || 'Other',
    description: String(raw.description ?? '').trim(),
    location: String(raw.location ?? 'Other').trim() || 'Other',
    date: normalizeDateString(raw.date),
    name: String(raw.name ?? '').trim(),
    email: String(raw.email ?? '').trim(),
    phone: String(raw.phone ?? '').trim(),
    holding:
      raw.holding === 'with_me' || raw.holding === 'submitted'
        ? raw.holding
        : '',
    place: String(raw.place ?? '').trim(),
    department: String(raw.department ?? '').trim(),
    photo: safeExternalPhotoUrl(raw.photo),
    status:
      raw.status === 'returned' || raw.status === 'hidden'
        ? raw.status
        : 'open',
    createdAt: raw.createdAt ? String(raw.createdAt) : '',
    likes: Number(raw.likes) || 0,
    liked: Boolean(raw.liked),
    comments: Array.isArray(raw.comments)
      ? raw.comments.map((c) => ({
          id: String(c.id ?? ''),
          name: String(c.name ?? '').trim(),
          text: String(c.text ?? '').trim(),
          createdAt: c.createdAt ? String(c.createdAt) : '',
          ...(c.studentId !== undefined ? { studentId: String(c.studentId ?? '') } : {}),
        }))
      : [],
    ...(raw.studentId !== undefined ? { studentId: String(raw.studentId ?? '') } : {}),
    ...(raw.flags !== undefined ? { flags: Number(raw.flags) || 0 } : {}),
  };
}

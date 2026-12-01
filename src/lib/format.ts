export function fmtNumber(n: number | null | undefined, digits = 0): string {
  if (n == null || Number.isNaN(n)) return '—';
  return n.toLocaleString('en-GB', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function fmtCompact(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—';
  return Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export function fmtMoney(n: number | null | undefined, currency: string, digits?: number): string {
  if (n == null || Number.isNaN(n)) return '—';
  try {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency,
      maximumFractionDigits: digits ?? (Math.abs(n) >= 100 ? 0 : 2),
    }).format(n);
  } catch {
    return `${currency} ${fmtNumber(n, digits ?? 2)}`;
  }
}

export function fmtDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return 'unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'unknown';
  return d.toLocaleString('en-GB', withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return 'unknown';
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (Number.isNaN(s)) return 'unknown';
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 45) return `${Math.round(s / 86400)} days ago`;
  return fmtDate(iso);
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/** Parses inputs such as "$10,000", "10 000.50", "₦2.5m" */
export function parseAmount(s: string): number | null {
  const t = s.trim().toLowerCase().replace(/[^\d.,kmb-]/g, '');
  const m = t.match(/^([\d.,]+)\s*([kmb])?$/);
  if (!m) return null;
  let num = m[1];
  // treat comma as thousands separator unless it looks like a decimal comma (e.g. "12,5")
  if (/,\d{1,2}$/.test(num) && !num.includes('.')) num = num.replace(',', '.');
  num = num.replace(/,/g, '');
  const v = Number(num);
  if (!Number.isFinite(v)) return null;
  const mult = m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : m[2] === 'b' ? 1e9 : 1;
  return v * mult;
}


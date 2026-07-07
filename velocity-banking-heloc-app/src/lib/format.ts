const usd0 = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const usd2 = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function fmtMoney(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return usd0.format(n);
}

export function fmtMoney2(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return usd2.format(n);
}

export function fmtPct(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—';
  return `${n.toFixed(digits)}%`;
}

/** "7 yrs 4 mos" from a month count. */
export function fmtDuration(months: number): string {
  if (!Number.isFinite(months) || months <= 0) return '0 mos';
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m} mo${m === 1 ? '' : 's'}`;
  if (m === 0) return `${y} yr${y === 1 ? '' : 's'}`;
  return `${y} yr${y === 1 ? '' : 's'} ${m} mo${m === 1 ? '' : 's'}`;
}

/** Calendar month/year a number of months from now, e.g. "Mar 2041". */
export function fmtFutureDate(monthsFromNow: number): string {
  if (!Number.isFinite(monthsFromNow)) return '—';
  const d = new Date();
  d.setMonth(d.getMonth() + Math.round(monthsFromNow));
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

/**
 * Strict inclusive UTC reporting period utilities for GitHub Rewind 2026.
 * Rejects 2025, 2027, invalid, and ambiguous timestamps.
 */

export const REPORTING_YEAR = 2026;
export const REPORTING_START_DATE = '2026-01-01';
export const REPORTING_END_DATE = '2026-12-31';
export const REPORTING_START_ISO = '2026-01-01T00:00:00Z';
export const REPORTING_END_ISO = '2026-12-31T23:59:59Z';
export const REPORTING_START_MS = Date.parse(REPORTING_START_ISO);
export const REPORTING_END_MS = Date.parse(REPORTING_END_ISO);

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a timestamp string into UTC epoch milliseconds, returning null if invalid.
 */
export function parseUtcTimestamp(value: string | null | undefined): number | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // For date-only strings (YYYY-MM-DD), anchor explicitly at UTC midnight
  const normalized = DATE_KEY_PATTERN.test(trimmed) ? `${trimmed}T00:00:00Z` : trimmed;
  const ms = Date.parse(normalized);
  if (!Number.isFinite(ms)) return null;
  return ms;
}

/**
 * Returns true if and only if the timestamp falls inclusively inside 2026-01-01T00:00:00Z .. 2026-12-31T23:59:59Z.
 */
export function isWithinReportingPeriod(value: string | null | undefined): boolean {
  const ms = parseUtcTimestamp(value);
  if (ms === null) return false;
  return ms >= REPORTING_START_MS && ms <= REPORTING_END_MS;
}

/**
 * Returns true if a YYYY-MM-DD date key belongs strictly to calendar year 2026 and is a real calendar date.
 */
export function isDateKeyInReportingYear(dateKey: string | null | undefined): boolean {
  if (typeof dateKey !== 'string') return false;
  const trimmed = dateKey.trim();
  if (!DATE_KEY_PATTERN.test(trimmed)) return false;
  if (!trimmed.startsWith(`${REPORTING_YEAR}-`)) return false;

  const ms = Date.parse(`${trimmed}T00:00:00Z`);
  if (!Number.isFinite(ms)) return false;

  // Guard against rollover dates such as 2026-02-30
  const roundTrip = new Date(ms).toISOString().slice(0, 10);
  return roundTrip === trimmed;
}

/**
 * Extracts a YYYY-MM-DD UTC date key from an ISO timestamp if valid.
 */
export function toUtcDateKey(value: string | null | undefined): string | null {
  const ms = parseUtcTimestamp(value);
  if (ms === null) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

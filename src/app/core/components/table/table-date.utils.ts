/** Convierte timestamps Unix en segundos o milisegundos a milisegundos. */
export function unixTimestampToDateMilliseconds(
  timestamp: number | string,
): number {
  const value = typeof timestamp === "string" ? Number(timestamp) : timestamp;
  if (!Number.isFinite(value)) {
    return Number.NaN;
  }

  return Math.abs(value) < 100_000_000_000 ? value * 1000 : value;
}

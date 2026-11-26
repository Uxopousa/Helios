export const hasText = (value: string): boolean =>
  typeof value === "string" && value.trim() !== "";

export const inRange = (value: number, min: number, max = Infinity): boolean =>
  Number.isFinite(value) && value >= min && value <= max;

export const isIntegerInRange = (
  value: number,
  min: number,
  max = Infinity,
): boolean => Number.isInteger(value) && inRange(value, min, max);

export const isFiniteOrUnset = (value: number): boolean =>
  Number.isFinite(value) || Number.isNaN(value);

export function hasValidFlags(value: number, mask: number): boolean {
  return isIntegerInRange(value, 0, mask) && (value & mask) === value;
}

export const isPositive = (value: number): boolean =>
  Number.isFinite(value) && value > 0;

export const isNonNegative = (value: number): boolean => inRange(value, 0);

export const isNonNegativeInteger = (value: number): boolean =>
  isIntegerInRange(value, 0);

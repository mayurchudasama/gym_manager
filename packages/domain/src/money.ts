/**
 * Money is stored as integer rupees. Formatting uses Indian digit grouping
 * (last three digits, then groups of two): 150000 -> "1,50,000".
 * Implemented by hand so it does not depend on the device's Intl data.
 */
export function groupIndian(value: number): string {
  const sign = value < 0 ? '-' : '';
  const digits = String(Math.abs(Math.trunc(value)));
  if (digits.length <= 3) return sign + digits;
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${sign}${rest},${lastThree}`;
}

export function formatRupees(value: number): string {
  return value < 0 ? `-₹${groupIndian(-value)}` : `₹${groupIndian(value)}`;
}

/** Parses user input such as "1,500" or " 600 " into whole rupees, or null. */
export function parseRupees(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isSafeInteger(value) ? value : null;
}

/** Short amount for chart labels: 800, 38k, 48.6k, 1.2L (Indian lakh). No ₹ sign. */
export function formatCompactRupees(amount: number): string {
  const oneDecimal = (value: number) => String(Math.round(value * 10) / 10);
  if (amount < 1000) return String(Math.round(amount));
  if (amount < 100000) {
    const k = oneDecimal(amount / 1000);
    return k === '100' ? '1L' : `${k}k`;
  }
  return `${oneDecimal(amount / 100000)}L`;
}

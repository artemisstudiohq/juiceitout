/** Format an amount in kobo as Naira, e.g. 1500000 -> "₦15,000". */
export function formatNaira(kobo: number): string {
  const naira = kobo / 100;
  return '₦' + naira.toLocaleString('en-NG', {
    minimumFractionDigits: Number.isInteger(naira) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

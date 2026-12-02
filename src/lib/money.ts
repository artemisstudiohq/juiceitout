/** Format an amount in kobo as Naira, e.g. 1500000 -> "₦15,000". */
export function formatNaira(kobo: number): string {
  const naira = kobo / 100;
  return '₦' + naira.toLocaleString('en-NG', {
    minimumFractionDigits: Number.isInteger(naira) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** Price-tag format used in the design, always with kobo: 2500000 -> "₦25,000.00". */
export function formatNairaTag(kobo: number): string {
  return '₦' + (kobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** A round number at or above `value` for the top of a chart. Its half is a round number too. */
export function niceMax(value: number): number {
  if (value <= 10) return Math.max(2, Math.ceil(value / 2) * 2);
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].find((s) => s * power >= value) ?? 10;
  return Math.round(step * power);
}

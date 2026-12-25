/** The same number from 0 to size - 1 for the same text, so a colour or photo never changes. */
export function steadyIndex(text: string, size: number): number {
  let sum = 0;
  for (const char of text) sum = (sum * 31 + (char.codePointAt(0) ?? 0)) % 1_000_003;
  return sum % size;
}

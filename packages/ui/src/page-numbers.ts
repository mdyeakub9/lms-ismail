/** The page buttons of a list: first, last and the pages around the current one; "gap" where pages are left out. */
export function pageNumbers(page: number, pages: number): (number | "gap")[] {
  const shown = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === pages || Math.abs(n - page) <= 1 || (page <= 3 && n <= 4) || (page >= pages - 2 && n >= pages - 3),
  );
  return shown.flatMap((n, i) => {
    const before = shown.at(i - 1) ?? n;
    if (i === 0 || n - before === 1) return [n];
    // One missing page is shown itself: a gap would take the same room.
    return n - before === 2 ? [n - 1, n] : ["gap" as const, n];
  });
}

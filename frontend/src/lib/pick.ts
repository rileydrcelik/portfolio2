/**
 * A random item, avoiding the one shown on the last visit when there is any
 * other. `current` is kept while it is still in the list, so fresh data
 * arriving mid-visit doesn't swap what is already on screen.
 */
export const pick = <T,>(
  items: T[],
  current: T | null,
  lastKey: string | null,
  keyOf: (item: T) => string,
): T | null => {
  const kept = current && items.find((item) => keyOf(item) === keyOf(current));
  if (kept) return kept;
  const others = items.filter((item) => keyOf(item) !== lastKey);
  const pool = others.length ? others : items;
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
};

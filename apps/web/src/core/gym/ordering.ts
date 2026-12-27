export function moveToIndex<T>(
  items: T[],
  fromIndex: number,
  toIndex: number,
): T[];
export function moveToIndex<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): readonly T[];
export function moveToIndex<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): readonly T[] {
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved!);
  return next;
}

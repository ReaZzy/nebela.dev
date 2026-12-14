// The sticky bar covers the first 44px below the safe inset. Within two
// pixels of the bottom even a short final section counts as read.
export function readingPosition<T extends { top: number }>(
  sections: readonly T[],
  position: number,
  distance: number,
  inset: number
) {
  const done = distance - position < 2;
  const current =
    (done ? sections.at(-1) : sections.findLast(({ top }) => top <= position + inset + 44)) ??
    sections[0];
  return { current, fraction: done ? 1 : Math.max(0, position / Math.max(1, distance)) };
}

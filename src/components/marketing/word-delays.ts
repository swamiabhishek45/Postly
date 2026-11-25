/**
 * Start times for a word-by-word entrance: an ease-out curve applied to the
 * delays, so the first words are spaced out and the gaps shrink toward the end.
 * The line reads as one wave instead of a metronome. Plain module, so server
 * and client components can both use it.
 */
export function wordDelays(count: number, spread: number, start = 0): number[] {
  if (count <= 1) return [start];
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return Math.round(start + spread * (1 - (1 - t) ** 2));
  });
}

export function splitWords(text: string): string[] {
  return text.trim().split(/\s+/);
}

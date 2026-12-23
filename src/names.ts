/** The longest name that still fits the plates of a phone, more or less. */
export const MAX_NAME = 12;

/** A name as it is kept: one line, single spaces, not too long; or ''. */
export function cleanName(name: unknown): string {
  if (typeof name !== 'string') return '';
  const line = name.replace(/[\s\p{Cc}]+/gu, ' ').trim();
  // By whole characters, so that an emoji is never cut in half.
  return [...line].slice(0, MAX_NAME).join('').trim();
}

/** What a person is called who gave no name. */
export const defaultName = (seat: number) => `Player ${seat + 1}`;

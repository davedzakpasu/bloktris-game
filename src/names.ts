/** The longest name that still fits the plates of a phone, more or less. */
export const MAX_NAME = 12;

/** A name as it is kept: one line, single spaces, not too long; or ''. */
export function cleanName(name: unknown): string {
  if (typeof name !== 'string') return '';
  const line = name.replace(/[\s\p{Cc}]+/gu, ' ').trim();
  // By whole characters, so that an emoji is never cut in half.
  return [...line].slice(0, MAX_NAME).join('').trim();
}

/** What a person is called who gave no name. Kept like this in the match, and
 *  by the room server, whatever anyone's language: `shownName` (`ui/colors.ts`)
 *  puts it in the player's own. */
export const defaultName = (seat: number) => `Player ${seat + 1}`;

/** The number in a default name; null for a name someone chose. */
export const defaultNumber = (name: string) => {
  const [, n] = /^Player ([1-4])$/.exec(name) ?? [];
  return n ? Number(n) : null;
};

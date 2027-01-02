import { buildPlayers } from '../state/helpers';
import { initial } from '../state/reducer';
import type { PieceId } from '../types';
import { playerLabel, playerName } from '../ui/colors';
import { matchSummary } from '../ui/home/matchSummary';
import { resultMessage, describeResult } from '../ui/hud/results';
import { setSetting } from '../settings';
import { getStrings } from '.';
import { en } from './en';
import { es } from './es';
import { fr } from './fr';
import { pt } from './pt';

afterEach(() => setSetting('language', null));

/** Every text of a language by its path; what takes arguments is left out. */
function texts(from: object, path = ''): [string, string][] {
  return Object.entries(from).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[path + key, value] as [string, string]]
      : typeof value === 'object'
        ? texts(value as object, `${path}${key}.`)
        : [],
  );
}

describe('languages', () => {
  it.each(Object.entries({ fr, es, pt }))('%s is complete', (_, words) => {
    const all = texts(words);
    // Only the plates do without a word, for want of room.
    expect(all.filter(([, text]) => !text.trim())).toEqual([
      ['plate.left', ''],
    ]);
    // The tagline comes in by parts, as many as there is room for.
    expect(words.tagline.length).toBeLessThanOrEqual(6);
    for (const list of ['scoring', 'controls'] as const)
      expect(words.help[list]).toHaveLength(en.help[list].length);
    expect(words.move.areas.map((row) => row.length)).toEqual([3, 3, 3]);
    // No sentence is still in English.
    const english = new Set(texts(en).map(([, text]) => text));
    expect(
      all.filter(([, text]) => text.includes(' ') && english.has(text)),
    ).toEqual([]);
  });

  it('follows the device, in the first language the app speaks', () => {
    const speaks = (...codes: string[]) => {
      let words!: typeof en;
      jest.isolateModules(() => {
        const mock = jest.requireMock<{ getLocales: jest.Mock }>(
          'expo-localization',
        );
        mock.getLocales.mockReturnValueOnce(
          codes.map((languageCode) => ({ languageCode })),
        );
        words = jest.requireActual<typeof import('.')>('.').getStrings();
      });
      return words.settings;
    };
    expect(speaks('pt')).toBe(pt.settings);
    expect(speaks('de', 'fr', 'en')).toBe(fr.settings);
    expect(speaks('de')).toBe(en.settings);
  });

  it('lets the player choose another', () => {
    expect(getStrings()).toBe(en);
    setSetting('language', 'es');
    expect(getStrings()).toBe(es);
  });

  it('translates the name of someone who gave none, never a chosen one', () => {
    const [, named, none] = buildPlayers(4, ['', 'Ama', '', '']);
    setSetting('language', 'fr');
    expect(none.name).toBe('Player 3');
    expect(playerName(none)).toBe('Joueur 3');
    expect(playerLabel(none)).toBe('Joueur 3, Rouge');
    expect(playerName(named)).toBe('Ama');
  });

  it('joins names as each language does', () => {
    expect(es.dice.thenOthers(['Ama', 'Kofi', 'Inés'])).toBe(
      'Después, Ama, Kofi e Inés.',
    );
    expect(es.result.tie(['Ama', 'Hielo'])).toBe('Empate entre Ama y Hielo');
    expect(fr.result.tie(['Ama', 'Kofi'])).toBe('Égalité entre Ama et Kofi');
  });

  it('tells a result in the player’s language', () => {
    const hands: PieceId[][] = [['I4'], ['P1'], ['I5'], ['L3']];
    const state = {
      ...initial,
      players: buildPlayers(1).map((p) => ({ ...p, remaining: hands[p.id] })),
    };
    setSetting('language', 'fr');
    expect(describeResult(state, 0).title).toBe('Tu finis 3e');
    expect(describeResult(state, 0).line).toBe('3 points derrière Jaune.');
    expect(resultMessage(state, 0)).toBe(
      'J’ai fini 3e à Bloktris contre 3 bots normaux, avec un score de −4. Tu peux faire mieux\u00a0?',
    );
    setSetting('language', 'pt');
    expect(matchSummary({ ...state, current: 0 })).toBe(
      'Sua vez (Azul), você tem 1\u00a0peça',
    );
  });
});

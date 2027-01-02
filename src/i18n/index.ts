import { getLocales } from 'expo-localization';
import { getSettings, useSettings } from '../settings';
import { en, type Strings } from './en';
import { es } from './es';
import { fr } from './fr';
import type { Language } from './languages';
import { pt } from './pt';

export type { Strings } from './en';

const STRINGS: Record<Language, Strings> = { en, fr, es, pt };

/** The first of the device's languages that the app speaks, else English. */
function ofDevice(): Language {
  try {
    for (const { languageCode } of getLocales())
      if (languageCode && languageCode in STRINGS)
        return languageCode as Language;
  } catch (e) {
    console.debug('[i18n] no device language:', e);
  }
  return 'en';
}

// Looked up once per launch.
let device: Language | undefined;

/** The player's choice, else the device's language. */
const languageOf = (chosen: Language | null): Language =>
  chosen ?? (device ??= ofDevice());

/** The words, for code outside React. Read them when they are needed: the
 *  language can change at any time. */
export const getStrings = () => STRINGS[languageOf(getSettings().language)];

export const useLanguage = () => languageOf(useSettings().language);

/** The words, for components: they follow a change of language. */
export const useStrings = () => STRINGS[useLanguage()];

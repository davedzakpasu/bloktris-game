/** What the app speaks, each under its own name. */
export const LANGUAGE_NAME = {
  en: 'English',
  fr: 'Français',
  es: 'Español',
  pt: 'Português',
};

export type Language = keyof typeof LANGUAGE_NAME;

export const LANGUAGES = Object.keys(LANGUAGE_NAME) as Language[];

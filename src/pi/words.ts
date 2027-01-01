import { APP_NAME } from '../appInfo';
import { useLanguage } from '../i18n';
import type { Language } from '../i18n/languages';

/** Kept out of `src/i18n`, which the website and the phone apps have too. */
const en = {
  paid: `Thank you for supporting ${APP_NAME}!`,
  cancelled: 'Payment cancelled.',
  failed: 'The payment didn’t go through. Please try again.',
  signingIn: 'Signing in…',
  signInFailed: 'Sign-in failed. Try again in the Pi Browser',
  signIn: 'Sign in with Pi',
  accountHint: `Opens your Pi account in ${APP_NAME}`,
  signedIn: `You’re signed in with Pi. ${APP_NAME} is free to play: a tip helps to keep it going.`,
  support: (amount: number) => `Support ${APP_NAME} with ${amount} Pi`,
};

const WORDS: Record<Language, typeof en> = {
  en,
  fr: {
    paid: `Merci de soutenir ${APP_NAME}\u00a0!`,
    cancelled: 'Paiement annulé.',
    failed: 'Le paiement n’a pas abouti. Réessaie.',
    signingIn: 'Connexion…',
    signInFailed: 'Échec de la connexion. Réessaie dans le Pi Browser',
    signIn: 'Se connecter avec Pi',
    accountHint: `Ouvre ton compte Pi dans ${APP_NAME}`,
    signedIn: `La connexion avec Pi est active. ${APP_NAME} est gratuit\u00a0: un pourboire l’aide à continuer.`,
    support: (amount) => `Soutenir ${APP_NAME} avec ${amount} Pi`,
  },
  es: {
    paid: `¡Gracias por apoyar a ${APP_NAME}!`,
    cancelled: 'Pago cancelado.',
    failed: 'El pago no se completó. Inténtalo de nuevo.',
    signingIn: 'Iniciando sesión…',
    signInFailed: 'No se pudo iniciar sesión. Prueba en el Pi Browser',
    signIn: 'Iniciar sesión con Pi',
    accountHint: `Abre tu cuenta de Pi en ${APP_NAME}`,
    signedIn: `Iniciaste sesión con Pi. ${APP_NAME} es gratis: una propina lo ayuda a seguir.`,
    support: (amount) => `Apoyar a ${APP_NAME} con ${amount} Pi`,
  },
  pt: {
    paid: `Valeu por apoiar o ${APP_NAME}!`,
    cancelled: 'Pagamento cancelado.',
    failed: 'O pagamento não foi concluído. Tente de novo.',
    signingIn: 'Entrando…',
    signInFailed: 'Não deu para entrar. Tente de novo no Pi Browser',
    signIn: 'Entrar com Pi',
    accountHint: `Abre sua conta Pi no ${APP_NAME}`,
    signedIn: `Você entrou com Pi. O ${APP_NAME} é grátis: uma gorjeta ajuda a mantê-lo.`,
    support: (amount) => `Apoiar o ${APP_NAME} com ${amount} Pi`,
  },
};

export const usePiStrings = () => WORDS[useLanguage()];

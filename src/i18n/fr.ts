import { APP_NAME } from '../appInfo';
import { ALL_PIECES_BONUS, MONOMINO_LAST_BONUS } from '../state/helpers';
import type { BotLevel } from '../types';
import type { Strings } from './en';

// A no-break space goes before ? ! : ; and nothing agrees with the gender of
// the player, who may be anyone.
const list = (names: string[]) =>
  names.length < 2
    ? names.join()
    : `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
// French counts 0 as singular.
const s = (n: number, one: string, more: string) =>
  `${n} ${n < 2 ? one : more}`;
const points = (n: number) => s(n, 'point', 'points');
const squares = (n: number) => s(n, 'carré', 'carrés');
const left = (n: number) => s(n, 'carré restant', 'carrés restants');
const pieces = (n: number) =>
  `${n}\u00a0${n < 2 ? 'pièce\u00a0restante' : 'pièces\u00a0restantes'}`;
const level: Record<BotLevel, string> = {
  easy: 'Facile',
  normal: 'Normal',
  hard: 'Difficile',
};
const LEVEL_BOTS: Record<BotLevel, [string, string]> = {
  easy: ['bot facile', 'bots faciles'],
  normal: ['bot normal', 'bots normaux'],
  hard: ['bot difficile', 'bots difficiles'],
};
const bots = (n: number, l: BotLevel) => s(n, ...LEVEL_BOTS[l]);
const NTH = ['', '1er', '2e', '3e', '4e'];

export const fr: Strings = {
  color: { blue: 'Bleu', yellow: 'Jaune', red: 'Rouge', green: 'Vert' },
  player: (n) => `Joueur ${n}`,
  you: 'Toi',
  youInList: 'toi',
  bot: (n) => `Bot ${n}`,

  bots: 'Bots',
  level,
  levelBots: (l) => {
    const words = LEVEL_BOTS[l][1];
    return words[0].toUpperCase() + words.slice(1);
  },

  tagline: ['Conquiers le plateau,', 'un', 'coin', 'à', 'la', 'fois.'],
  resume: 'Reprendre',
  playBots: 'Jouer contre 3 bots',
  playOnline: 'Jouer en ligne',
  playDevice: '4 joueurs sur un appareil',
  howToPlay: 'Règles du jeu',
  about: 'À propos',
  settings: 'Réglages',
  playBoard: 'Animer le plateau',
  pauseBoard: 'Mettre le plateau en pause',
  shareApp: `Partager ${APP_NAME}`,
  copied: 'Copié',
  cantShare: 'Partage impossible',
  shareText: `Joue à ${APP_NAME} avec moi\u00a0: pose tes pièces sur le plateau, coin contre coin.`,
  newGame: {
    title: 'Commencer une nouvelle partie\u00a0?',
    message:
      'Elle remplacera ta partie sauvegardée dès que les dés seront lancés.',
    cancel: 'Garder ma partie',
    confirm: 'Nouvelle partie',
  },
  summary: {
    shared: (players, name) => `${players} joueurs, c’est à ${name}`,
    theirs: (color, n) =>
      `C’est à ${color}, il te reste ${n}\u00a0${n < 2 ? 'pièce' : 'pièces'}`,
    yours: (color, n) => `C’est à toi (${color}), ${pieces(n)}`,
  },
  players: {
    title: 'Qui joue\u00a0?',
    intro:
      'Les noms sont facultatifs. Les dés décident de la couleur de chacun.',
    nameOf: (n) => `Nom du joueur ${n}`,
    replaces:
      'Cette partie remplacera ta partie sauvegardée dès que les dés seront lancés.',
    start: 'Passer aux dés',
  },
  aboutModal: {
    title: `À propos de ${APP_NAME}`,
    version: (v) => `Version ${v}`,
    whatsNew: 'Nouveautés',
    feedback: 'Donner mon avis',
    privacy: 'Confidentialité',
    terms: 'Conditions d’utilisation',
  },

  close: 'Fermer',
  sound: 'Son',
  vibration: 'Vibrations',
  language: 'Langue',

  dice: {
    whoFirst: 'Qui commence\u00a0?',
    rollDice: 'Lancer les dés',
    rollDie: 'Lancer le dé',
    rollAgain: 'Relancer',
    start: 'Commencer',
    rule: 'Le plus haut joue Bleu et commence, puis Jaune, Rouge et Vert.',
    firstIs: (name, color) => `${name} commence, en ${color}`,
    thenOthers: (names) => `Ensuite\u00a0: ${list(names)}.`,
    youGo: (place, color) =>
      place === 1
        ? `Tu commences, en ${color}`
        : `Tu joues ${NTH[place]}, en ${color}`,
    yourCorner: (place) =>
      `Tu pars du coin en ${['haut à gauche', 'haut à droite', 'bas à droite', 'bas à gauche'][place - 1]}.`,
    startsSoon: 'La partie va commencer.',
    lost: 'Connexion perdue',
    lostLine: 'Nouvel essai en cours. Ta place est gardée.',
    rolling: 'Les dés roulent…',
    isRolling: (name) => `${name} lance le dé…`,
    rollsAgain: (name) => `${name} relance le dé`,
    rollsNext: (name) => `C’est à ${name} de lancer`,
    tiedWith: (value, _name, others) =>
      `Égalité à ${value} avec ${list(others)}. Le plus haut passe devant.`,
    youTied: (others) => `Égalité avec ${list(others)}`,
    youTiedLine: (value) =>
      `Vous avez fait ${value}. Relance\u00a0: le plus haut passe devant.`,
    nameAgain: (name) => `${name}, relance le dé`,
    nameAgainLine: (value, _name, others) =>
      `Égalité à ${value} avec ${list(others)}. Le plus haut passe devant.`,
    yourRoll: 'À toi de lancer',
    nameRoll: (name) => `${name}, à toi de lancer`,
    botsTied: (names) => `${list(names)} à égalité`,
    botsTiedLine: 'Ils relancent.',
    youRolled: (value) => `Tu as fait ${value}`,
    nameRolled: (name, value) => `${name} a fait ${value}`,
    rolled: (values) => `A fait ${values.join(', ')}`,
    plays: (color, place) => `${color}, ${NTH[place]}`,
    spokenRolls: (values) => `résultat ${values.join(', puis ')}`,
    spokenPlays: (color, place) => `joue ${color}, ${NTH[place]}`,
    backToMenu: 'Retour au menu',
  },

  mode: {
    vsBots: (l) => `Toi contre ${bots(3, l)}`,
    vsBotsSmall: (l) => bots(3, l),
    youAndBots: (l) => `Toi et ${bots(3, l)}`,
    online: (people, l) => `${people} en ligne, ${bots(4 - people, l)}`,
    allOnline: '4 joueurs en ligne',
    device: '4 sur un appareil',
  },
  finalScores: 'Scores finaux',
  yourTurn: 'À toi de jouer',
  turnOf: (name) => `C’est à ${name}`,
  lostConnection: 'Connexion perdue. Nouvel essai…',
  isAway: (name) =>
    `${name} n’est plus en ligne. Sans retour, un bot prend la suite.`,
  hint: {
    outOthers: 'C’est fini pour toi. Les autres continuent.',
    outBots: 'C’est fini pour toi. Les bots continuent.',
    click: 'Clique pour la poser.',
    tap: 'Touche la pièce pour la poser.',
    ready: 'C’est prêt pour ton prochain tour.',
    noFit: 'Ça ne va pas ici. Essaie un des anneaux.',
    nowhere: 'Elle ne va plus nulle part.',
    stuck: 'Cette pièce ne va plus nulle part.',
    lift: 'Prends une pièce dans ta réserve.',
    lineUp: 'Tu peux déjà préparer ta prochaine pièce.',
  },
  putBack: 'La reposer',
  pass: 'Passer',
  passHint: 'Ne plus jouer jusqu’à la fin de la partie',
  rotate: 'Pivoter',
  flip: 'Miroir',
  place: 'Poser',
  skip: 'Voir le résultat',
  skipping: 'La partie se termine…',
  leaveMatch: 'Quitter la partie',
  leaveGame: 'Quitter la partie',
  backToRoom: 'Retour au salon',
  stay: 'Rester',
  leave: {
    title: 'Quitter la partie\u00a0?',
    message:
      'Ta partie est sauvegardée. Tu peux la reprendre depuis l’accueil.',
    confirm: 'Quitter',
    onlineTitle: 'Quitter la partie\u00a0?',
    onlineMessage:
      'Un bot jouera à ta place, et tu ne pourras pas revenir dans cette partie.',
    invitedMessage: (room) =>
      `On t’invite dans le salon ${room}. Si tu y vas, un bot jouera à ta place, et tu ne pourras pas revenir dans cette partie.`,
    onlineConfirm: 'Quitter',
  },
  passModal: {
    title: 'Passer jusqu’à la fin\u00a0?',
    message:
      'Tu ne joueras plus dans cette partie, et les pièces qu’il te reste feront baisser ton score.',
    cancel: 'Continuer',
  },
  out: {
    you: 'C’est fini pour toi',
    name: (name) => `${name} est hors jeu`,
    left,
  },
  plate: {
    away: 'Absence',
    left: '',
    out: 'fini',
    spoken: (who, n, is) =>
      `${who}${is.bot ? ', bot' : is.you ? ', toi' : is.away ? ', hors ligne' : ''}\u00a0: ` +
      `${is.out ? 'hors jeu, ' : ''}${left(n)}` +
      `${is.leads ? ', en tête' : ''}${is.turn ? ', en train de jouer' : ''}`,
  },
  tray: 'Tes pièces',
  trayPiece: (id, size, where) =>
    `Pièce ${id}, ${squares(size)}${where === 'stuck' ? ', ne va nulle part' : where ? ', dans ta main' : ''}`,
  move: {
    areas: [
      ['en haut à gauche', 'en haut', 'en haut à droite'],
      ['à gauche', 'au milieu', 'à droite'],
      ['en bas à gauche', 'en bas', 'en bas à droite'],
    ],
    you: (n, area) => `Tu as posé ${squares(n)}, ${area}.`,
    name: (name, n, area) => `${name} a posé ${squares(n)}, ${area}.`,
  },

  result: {
    allPlaced: 'Toutes les pièces posées',
    singleLast: 'Tout posé, le carré seul en dernier',
    left,
    allPlacedShort: 'Tout posé',
    leftShort: (n) => `${n} rest.`,
    clear: (n) => `${points(n)} d’avance sur les autres.`,
    behind: (n, names) => `${points(n)} derrière ${list(names)}.`,
    level: 'Impossible de vous départager.',
    won: { you: 'Tu as gagné\u00a0!', i: 'J’ai gagné' },
    tiedFirst: { you: 'Victoire partagée', i: 'J’ai partagé la victoire' },
    came: (place) => ({
      you: `Tu finis ${NTH[place]}`,
      i: `J’ai fini ${NTH[place]}`,
    }),
    tiedFor: (place) => ({
      you: `Tu finis ${NTH[place]} ex æquo`,
      i: `J’ai fini ${NTH[place]} ex æquo`,
    }),
    wins: (name) => `${name} gagne`,
    tie: (names) => `Égalité entre ${list(names)}`,
    spoken: (who, winner, score, detail) =>
      `${who}\u00a0: ${winner ? 'victoire, ' : ''}${score}, ${detail}`,
    newBest: (l, before) =>
      `Nouveau record contre les ${LEVEL_BOTS[l][1]}\u00a0! L’ancien\u00a0: ${before}.`,
    best: (l, score) =>
      `Ton record contre les ${LEVEL_BOTS[l][1]} est de ${score}.`,
    shareScores: (did, online, scores) =>
      `${did} à ${APP_NAME}${online ? ' en ligne' : ''}\u00a0! ${scores}.`,
    shareBots: (did, l, score) =>
      `${did} à ${APP_NAME} contre ${bots(3, l)}, avec un score de ${score}. Tu peux faire mieux\u00a0?`,
    everyoneLeft: 'Tout le monde a quitté le salon.',
    newHost:
      'C’est toi l’hôte maintenant\u00a0: lance la revanche quand tu veux.',
    hostCan: (host) => `${host} peut lancer une revanche.`,
    rematch: 'Revanche',
    share: 'Partager le résultat',
    home: 'Accueil',
    room: 'Salon',
  },

  door: {
    problems: {
      offline:
        'Le serveur de jeu ne répond pas. Vérifie ta connexion, puis réessaie.',
      'too-many':
        'Trop d’essais depuis ton réseau. Attends une minute, puis réessaie.',
      'no-room': 'Ce salon n’existe pas, ou il a fermé. Vérifie le code.',
      full: 'Ce salon est complet.',
      started: 'La partie a déjà commencé dans ce salon.',
      'old-version': `Mets ${APP_NAME} à jour pour jouer en ligne.`,
      replaced: 'Tu as ouvert ce salon ailleurs, il s’est donc fermé ici.',
    },
    badCode: (length) =>
      `Un code de salon comporte ${length} lettres ou chiffres.`,
    invited: ['On t’invite dans le salon ', '.'],
    yourName: 'Ton nom',
    optional: 'Facultatif',
    busy: 'Un instant…',
    joinRoom: 'Rejoindre le salon',
    create: 'Créer un salon',
    other: 'Aller dans un autre salon',
    friend: 'Ou rejoins le salon d’un ami',
    code: 'Code du salon',
    join: 'Entrer',
  },
  lobby: {
    title: 'Ton salon',
    leave: 'Quitter le salon',
    spokenCode: (code) => `Code du salon\u00a0: ${code}`,
    invite: 'Inviter',
    inviteText: (code) =>
      `Joue à ${APP_NAME} en ligne avec moi. Le salon est ${code}.`,
    host: 'Hôte',
    away: 'Hors ligne',
    free: 'Libre, ou un bot',
    hostAway: (name) =>
      `${name} n’est plus en ligne\u00a0: c’est toi l’hôte maintenant.`,
    hostLeft: (name) =>
      `${name} a quitté le salon\u00a0: c’est toi l’hôte maintenant.`,
    needMore: 'La partie pourra commencer dès que quelqu’un te rejoindra.',
    whenReady: 'Commence quand tu veux.',
    startOrWait: 'Commence maintenant, ou attends d’autres joueurs.',
    everyone: 'Tout le monde est là.',
    waitingFor: (name) => `On attend que ${name} lance la partie.`,
    waitingForHost: 'On attend que l’hôte lance la partie.',
    start: 'Lancer la partie',
    change: {
      title: 'Changer de salon\u00a0?',
      message: (to, from) =>
        `On t’invite dans le salon ${to}. Ta place dans le salon ${from} sera libérée.`,
      confirm: 'Changer',
    },
    leaveModal: {
      title: 'Quitter le salon\u00a0?',
      message: (code) =>
        `Ta place sera libérée. Pour revenir, le code est ${code}.`,
      confirm: 'Quitter',
    },
  },

  help: {
    goal: 'Pose le plus possible de tes 21 pièces sur le plateau. Chacun joue à son tour, dans cet ordre\u00a0: bleu, jaune, rouge, vert.',
    shapes:
      'Chaque couleur a aussi un symbole sur ses carrés, pour les distinguer sans la couleur\u00a0: bleu ●, jaune ▲, rouge ✕, vert ◆.',
    corner: {
      title: '1. Pars de ton coin',
      body: 'Ta première pièce doit couvrir la case de ton coin.',
    },
    touchCorner: {
      title: '2. Tes pièces se touchent par les coins',
      body: 'Chaque nouvelle pièce doit toucher une des tiennes, coin contre coin.',
    },
    noEdge: {
      title: '3. Jamais par un côté',
      body: 'Tes pièces ne peuvent pas se toucher par un côté. Celles des autres couleurs peuvent toucher les tiennes n’importe où.',
    },
    stuckTitle: 'Quand tu ne peux plus jouer',
    stuck:
      'Si aucune pièce ne va, c’est fini pour toi et ton tour est sauté. Tu peux aussi passer, pour abandonner le reste de la partie. La partie s’arrête quand plus personne ne peut jouer.',
    scoringTitle: 'Score',
    scoring: [
      '• −1 pour chaque carré qu’il te reste',
      `• +${ALL_PIECES_BONUS} si tu poses tes 21 pièces`,
      `• +${MONOMINO_LAST_BONUS} de plus si la dernière était le carré seul`,
      'Le score le plus haut gagne.',
    ],
    controlsTitle: 'Commandes',
    controls: [
      '• Prends une pièce dans ta réserve, puis amène-la sur un des anneaux\u00a0: ce sont les coins où elle va. Touche un anneau et la pièce s’y place, tournée s’il le faut.',
      '• Pendant que les autres jouent, tu peux déjà préparer ta prochaine pièce.',
      '• Les pièces estompées ne vont plus nulle part.',
    ],
    mouse: 'Souris\u00a0:',
    mouseText: 'la pièce suit le pointeur\u00a0; clique pour la poser.',
    move: 'Déplacer',
    enter: 'Entrée',
    space: 'Espace',
    esc: 'Échap',
    putBack: 'Reposer la pièce',
    touch: 'Tactile\u00a0:',
    touchText:
      'fais glisser la pièce de ta réserve jusqu’au plateau (elle flotte au-dessus de ton doigt), ou touche l’endroit où elle doit aller. Touche la pièce pour la poser.',
  },
};

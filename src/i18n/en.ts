import { APP_NAME } from '../appInfo';
import { ALL_PIECES_BONUS, MONOMINO_LAST_BONUS } from '../state/helpers';
import type { BotLevel } from '../types';

const list = (names: string[]) =>
  names.length < 2
    ? names.join()
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
const s = (n: number, one: string, more: string) =>
  `${n} ${n === 1 ? one : more}`;
const points = (n: number) => s(n, 'point', 'points');
const squares = (n: number) => s(n, 'square', 'squares');
// Kept together (no-break spaces) where the line wraps on phones.
const pieces = (n: number) =>
  `${n}\u00a0${n === 1 ? 'piece' : 'pieces'}\u00a0left`;
const level: Record<BotLevel, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};
const bots = (n: number, l: BotLevel) =>
  `${n} ${level[l]} ${n === 1 ? 'bot' : 'bots'}`;
const NTH = ['', '1st', '2nd', '3rd', '4th'];

/**
 * Everything players read, in English: the other languages have the shape of
 * this one. Whole sentences only, never parts to be put together elsewhere,
 * as the order of the words differs. Names come in as they are shown.
 */
export const en = {
  // ---------- players ----------
  color: { blue: 'Blue', yellow: 'Yellow', red: 'Red', green: 'Green' },
  /** Someone who gave no name. */
  player: (n: number) => `Player ${n}`,
  you: 'You',
  /** Inside a list, after other words. */
  youInList: 'you',
  bot: (n: number) => `Bot ${n}`,

  // ---------- bots ----------
  bots: 'Bots',
  level,
  levelBots: (l: BotLevel) => `${level[l]} bots`,

  // ---------- home ----------
  /** The first part, then word by word. */
  tagline: ['Claim the board,', 'one', 'corner', 'at', 'a', 'time.'],
  resume: 'Resume match',
  playBots: 'Play vs 3 bots',
  playOnline: 'Play online',
  playDevice: '4 players on one device',
  howToPlay: 'How to play',
  about: 'About',
  settings: 'Settings',
  playBoard: 'Play the board',
  pauseBoard: 'Pause the board',
  shareApp: `Share ${APP_NAME}`,
  copied: 'Copied',
  cantShare: "Can't share",
  shareText: `Play ${APP_NAME} with me: fit your pieces on the board, corner to corner.`,
  newGame: {
    title: 'Start a new game?',
    message: 'It replaces your saved match once the dice roll is done.',
    cancel: 'Keep my match',
    confirm: 'New game',
  },
  /** The match Resume opens. */
  summary: {
    shared: (players: number, name: string) =>
      `${players} players, ${name}’s turn`,
    theirs: (color: string, left: number) =>
      `${color}’s turn, you have ${pieces(left)}`,
    yours: (color: string, left: number) =>
      `Your turn (${color}), ${pieces(left)}`,
  },
  players: {
    title: 'Who’s playing?',
    intro: 'Names are optional. The dice decide who plays which color.',
    nameOf: (n: number) => `Name of player ${n}`,
    replaces: 'This replaces your saved match once the dice roll is done.',
    start: 'Go to the dice',
  },
  aboutModal: {
    title: `About ${APP_NAME}`,
    version: (v: string) => `Version ${v}`,
    whatsNew: 'What’s new',
    feedback: 'Send feedback',
    privacy: 'Privacy policy',
    terms: 'Terms of service',
  },

  // ---------- settings ----------
  close: 'Close',
  sound: 'Sound',
  vibration: 'Vibration',
  language: 'Language',

  // ---------- dice ----------
  dice: {
    whoFirst: 'Who goes first?',
    rollDice: 'Roll the dice',
    rollDie: 'Roll the die',
    rollAgain: 'Roll again',
    start: 'Start game',
    rule: 'The highest plays Blue and goes first, then Yellow, Red and Green.',
    firstIs: (name: string, color: string) => `${name} goes first, as ${color}`,
    thenOthers: (names: string[]) => `Then ${list(names)}.`,
    youGo: (place: number, color: string) =>
      `You go ${place === 1 ? 'first' : NTH[place]}, as ${color}`,
    yourCorner: (place: number) =>
      `You start in the ${['top left', 'top right', 'bottom right', 'bottom left'][place - 1]} corner.`,
    startsSoon: 'The match starts in a moment.',
    lost: 'Connection lost',
    lostLine: 'Trying again. Your seat is kept.',
    rolling: 'Rolling…',
    isRolling: (name: string) => `${name} rolls…`,
    rollsAgain: (name: string) => `${name} rolls again`,
    rollsNext: (name: string) => `${name} rolls next`,
    /** `others` are those level with `name`; "you" may be one of them. */
    tiedWith: (value: number, name: string, others: string[]) =>
      `Tied on ${value} with ${list(others)}. The higher one goes ahead.`,
    youTied: (others: string[]) => `You tied with ${list(others)}`,
    youTiedLine: (value: number) =>
      `You each rolled a ${value}. Roll again: the higher one goes ahead.`,
    nameAgain: (name: string) => `${name}, roll again`,
    /** To `name`, who has the device now. */
    nameAgainLine: (value: number, name: string, others: string[]) =>
      `You tied on ${value} with ${list(others)}. The higher one goes ahead.`,
    yourRoll: 'Roll for your turn',
    nameRoll: (name: string) => `${name}, your roll`,
    botsTied: (names: string[]) => `${list(names)} tied`,
    botsTiedLine: 'They roll again.',
    youRolled: (value: number) => `You rolled a ${value}`,
    nameRolled: (name: string, value: number) => `${name} rolled a ${value}`,
    rolled: (values: number[]) => `Rolled ${values.join(', ')}`,
    /** Colour and place, under a die. */
    plays: (color: string, place: number) => `${color}, ${NTH[place]}`,
    spokenRolls: (values: number[]) => `rolled ${values.join(', then ')}`,
    spokenPlays: (color: string, place: number) =>
      `plays ${color}, ${NTH[place]}`,
    backToMenu: 'Back to menu',
  },

  // ---------- match ----------
  mode: {
    vsBots: (l: BotLevel) => `You vs ${bots(3, l)}`,
    /** Under whose turn it is, in very little room. */
    vsBotsSmall: (l: BotLevel) => `You vs ${bots(3, l)}`,
    youAndBots: (l: BotLevel) => `You and ${bots(3, l)}`,
    online: (people: number, l: BotLevel) =>
      `${people} online, ${bots(4 - people, l)}`,
    allOnline: '4 players online',
    device: '4 players, one device',
  },
  finalScores: 'Final scores',
  yourTurn: 'Your turn',
  turnOf: (name: string) => `${name}’s turn`,
  lostConnection: 'Connection lost. Trying again…',
  isAway: (name: string) =>
    `${name} is away. A bot steps in if they don’t come back.`,
  hint: {
    outOthers: 'You are out. The others play on.',
    outBots: 'You are out. The bots play on.',
    click: 'Click to put it down.',
    tap: 'Tap the piece to put it down.',
    ready: 'Ready for your next turn.',
    noFit: 'It doesn’t fit there. Try one of the rings.',
    nowhere: 'It fits nowhere any more.',
    stuck: 'That piece fits nowhere any more.',
    lift: 'Lift a piece from the tray.',
    lineUp: 'You can line up your next piece now.',
  },
  putBack: 'Put it back',
  pass: 'Pass',
  passHint: 'Sit out the rest of the match',
  rotate: 'Rotate',
  flip: 'Flip',
  place: 'Place',
  skip: 'Skip to the result',
  skipping: 'Playing it out…',
  leaveMatch: 'Leave the match',
  leaveGame: 'Leave game',
  backToRoom: 'Back to the room',
  stay: 'Stay',
  leave: {
    title: 'Leave this game?',
    message: 'Your match is saved. Resume it from the home screen.',
    confirm: 'Leave game',
    onlineTitle: 'Leave this match?',
    onlineMessage:
      'A bot plays on for you, and you can’t come back to this match.',
    invitedMessage: (room: string) =>
      `You’re invited to room ${room}. If you go, a bot plays on for you, and you can’t come back to this match.`,
    onlineConfirm: 'Leave match',
  },
  passModal: {
    title: 'Pass for the rest of the game?',
    message:
      "You won't get another turn this match, and the pieces you still hold count against your score.",
    cancel: 'Keep playing',
  },
  out: {
    you: 'You’re out',
    name: (name: string) => `${name} is out`,
    left: (n: number) => `${squares(n)} left`,
  },
  plate: {
    away: 'Away',
    /** After the number of squares, where there is very little room: '' shows
     *  the number alone. */
    left: 'left',
    out: 'out',
    /** The same for screen readers. */
    spoken: (
      who: string,
      left: number,
      is: {
        bot?: boolean;
        you?: boolean;
        away?: boolean;
        out?: boolean;
        leads?: boolean;
        turn?: boolean;
      },
    ) =>
      `${who}${is.bot ? ', bot' : is.you ? ', you' : is.away ? ', away' : ''}: ` +
      `${is.out ? 'out, ' : ''}${squares(left)} left` +
      `${is.leads ? ', leading' : ''}${is.turn ? ', playing now' : ''}`,
  },
  tray: 'Your pieces',
  trayPiece: (id: string, size: number, where?: 'stuck' | 'hand') =>
    `${id} piece, ${squares(size)}${where === 'stuck' ? ', fits nowhere' : where ? ', in your hand' : ''}`,
  /** A move for screen readers, by row and column of the board's thirds. */
  move: {
    areas: [
      ['top left', 'top', 'top right'],
      ['left', 'in the middle', 'right'],
      ['bottom left', 'bottom', 'bottom right'],
    ],
    you: (n: number, area: string) => `You placed ${squares(n)}, ${area}.`,
    name: (name: string, n: number, area: string) =>
      `${name} placed ${squares(n)}, ${area}.`,
  },

  // ---------- result ----------
  result: {
    allPlaced: 'All pieces placed',
    singleLast: 'All placed, single square last',
    left: (n: number) => `${squares(n)} left`,
    /** On phones. */
    allPlacedShort: 'All placed',
    leftShort: (n: number) => `${n} left`,
    clear: (n: number) => `${points(n)} clear of the rest.`,
    behind: (n: number, names: string[]) =>
      `${points(n)} behind ${names.join(' and ')}.`,
    level: 'Nothing between you.',
    /** What the player did, told to them (`you`) and by them (`i`). */
    won: { you: 'You win!', i: 'I won' },
    tiedFirst: { you: 'You tied for first', i: 'I tied for first' },
    came: (place: number) => ({
      you: `You came ${NTH[place]}`,
      i: `I came ${NTH[place]}`,
    }),
    tiedFor: (place: number) => ({
      you: `You tied for ${NTH[place]}`,
      i: `I tied for ${NTH[place]}`,
    }),
    wins: (name: string) => `${name} wins`,
    tie: (names: string[]) => `${list(names)} tie`,
    spoken: (who: string, winner: boolean, score: string, detail: string) =>
      `${who}: ${winner ? 'winner, ' : ''}${score}, ${detail}`,
    newBest: (l: BotLevel, before: string) =>
      `Your new best against ${level[l]} bots, up from ${before}.`,
    best: (l: BotLevel, score: string) =>
      `Your best against ${level[l]} bots is ${score}.`,
    /** Messages to send; `did` is a title above. */
    shareScores: (did: string, online: boolean, scores: string) =>
      `${did} at ${APP_NAME}${online ? ' online' : ''}! ${scores}.`,
    shareBots: (did: string, l: BotLevel, score: string) =>
      `${did} at ${APP_NAME} against ${bots(3, l)}, with a score of ${score}. Can you do better?`,
    everyoneLeft: 'Everyone else has left the room.',
    newHost: 'You’re the host now: start a rematch when you’re ready.',
    hostCan: (host: string) => `${host} can start a rematch.`,
    rematch: 'Rematch',
    share: 'Share result',
    home: 'Home',
    room: 'Room',
  },

  // ---------- online ----------
  door: {
    problems: {
      offline:
        'Can’t reach the game server. Check your connection, then try again.',
      'too-many':
        'Too many tries from your network. Wait a minute, then try again.',
      'no-room': 'That room doesn’t exist, or it has closed. Check the code.',
      full: 'That room is full.',
      started: 'The match in that room has already started.',
      'old-version': `Update ${APP_NAME} to play online.`,
      replaced: 'You opened this room in another place, so it closed here.',
    },
    badCode: (length: number) => `A room code has ${length} letters or digits.`,
    /** The room's code goes between the two. */
    invited: ['You’re invited to room ', '.'],
    yourName: 'Your name',
    optional: 'Optional',
    busy: 'One moment…',
    joinRoom: 'Join the room',
    create: 'Create a room',
    other: 'Go to another room',
    friend: 'Or join a friend’s room',
    code: 'Room code',
    join: 'Join',
  },
  lobby: {
    title: 'Your room',
    leave: 'Leave the room',
    spokenCode: (code: string) => `Room code: ${code}`,
    invite: 'Invite',
    inviteText: (code: string) =>
      `Play ${APP_NAME} with me online. The room is ${code}.`,
    host: 'Host',
    away: 'Away',
    free: 'Free, or a bot',
    hostAway: (name: string) => `${name} is away, so you’re the host now.`,
    hostLeft: (name: string) => `${name} has left, so you’re the host now.`,
    needMore: 'The match can start once someone joins.',
    whenReady: 'Start when you’re ready.',
    startOrWait: 'Start now, or wait for more people.',
    everyone: 'Everyone is here.',
    waitingFor: (name: string) => `Waiting for ${name} to start.`,
    waitingForHost: 'Waiting for the host to start.',
    start: 'Start the match',
    change: {
      title: 'Change rooms?',
      message: (to: string, from: string) =>
        `You’re invited to room ${to}. Your seat in room ${from} becomes free.`,
      confirm: 'Change',
    },
    leaveModal: {
      title: 'Leave the room?',
      message: (code: string) =>
        `Your seat becomes free. The code to come back is ${code}.`,
      confirm: 'Leave',
    },
  },

  // ---------- how to play ----------
  help: {
    goal: 'Place as many of your 21 pieces on the board as you can. Players take turns in order: blue, yellow, red, green.',
    shapes:
      'Each color also has a shape on its squares, so you can tell them apart without color: blue ●, yellow ▲, red ✕, green ◆.',
    corner: {
      title: '1. Start in your corner',
      body: 'Your first piece must cover your corner square.',
    },
    touchCorner: {
      title: '2. Touch your own pieces only at corners',
      body: 'Every later piece must touch one of your pieces corner to corner.',
    },
    noEdge: {
      title: '3. Never along an edge',
      body: 'Your pieces may not share an edge with each other. Other colors can touch yours anywhere.',
    },
    stuckTitle: 'When you can’t move',
    stuck:
      'If no piece fits, you are out and your turn is skipped. You can also pass to give up the rest of the game. The game ends when nobody can move.',
    scoringTitle: 'Scoring',
    scoring: [
      '• −1 for every square you still hold',
      `• +${ALL_PIECES_BONUS} for placing all 21 pieces`,
      `• +${MONOMINO_LAST_BONUS} more if your last piece was the single square`,
      'Highest score wins.',
    ],
    controlsTitle: 'Controls',
    controls: [
      '• Lift a piece from the tray, then move it onto one of the rings: those are the corners where it fits. Tap a ring and the piece goes there, turned if it has to be.',
      '• While the others play, you can already line up your next piece.',
      '• Faded pieces fit nowhere any more.',
    ],
    mouse: 'Mouse:',
    mouseText: 'the piece follows the pointer; click to put it down.',
    move: 'Move',
    /** The keys as they are marked. */
    enter: 'Enter',
    space: 'Space',
    esc: 'Esc',
    putBack: 'Put the piece back',
    touch: 'Touch:',
    touchText:
      'drag the piece out of the tray and over the board (it floats above your finger), or tap where it should go. Tap the piece to put it down.',
  },
};

export type Strings = typeof en;

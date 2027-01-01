import { APP_NAME } from '../appInfo';
import { ALL_PIECES_BONUS, MONOMINO_LAST_BONUS } from '../state/helpers';
import type { BotLevel } from '../types';
import type { Strings } from './en';

// For Spain and Latin America alike: "tú", never "vosotros" nor "vos", and
// nothing agrees with the gender of the player, who may be anyone.
const list = (names: string[]) => {
  if (names.length < 2) return names.join();
  const last = names[names.length - 1];
  // "y" becomes "e" before the sound of an i, but not before "hie".
  const and = /^(?:[ií]|h[ií](?!e))/i.test(last) ? 'e' : 'y';
  return `${names.slice(0, -1).join(', ')} ${and} ${last}`;
};
const s = (n: number, one: string, more: string) =>
  `${n} ${n === 1 ? one : more}`;
const points = (n: number) => s(n, 'punto', 'puntos');
const squares = (n: number) => s(n, 'cuadrado', 'cuadrados');
const left = (n: number) => s(n, 'cuadrado restante', 'cuadrados restantes');
const pieces = (n: number) => `${n}\u00a0${n === 1 ? 'pieza' : 'piezas'}`;
const level: Record<BotLevel, string> = {
  easy: 'Fácil',
  normal: 'Normal',
  hard: 'Difícil',
};
const LEVEL_BOTS: Record<BotLevel, [string, string]> = {
  easy: ['bot fácil', 'bots fáciles'],
  normal: ['bot normal', 'bots normales'],
  hard: ['bot difícil', 'bots difíciles'],
};
const bots = (n: number, l: BotLevel) => s(n, ...LEVEL_BOTS[l]);
/** Before "puesto". */
const nth = (place: number) => `${place}.${place === 3 ? 'er' : 'º'}`;

export const es: Strings = {
  color: { blue: 'Azul', yellow: 'Amarillo', red: 'Rojo', green: 'Verde' },
  player: (n) => `Jugador ${n}`,
  you: 'Tú',
  youInList: 'tú',
  bot: (n) => `Bot ${n}`,

  bots: 'Bots',
  level,
  levelBots: (l) => {
    const words = LEVEL_BOTS[l][1];
    return words[0].toUpperCase() + words.slice(1);
  },

  tagline: ['Domina el tablero,', 'esquina', 'a', 'esquina.'],
  resume: 'Continuar',
  playBots: 'Jugar contra 3 bots',
  playOnline: 'Jugar en línea',
  playDevice: '4 jugadores en un dispositivo',
  howToPlay: 'Cómo jugar',
  about: 'Acerca de',
  settings: 'Ajustes',
  playBoard: 'Animar el tablero',
  pauseBoard: 'Pausar el tablero',
  shareApp: `Compartir ${APP_NAME}`,
  copied: 'Copiado',
  cantShare: 'No se pudo compartir',
  shareText: `Juega a ${APP_NAME} conmigo: coloca tus piezas en el tablero, esquina con esquina.`,
  newGame: {
    title: '¿Empezar una partida nueva?',
    message:
      'Reemplazará tu partida guardada cuando se hayan tirado los dados.',
    cancel: 'Conservar la mía',
    confirm: 'Partida nueva',
  },
  summary: {
    shared: (players, name) => `${players} jugadores, turno de ${name}`,
    theirs: (color, n) =>
      `Turno de ${color}, te ${n === 1 ? 'queda' : 'quedan'} ${pieces(n)}`,
    yours: (color, n) =>
      `Tu turno (${color}), te ${n === 1 ? 'queda' : 'quedan'} ${pieces(n)}`,
  },
  players: {
    title: '¿Quién juega?',
    intro:
      'Los nombres son opcionales. Los dados deciden el color de cada quien.',
    nameOf: (n) => `Nombre del jugador ${n}`,
    replaces:
      'Esta partida reemplazará la guardada cuando se hayan tirado los dados.',
    start: 'Ir a los dados',
  },
  aboutModal: {
    title: `Acerca de ${APP_NAME}`,
    version: (v) => `Versión ${v}`,
    whatsNew: 'Novedades',
    feedback: 'Enviar comentarios',
    privacy: 'Política de privacidad',
    terms: 'Términos del servicio',
  },

  close: 'Cerrar',
  sound: 'Sonido',
  vibration: 'Vibración',
  language: 'Idioma',

  dice: {
    whoFirst: '¿Quién empieza?',
    rollDice: 'Tirar los dados',
    rollDie: 'Tirar el dado',
    rollAgain: 'Tirar otra vez',
    start: 'Empezar',
    rule: 'El más alto juega con Azul y empieza; luego Amarillo, Rojo y Verde.',
    firstIs: (name, color) => `${name} empieza, con ${color}`,
    thenOthers: (names) => `Después, ${list(names)}.`,
    youGo: (place, color) =>
      place === 1
        ? `Empiezas tú, con ${color}`
        : `Tu turno es el ${place}.º, con ${color}`,
    yourCorner: (place) =>
      `Empiezas en la esquina ${['superior izquierda', 'superior derecha', 'inferior derecha', 'inferior izquierda'][place - 1]}.`,
    startsSoon: 'La partida está por empezar.',
    lost: 'Sin conexión',
    lostLine: 'Intentando de nuevo. Guardamos tu lugar.',
    rolling: 'Los dados ruedan…',
    isRolling: (name) => `${name} tira…`,
    rollsAgain: (name) => `${name} tira otra vez`,
    rollsNext: (name) => `Ahora tira ${name}`,
    tiedWith: (value, name, others) =>
      `Empate a ${value} entre ${list([name, ...others])}. El más alto va primero.`,
    youTied: (others) => `Empataste con ${list(others)}`,
    youTiedLine: (value) =>
      `Empate a ${value}. Tira otra vez: el más alto va primero.`,
    nameAgain: (name) => `${name}, tira otra vez`,
    nameAgainLine: (value, _name, others) =>
      `Empataste a ${value} con ${list(others)}. El más alto va primero.`,
    yourRoll: 'Tira tu dado',
    nameRoll: (name) => `${name}, te toca tirar`,
    botsTied: (names) => `${list(names)} empatan`,
    botsTiedLine: 'Tiran otra vez.',
    youRolled: (value) => `Sacaste un ${value}`,
    nameRolled: (name, value) => `${name} sacó un ${value}`,
    rolled: (values) => `Sacó ${values.join(', ')}`,
    plays: (color, place) => `${color}, ${place}.º`,
    spokenRolls: (values) => `resultado ${values.join(', luego ')}`,
    spokenPlays: (color, place) => `juega con ${color}, ${place}.º`,
    backToMenu: 'Volver al menú',
  },

  mode: {
    vsBots: (l) => `Tú contra ${bots(3, l)}`,
    vsBotsSmall: (l) => bots(3, l),
    youAndBots: (l) => `Tú y ${bots(3, l)}`,
    online: (people, l) => `${people} en línea, ${bots(4 - people, l)}`,
    allOnline: '4 jugadores en línea',
    device: '4 en un dispositivo',
  },
  finalScores: 'Resultado final',
  yourTurn: 'Tu turno',
  turnOf: (name) => `Turno de ${name}`,
  lostConnection: 'Sin conexión. Intentando de nuevo…',
  isAway: (name) => `${name} perdió la conexión. Si no vuelve, jugará un bot.`,
  hint: {
    outOthers: 'Ya no puedes jugar. Los demás siguen.',
    outBots: 'Ya no puedes jugar. Los bots siguen.',
    click: 'Haz clic para colocarla.',
    tap: 'Toca la pieza para colocarla.',
    ready: 'Lista para tu próximo turno.',
    noFit: 'Ahí no cabe. Prueba en uno de los anillos.',
    nowhere: 'Ya no cabe en ningún lugar.',
    stuck: 'Esa pieza ya no cabe en ningún lugar.',
    lift: 'Toma una pieza de la bandeja.',
    lineUp: 'Ya puedes preparar tu próxima pieza.',
  },
  putBack: 'Devolverla',
  pass: 'Pasar',
  passHint: 'No jugar más en esta partida',
  rotate: 'Girar',
  flip: 'Voltear',
  place: 'Colocar',
  skip: 'Ver el resultado',
  skipping: 'Terminando la partida…',
  leaveMatch: 'Salir de la partida',
  leaveGame: 'Salir de la partida',
  backToRoom: 'Volver a la sala',
  stay: 'Quedarme',
  leave: {
    title: '¿Salir de la partida?',
    message: 'Tu partida está guardada. Puedes continuarla desde el inicio.',
    confirm: 'Salir',
    onlineTitle: '¿Salir de la partida?',
    onlineMessage: 'Un bot jugará por ti, y no podrás volver a esta partida.',
    invitedMessage: (room) =>
      `Te invitaron a la sala ${room}. Si vas, un bot jugará por ti, y no podrás volver a esta partida.`,
    onlineConfirm: 'Salir',
  },
  passModal: {
    title: '¿Pasar hasta el final?',
    message:
      'No tendrás más turnos en esta partida, y las piezas que te quedan restarán puntos.',
    cancel: 'Seguir jugando',
  },
  out: {
    you: 'Ya no puedes jugar',
    name: (name) => `${name} queda fuera`,
    left,
  },
  plate: {
    away: 'Ausente',
    left: '',
    out: 'fin',
    spoken: (who, n, is) =>
      `${who}${is.bot ? ', bot' : is.you ? ', tú' : is.away ? ', sin conexión' : ''}: ` +
      `${is.out ? 'fuera, ' : ''}${left(n)}` +
      `${is.leads ? ', en cabeza' : ''}${is.turn ? ', jugando ahora' : ''}`,
  },
  tray: 'Tus piezas',
  trayPiece: (id, size, where) =>
    `Pieza ${id}, ${squares(size)}${where === 'stuck' ? ', no cabe en ningún lugar' : where ? ', en tu mano' : ''}`,
  move: {
    areas: [
      ['arriba a la izquierda', 'arriba', 'arriba a la derecha'],
      ['a la izquierda', 'en el centro', 'a la derecha'],
      ['abajo a la izquierda', 'abajo', 'abajo a la derecha'],
    ],
    you: (n, area) => `Colocaste ${squares(n)}, ${area}.`,
    name: (name, n, area) => `${name} colocó ${squares(n)}, ${area}.`,
  },

  result: {
    allPlaced: 'Todas las piezas colocadas',
    singleLast: 'Todo colocado, el cuadrado suelto al final',
    left,
    allPlacedShort: 'Sin sobras',
    leftShort: (n) => `${n} rest.`,
    clear: (n) => `${points(n)} de ventaja sobre el resto.`,
    behind: (n, names) => `A ${points(n)} de ${list(names)}.`,
    level: 'Nada los separa.',
    won: { you: '¡Ganaste!', i: 'Gané' },
    tiedFirst: { you: 'Victoria compartida', i: 'Empaté en primer lugar' },
    came: (place) => ({
      you: `${nth(place)} puesto`,
      i: `Quedé en el puesto ${place}`,
    }),
    tiedFor: (place) => ({
      you: `Empate en ${nth(place)} puesto`,
      i: `Empaté en el puesto ${place}`,
    }),
    wins: (name) => `Gana ${name}`,
    tie: (names) => `Empate entre ${list(names)}`,
    spoken: (who, winner, score, detail) =>
      `${who}: ${winner ? 'victoria, ' : ''}${score}, ${detail}`,
    newBest: (l, before) =>
      `Nuevo récord contra ${LEVEL_BOTS[l][1]}; el anterior era ${before}.`,
    best: (l, score) => `Tu récord contra ${LEVEL_BOTS[l][1]} es ${score}.`,
    shareScores: (did, online, scores) =>
      `¡${did} en ${APP_NAME}${online ? ' en línea' : ''}! ${scores}.`,
    shareBots: (did, l, score) =>
      `${did} en ${APP_NAME} contra ${bots(3, l)}, con ${score} de puntuación. ¿Puedes superarlo?`,
    everyoneLeft: 'Ya no queda nadie más en la sala.',
    newHost: 'Ahora diriges la sala: empieza la revancha cuando quieras.',
    hostCan: (host) => `${host} puede empezar la revancha.`,
    rematch: 'Revancha',
    share: 'Compartir el resultado',
    home: 'Inicio',
    room: 'Sala',
  },

  door: {
    problems: {
      offline:
        'El servidor del juego no responde. Revisa tu conexión e inténtalo de nuevo.',
      'too-many':
        'Demasiados intentos desde tu red. Espera un minuto e inténtalo de nuevo.',
      'no-room': 'Esa sala no existe o ya se cerró. Revisa el código.',
      full: 'Esa sala está llena.',
      started: 'La partida de esa sala ya empezó.',
      'old-version': `Actualiza ${APP_NAME} para jugar en línea.`,
      replaced: 'Abriste esta sala en otro lugar, así que se cerró aquí.',
    },
    badCode: (length) =>
      `El código de una sala tiene ${length} letras o números.`,
    invited: ['Te invitaron a la sala ', '.'],
    yourName: 'Tu nombre',
    optional: 'Opcional',
    busy: 'Un momento…',
    joinRoom: 'Entrar en la sala',
    create: 'Crear una sala',
    other: 'Ir a otra sala',
    friend: 'O entra en la sala de alguien',
    code: 'Código',
    join: 'Entrar',
  },
  lobby: {
    title: 'Tu sala',
    leave: 'Salir de la sala',
    spokenCode: (code) => `Código de la sala: ${code}`,
    invite: 'Invitar',
    inviteText: (code) =>
      `Juega a ${APP_NAME} en línea conmigo. La sala es ${code}.`,
    host: 'Dirige',
    away: 'Sin conexión',
    free: 'Libre, o un bot',
    hostAway: (name) =>
      `${name} perdió la conexión, así que ahora diriges la sala.`,
    hostLeft: (name) => `${name} salió, así que ahora diriges la sala.`,
    needMore: 'La partida podrá empezar cuando entre alguien más.',
    whenReady: 'Empieza cuando quieras.',
    startOrWait: 'Empieza ya o espera a más gente.',
    everyone: 'Ya no falta nadie.',
    waitingFor: (name) => `Esperando a que ${name} empiece la partida.`,
    waitingForHost: 'Esperando a que empiece la partida.',
    start: 'Empezar la partida',
    change: {
      title: '¿Cambiar de sala?',
      message: (to, from) =>
        `Te invitaron a la sala ${to}. Tu lugar en la sala ${from} quedará libre.`,
      confirm: 'Cambiar',
    },
    leaveModal: {
      title: '¿Salir de la sala?',
      message: (code) =>
        `Tu lugar quedará libre. El código para volver es ${code}.`,
      confirm: 'Salir',
    },
  },

  help: {
    goal: 'Coloca en el tablero todas las que puedas de tus 21 piezas. Se juega por turnos, en este orden: azul, amarillo, rojo, verde.',
    shapes:
      'Cada color tiene también un símbolo en sus cuadrados, para distinguirlos sin el color: azul ●, amarillo ▲, rojo ✕, verde ◆.',
    corner: {
      title: '1. Empieza en tu esquina',
      body: 'Tu primera pieza debe cubrir la casilla de tu esquina.',
    },
    touchCorner: {
      title: '2. Tus piezas se tocan por las esquinas',
      body: 'Cada pieza nueva debe tocar una de las tuyas, esquina con esquina.',
    },
    noEdge: {
      title: '3. Nunca por un lado',
      body: 'Tus piezas no pueden tocarse por un lado. Las de otros colores pueden tocar las tuyas por donde sea.',
    },
    stuckTitle: 'Cuando no puedes jugar',
    stuck:
      'Si no cabe ninguna pieza, quedas fuera y se salta tu turno. También puedes pasar, para abandonar el resto de la partida. La partida termina cuando nadie puede jugar.',
    scoringTitle: 'Puntuación',
    scoring: [
      '• −1 por cada cuadrado que te quede',
      `• +${ALL_PIECES_BONUS} por colocar las 21 piezas`,
      `• +${MONOMINO_LAST_BONUS} más si la última fue el cuadrado suelto`,
      'Gana la puntuación más alta.',
    ],
    controlsTitle: 'Controles',
    controls: [
      '• Toma una pieza de la bandeja y llévala a uno de los anillos: son las esquinas donde cabe. Toca un anillo y la pieza irá allí, girada si hace falta.',
      '• Mientras juegan los demás, ya puedes preparar tu próxima pieza.',
      '• Las piezas atenuadas ya no caben en ningún lugar.',
    ],
    mouse: 'Ratón:',
    mouseText: 'la pieza sigue el puntero; haz clic para colocarla.',
    move: 'Mover',
    enter: 'Intro',
    space: 'Espacio',
    esc: 'Esc',
    putBack: 'Devolver la pieza',
    touch: 'Pantalla táctil:',
    touchText:
      'arrastra la pieza desde la bandeja hasta el tablero (flota por encima de tu dedo) o toca el lugar adonde debe ir. Toca la pieza para colocarla.',
  },
};

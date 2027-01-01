import { APP_NAME } from '../appInfo';
import { ALL_PIECES_BONUS, MONOMINO_LAST_BONUS } from '../state/helpers';
import type { BotLevel } from '../types';
import type { Strings } from './en';

// Brazilian Portuguese, with "você". Nothing agrees with the gender of the
// player, who may be anyone.
const list = (names: string[]) =>
  names.length < 2
    ? names.join()
    : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
// Portuguese counts 0 as singular.
const s = (n: number, one: string, more: string) =>
  `${n} ${n < 2 ? one : more}`;
const points = (n: number) => s(n, 'ponto', 'pontos');
const squares = (n: number) => s(n, 'quadrado', 'quadrados');
const left = (n: number) => s(n, 'quadrado restante', 'quadrados restantes');
const pieces = (n: number) => `${n}\u00a0${n < 2 ? 'peça' : 'peças'}`;
const level: Record<BotLevel, string> = {
  easy: 'Fácil',
  normal: 'Normal',
  hard: 'Difícil',
};
const LEVEL_BOTS: Record<BotLevel, [string, string]> = {
  easy: ['bot fácil', 'bots fáceis'],
  normal: ['bot normal', 'bots normais'],
  hard: ['bot difícil', 'bots difíceis'],
};
const bots = (n: number, l: BotLevel) => s(n, ...LEVEL_BOTS[l]);

export const pt: Strings = {
  color: { blue: 'Azul', yellow: 'Amarelo', red: 'Vermelho', green: 'Verde' },
  player: (n) => `Jogador ${n}`,
  you: 'Você',
  youInList: 'você',
  bot: (n) => `Bot ${n}`,

  bots: 'Bots',
  level,
  levelBots: (l) => {
    const words = LEVEL_BOTS[l][1];
    return words[0].toUpperCase() + words.slice(1);
  },

  tagline: ['Conquiste o tabuleiro,', 'canto', 'a', 'canto.'],
  resume: 'Continuar',
  playBots: 'Jogar contra 3 bots',
  playOnline: 'Jogar online',
  playDevice: '4 jogadores em um aparelho',
  howToPlay: 'Como jogar',
  about: 'Sobre',
  settings: 'Ajustes',
  playBoard: 'Animar o tabuleiro',
  pauseBoard: 'Pausar o tabuleiro',
  shareApp: `Compartilhar ${APP_NAME}`,
  copied: 'Copiado',
  cantShare: 'Não deu para compartilhar',
  shareText: `Jogue ${APP_NAME} comigo: encaixe suas peças no tabuleiro, canto com canto.`,
  newGame: {
    title: 'Começar uma nova partida?',
    message:
      'Ela vai substituir sua partida salva assim que os dados forem lançados.',
    cancel: 'Manter a minha',
    confirm: 'Nova partida',
  },
  summary: {
    shared: (players, name) => `${players} jogadores, vez de ${name}`,
    theirs: (color, n) => `Vez de ${color}, você tem ${pieces(n)}`,
    yours: (color, n) => `Sua vez (${color}), você tem ${pieces(n)}`,
  },
  players: {
    title: 'Quem vai jogar?',
    intro: 'Os nomes são opcionais. Os dados decidem a cor de cada um.',
    nameOf: (n) => `Nome do jogador ${n}`,
    replaces:
      'Esta partida vai substituir a que está salva assim que os dados forem lançados.',
    start: 'Ir para os dados',
  },
  aboutModal: {
    title: `Sobre o ${APP_NAME}`,
    version: (v) => `Versão ${v}`,
    whatsNew: 'Novidades',
    feedback: 'Enviar comentários',
    privacy: 'Política de privacidade',
    terms: 'Termos de serviço',
  },

  close: 'Fechar',
  sound: 'Som',
  vibration: 'Vibração',
  language: 'Idioma',

  dice: {
    whoFirst: 'Quem começa?',
    rollDice: 'Lançar os dados',
    rollDie: 'Lançar o dado',
    rollAgain: 'Lançar de novo',
    start: 'Começar',
    rule: 'O maior joga com Azul e começa; depois Amarelo, Vermelho e Verde.',
    firstIs: (name, color) => `${name} começa, com ${color}`,
    thenOthers: (names) => `Depois, ${list(names)}.`,
    youGo: (place, color) =>
      place === 1
        ? `Você começa, com ${color}`
        : `Você joga em ${place}º, com ${color}`,
    yourCorner: (place) =>
      `Você começa no canto ${['superior esquerdo', 'superior direito', 'inferior direito', 'inferior esquerdo'][place - 1]}.`,
    startsSoon: 'A partida já vai começar.',
    lost: 'Sem conexão',
    lostLine: 'Tentando de novo. Seu lugar está guardado.',
    rolling: 'Os dados estão rolando…',
    isRolling: (name) => `${name} lança o dado…`,
    rollsAgain: (name) => `${name} lança de novo`,
    rollsNext: (name) => `Agora é ${name} que lança`,
    tiedWith: (value, _name, others) =>
      `Empate em ${value} com ${list(others)}. O maior vai na frente.`,
    youTied: (others) => `Você empatou com ${list(others)}`,
    youTiedLine: (value) =>
      `Todos tiraram ${value}. Lance de novo: o maior vai na frente.`,
    nameAgain: (name) => `${name}, lance de novo`,
    nameAgainLine: (value, _name, others) =>
      `Você empatou em ${value} com ${list(others)}. O maior vai na frente.`,
    yourRoll: 'Lance o seu dado',
    nameRoll: (name) => `${name}, é a sua vez`,
    botsTied: (names) => `${list(names)} empataram`,
    botsTiedLine: 'Eles lançam de novo.',
    youRolled: (value) => `Você tirou ${value}`,
    nameRolled: (name, value) => `${name} tirou ${value}`,
    rolled: (values) => `Tirou ${values.join(', ')}`,
    plays: (color, place) => `${color}, ${place}º`,
    spokenRolls: (values) => `resultado ${values.join(', depois ')}`,
    spokenPlays: (color, place) => `joga com ${color}, ${place}º`,
    backToMenu: 'Voltar ao menu',
  },

  mode: {
    vsBots: (l) => `Você contra ${bots(3, l)}`,
    vsBotsSmall: (l) => bots(3, l),
    youAndBots: (l) => `Você e ${bots(3, l)}`,
    online: (people, l) => `${people} online, ${bots(4 - people, l)}`,
    allOnline: '4 jogadores online',
    device: '4 em um aparelho',
  },
  finalScores: 'Placar final',
  yourTurn: 'Sua vez',
  turnOf: (name) => `Vez de ${name}`,
  lostConnection: 'Sem conexão. Tentando de novo…',
  isAway: (name) => `${name} perdeu a conexão. Se não voltar, um bot assume.`,
  hint: {
    outOthers: 'Você está fora. Os outros continuam.',
    outBots: 'Você está fora. Os bots continuam.',
    click: 'Clique para colocar a peça.',
    tap: 'Toque na peça para colocá-la.',
    ready: 'Tudo pronto para a sua próxima vez.',
    noFit: 'Não cabe aí. Tente um dos anéis.',
    nowhere: 'Ela não cabe mais em lugar nenhum.',
    stuck: 'Essa peça não cabe mais em lugar nenhum.',
    lift: 'Pegue uma peça da bandeja.',
    lineUp: 'Você já pode preparar a próxima peça.',
  },
  putBack: 'Devolver',
  pass: 'Passar',
  passHint: 'Não jogar mais nesta partida',
  rotate: 'Girar',
  flip: 'Virar',
  place: 'Colocar',
  skip: 'Ver o resultado',
  skipping: 'Terminando a partida…',
  leaveMatch: 'Sair da partida',
  leaveGame: 'Sair da partida',
  backToRoom: 'Voltar à sala',
  stay: 'Ficar',
  leave: {
    title: 'Sair da partida?',
    message: 'Sua partida está salva. Continue pela tela inicial.',
    confirm: 'Sair',
    onlineTitle: 'Sair da partida?',
    onlineMessage:
      'Um bot vai jogar por você, e não dá para voltar a esta partida.',
    invitedMessage: (room) =>
      `Convidaram você para a sala ${room}. Se você for, um bot vai jogar no seu lugar, e não dá para voltar a esta partida.`,
    onlineConfirm: 'Sair',
  },
  passModal: {
    title: 'Passar até o fim da partida?',
    message:
      'Você não joga mais nesta partida, e as peças que sobrarem vão tirar pontos.',
    cancel: 'Continuar',
  },
  out: {
    you: 'Você está fora',
    name: (name) => `${name} está fora`,
    left,
  },
  plate: {
    away: 'Ausente',
    left: '',
    out: 'fim',
    spoken: (who, n, is) =>
      `${who}${is.bot ? ', bot' : is.you ? ', você' : is.away ? ', sem conexão' : ''}: ` +
      `${is.out ? 'fora, ' : ''}${left(n)}` +
      `${is.leads ? ', na frente' : ''}${is.turn ? ', jogando agora' : ''}`,
  },
  tray: 'Suas peças',
  trayPiece: (id, size, where) =>
    `Peça ${id}, ${squares(size)}${where === 'stuck' ? ', não cabe em lugar nenhum' : where ? ', na sua mão' : ''}`,
  move: {
    areas: [
      ['em cima à esquerda', 'em cima', 'em cima à direita'],
      ['à esquerda', 'no meio', 'à direita'],
      ['embaixo à esquerda', 'embaixo', 'embaixo à direita'],
    ],
    you: (n, area) => `Você colocou ${squares(n)}, ${area}.`,
    name: (name, n, area) => `${name} colocou ${squares(n)}, ${area}.`,
  },

  result: {
    allPlaced: 'Todas as peças colocadas',
    singleLast: 'Tudo colocado, o quadrado único por último',
    left,
    allPlacedShort: 'Zerou!',
    leftShort: (n) => `${n} rest.`,
    clear: (n) => `${points(n)} à frente dos outros.`,
    behind: (n, names) => `${points(n)} atrás de ${list(names)}.`,
    level: 'Tudo igual entre vocês.',
    won: { you: 'Você ganhou!', i: 'Ganhei' },
    tiedFirst: { you: 'Você empatou em 1º', i: 'Empatei em 1º lugar' },
    came: (place) => ({
      you: `Você ficou em ${place}º`,
      i: `Fiquei em ${place}º lugar`,
    }),
    tiedFor: (place) => ({
      you: `Você empatou em ${place}º`,
      i: `Empatei em ${place}º lugar`,
    }),
    wins: (name) => `${name} ganhou`,
    tie: (names) => `Empate entre ${list(names)}`,
    spoken: (who, winner, score, detail) =>
      `${who}: ${winner ? 'vitória, ' : ''}${score}, ${detail}`,
    newBest: (l, before) =>
      `Novo recorde contra ${LEVEL_BOTS[l][1]}; o anterior era ${before}.`,
    best: (l, score) => `Seu recorde contra ${LEVEL_BOTS[l][1]} é ${score}.`,
    shareScores: (did, online, scores) =>
      `${did} no ${APP_NAME}${online ? ' online' : ''}! ${scores}.`,
    shareBots: (did, l, score) =>
      `${did} no ${APP_NAME} contra ${bots(3, l)}, com ${score} de pontuação. Você consegue fazer melhor?`,
    everyoneLeft: 'Todos os outros saíram da sala.',
    newHost: 'Agora você comanda a sala: comece a revanche quando quiser.',
    hostCan: (host) => `${host} pode começar a revanche.`,
    rematch: 'Revanche',
    share: 'Compartilhar o resultado',
    home: 'Início',
    room: 'Sala',
  },

  door: {
    problems: {
      offline:
        'O servidor do jogo não responde. Verifique sua conexão e tente de novo.',
      'too-many':
        'Muitas tentativas na sua rede. Espere um minuto e tente de novo.',
      'no-room': 'Essa sala não existe ou já fechou. Confira o código.',
      full: 'Essa sala está cheia.',
      started: 'A partida dessa sala já começou.',
      'old-version': `Atualize o ${APP_NAME} para jogar online.`,
      replaced: 'Você abriu esta sala em outro lugar, então ela fechou aqui.',
    },
    badCode: (length) =>
      `O código de uma sala tem ${length} letras ou números.`,
    invited: ['Convidaram você para a sala ', '.'],
    yourName: 'Seu nome',
    optional: 'Opcional',
    busy: 'Um momento…',
    joinRoom: 'Entrar na sala',
    create: 'Criar uma sala',
    other: 'Ir para outra sala',
    friend: 'Ou entre na sala de alguém',
    code: 'Código',
    join: 'Entrar',
  },
  lobby: {
    title: 'Sua sala',
    leave: 'Sair da sala',
    spokenCode: (code) => `Código da sala: ${code}`,
    invite: 'Convidar',
    inviteText: (code) => `Jogue ${APP_NAME} online comigo. A sala é ${code}.`,
    host: 'Comanda',
    away: 'Sem conexão',
    free: 'Livre, ou um bot',
    hostAway: (name) =>
      `${name} perdeu a conexão, então agora você comanda a sala.`,
    hostLeft: (name) => `${name} saiu, então agora você comanda a sala.`,
    needMore: 'A partida pode começar assim que alguém entrar.',
    whenReady: 'Comece quando quiser.',
    startOrWait: 'Comece agora ou espere mais gente.',
    everyone: 'Não falta ninguém.',
    waitingFor: (name) => `Esperando ${name} começar a partida.`,
    waitingForHost: 'Esperando a partida começar.',
    start: 'Começar a partida',
    change: {
      title: 'Trocar de sala?',
      message: (to, from) =>
        `Convidaram você para a sala ${to}. Seu lugar na sala ${from} vai ficar livre.`,
      confirm: 'Trocar',
    },
    leaveModal: {
      title: 'Sair da sala?',
      message: (code) =>
        `Seu lugar vai ficar livre. O código para voltar é ${code}.`,
      confirm: 'Sair',
    },
  },

  help: {
    goal: 'Coloque no tabuleiro o máximo que puder das suas 21 peças. Cada um joga na sua vez, nesta ordem: azul, amarelo, vermelho, verde.',
    shapes:
      'Cada cor também tem um símbolo nos seus quadrados, para diferenciá-las sem a cor: azul ●, amarelo ▲, vermelho ✕, verde ◆.',
    corner: {
      title: '1. Comece no seu canto',
      body: 'Sua primeira peça precisa cobrir a casa do seu canto.',
    },
    touchCorner: {
      title: '2. Suas peças se tocam pelos cantos',
      body: 'Cada nova peça precisa tocar uma das suas, canto com canto.',
    },
    noEdge: {
      title: '3. Nunca por um lado',
      body: 'Suas peças não podem se tocar por um lado. As de outras cores podem tocar as suas em qualquer ponto.',
    },
    stuckTitle: 'Quando não dá para jogar',
    stuck:
      'Se nenhuma peça couber, você está fora e sua vez é pulada. Você também pode passar, para desistir do resto da partida. A partida termina quando ninguém mais pode jogar.',
    scoringTitle: 'Pontuação',
    scoring: [
      '• −1 para cada quadrado que sobrar com você',
      `• +${ALL_PIECES_BONUS} por colocar as 21 peças`,
      `• +${MONOMINO_LAST_BONUS} a mais se a última foi o quadrado único`,
      'Ganha a maior pontuação.',
    ],
    controlsTitle: 'Controles',
    controls: [
      '• Pegue uma peça da bandeja e leve-a até um dos anéis: são os cantos onde ela cabe. Toque em um anel e a peça vai para lá, girada se for preciso.',
      '• Enquanto os outros jogam, você já pode preparar a próxima peça.',
      '• As peças apagadas não cabem mais em lugar nenhum.',
    ],
    mouse: 'Mouse:',
    mouseText: 'a peça segue o ponteiro; clique para colocá-la.',
    move: 'Mover',
    enter: 'Enter',
    space: 'Espaço',
    esc: 'Esc',
    putBack: 'Devolver a peça',
    touch: 'Toque:',
    touchText:
      'arraste a peça da bandeja até o tabuleiro (ela flutua acima do seu dedo) ou toque no lugar aonde ela deve ir. Toque na peça para colocá-la.',
  },
};

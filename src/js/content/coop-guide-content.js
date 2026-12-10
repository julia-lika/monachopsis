// Textos do tutorial do duo: as placas de instruções na parede (que antes
// ficavam como arquivos no notebook do lobby) e as legendas contextuais da
// parte de baixo da tela (coop-tutorial.js). Formato das legendas:
// "TÍTULO — frase" (canvas-text.js, style: subtitle).

// Painéis do operador na parede, no estilo dos arquivos do explorador (texto
// verde à esquerda, imagem à direita): o que antes o notebook dele abria.
// `slot` diz em qual parede cada um fica (operator-lobby.js GUIDE_SLOTS).
const panel = (slot, title, subtitle, body, image = '') => ({
  slot, title, subtitle, body: body.join('\n'), image, width: 1.2, height: 0.82, fontSize: 30,
});
const IMG = {
  qps: 'assets/img/pc/qps.png',
  buttons: 'assets/img/pc/botoes-porta.png',
  bacteria: 'assets/img/pc/bacteria.png',
  partygoer: 'assets/img/pc/partygoer.png',
  repellent: 'assets/img/pc/repelente.png',
};
const DOOR_PANEL = panel('left', 'ARQUIVO // PORTA', 'CORREDOR', [
  'As criaturas chegam pelo corredor.',
  '',
  'O botão vermelho fecha a porta: segure 10 s e ela desiste. O branco acende a luz.',
  '',
  'Os dois gastam a energia do explorador.',
], IMG.buttons);
const PARTYGOER_PANEL = panel('right', 'ARQUIVO // PARTYGOERS', 'ENTIDADE', [
  'Altos, amarelos, com um sorriso pintado.',
  '',
  'Quando um chega na porta, as luzes piscam e o mapa fica estático.',
  '',
  'Só o repelente do explorador afasta eles de vez.',
], IMG.partygoer);
const SCREEN_PANEL = panel('nearB', 'ARQUIVO // TELÃO', 'VOCÊ GUIA', [
  'Aqui você vê o explorador. Ele não tem mapa: guie ele pela voz.',
  '',
  'Se a IA prender ele, corra até a VARREDURA.',
  '',
  'O ponto vermelho é a Bactéria. Mande ele por outro caminho.',
], IMG.bacteria);

export const OPERATOR_PANELS = {
  full: [
    panel('nearA', 'ARQUIVO // QPS', 'PRIMEIRO PASSO', [
      'Sem ele, o telão fica apagado.',
      '',
      'Pegue o chip na mesa e encoste no notebook: o mapa do explorador aparece no telão.',
    ], IMG.qps),
    SCREEN_PANEL, DOOR_PANEL, PARTYGOER_PANEL,
  ],
  // Vertical slice: o mapa já vem ligado; no lugar do QPS, o repelente.
  slice: [
    panel('nearA', 'ARQUIVO // REPELENTE', 'O FINAL', [
      'O explorador vem até você com a lata, que está na fase 3.',
      '',
      'Quando ele borrifar os partygoers, a porta abre e vocês se encontram.',
    ], IMG.repellent),
    SCREEN_PANEL, DOOR_PANEL, PARTYGOER_PANEL,
  ],
};

// Lobby do explorador (duo completo): os dois arquivos que o notebook abria
// viram placas (coop-explorer.js). No slice já são placas (slice-content.js).
export const EXPLORER_GUIDE = {
  mission: {
    title: 'EXPLORADOR // MISSÃO', subtitle: 'RESGATE',
    body: 'O operador está preso 5 níveis abaixo, cercado de partygoers. Só o repelente salva ele.\n\nA lata está na 5ª fase, e sem ela a última porta não abre.\n\nVocê não tem mapa, mas o operador tem: fale com ele o tempo todo.',
    image: 'assets/img/pc/repelente.png',
    width: 1.4, height: 0.95, fontSize: 29,
  },
  partygoers: {
    title: 'ARQUIVO // PARTYGOERS', subtitle: 'ENTIDADE',
    body: 'Altos, amarelos, com um sorriso pintado. Rondam no escuro e batem nas portas.\n\nLuz e porta de ferro seguram eles por pouco tempo. Só o repelente afasta de vez.',
    image: 'assets/img/pc/partygoer.png',
    width: 1.4, height: 0.95, fontSize: 29,
  },
};

// Tutorial do relógio e do visor, em painéis no estilo ARQUIVO // (sem imagem:
// o texto ocupa o painel todo), e a placa da saída. No duo completo ficam no
// lugar das placas das estações (acima das mesas); no slice, onde não há
// mesas, nas paredes livres (coop-explorer.js).
const PICK = 'Pegue na mesa com uma pinça (E no PC).';
const qlinkBody = (pick) => [
  'É o seu relógio: mostra quanta sanidade e energia você ainda tem. A sanidade cai quando as criaturas chegam perto.',
  '',
  `${pick ? `${pick} ` : ''}Para ver, vire o pulso esquerdo para o rosto (H no PC). O botão MIC liga e desliga sua voz para o operador (V no PC).`,
].join('\n');
const visorBody = (pick) => [
  'Com ele você enxerga as paredes roxas, que ficam abrindo e fechando. Espere abrir e passe.',
  '',
  `${pick ? `${pick} ` : ''}Para ligar, faça uma pinça na testa (Z no PC).`,
  '',
  'Ele gasta energia, e a porta do operador puxa da mesma reserva. Acabou? Uma Água de Amêndoa resolve.',
].join('\n');
const gearPanel = (title, subtitle, body) => ({ title, subtitle, body, width: 1.4, height: 0.95, fontSize: 29 });
const EXIT_PANEL = {
  title: 'SAÍDA // FASE 1', subtitle: 'PORTA',
  body: 'Por aqui você desce.\nA porta abre quando o operador\nterminar de conhecer a sala dele.',
  width: 1.35, height: 0.7, fontSize: 30,
};
EXPLORER_GUIDE.qlink = gearPanel('ARQUIVO // Q-LINK', 'O RELÓGIO', qlinkBody(PICK));
EXPLORER_GUIDE.visor = gearPanel('ARQUIVO // VISOR ZETA', 'OS ÓCULOS', visorBody(PICK));
EXPLORER_GUIDE.exit = EXIT_PANEL;
export const EXPLORER_GUIDE_SLICE = {
  qlink: gearPanel('ARQUIVO // Q-LINK', 'O RELÓGIO', qlinkBody(null)),
  visor: gearPanel('ARQUIVO // VISOR ZETA', 'OS ÓCULOS', visorBody(null)),
  exit: EXIT_PANEL,
};

// Legendas do tutorial. `vr`/`pc` trocam um pedaço conforme o modo.
export const TUTORIAL_TEXT = {
  qps: 'O QPS — Pegue o chip na mesa da parede e encoste no notebook do balcão. Isso liga o mapa do explorador no telão.',
  desk: 'MESA DO OPERADOR — O mapa mostra onde o explorador está. Ele precisa chegar até você com o repelente de sorrisos para afastar os monstros do corredor.',
  door: 'ESSA É A PORTA — Criaturas virão daqui. Quando uma chegar, as luzes piscam e o mapa fica estático.',
  panel: {
    vr: 'PAINEL DA PORTA — Encoste no VERMELHO para fechar (segure 10 s e a criatura vai embora). O BRANCO acende o corredor. Gastam energia.',
    pc: 'PAINEL DA PORTA — Olhe e aperte E. VERMELHO fecha (segure 10 s e a criatura vai embora). BRANCO acende o corredor. Gastam energia.',
  },
  scan: {
    vr: 'BOTÃO DE VARREDURA — A IA vai tentar prender o explorador. Encoste a mão aqui para liberá-lo.',
    pc: 'BOTÃO DE VARREDURA — A IA vai tentar prender o explorador. Aperte E (ou clique) aqui para liberá-lo.',
  },
  mic: 'MICROFONE — Verde: o explorador ouve você. Vermelho: mudo. Encoste, clique ou aperte V para trocar.',
  examined: 'SALA EXAMINADA — Você já conhece tudo aqui. O explorador pode sair do lobby: guie ele pela voz.',
  waitOperator: ({ done, total }) => `ESPERE O OPERADOR — Ele ainda está examinando a sala dele (${done}/${total}). A porta abre quando ele terminar.`,
  roomReady: 'PORTA LIBERADA — O operador examinou a sala dele. Pode seguir.',
  qlink: {
    vr: 'Q-LINK — Seu relógio mostra sanidade e energia. Vire o pulso esquerdo para o rosto para ver. O botão MIC liga e desliga sua voz.',
    pc: 'Q-LINK — Seu relógio mostra sanidade e energia. Aperte H para ver e V para ligar ou desligar sua voz.',
  },
  visor: {
    vr: 'VISOR ZETA — Faça a pinça na testa para ligar. Ele mostra as paredes roxas: passe quando estiverem abertas. Gasta energia.',
    pc: 'VISOR ZETA — Aperte Z para ligar. Ele mostra as paredes roxas: passe quando estiverem abertas. Gasta energia.',
  },
  exit: (ready) => (ready
    ? 'SAÍDA — Essa porta leva à primeira fase. Daqui em diante, o operador guia você pela voz.'
    : 'SAÍDA — Essa porta leva à primeira fase. Ela abre quando o operador terminar de examinar a sala dele.'),
  voice: 'RÁDIO — O operador ouve você e só ele vê o mapa. Conte o que está vendo e peça o caminho.',
};

// Objetivos do operador durante a partida (coop-tutorial.js): a mesma legenda
// verde, mas dizendo o que fazer AGORA. Cada função recebe os números do
// momento (segundos, região do mapa) e devolve o texto.
// 75 -> "1 min 15 s"; 40 -> "40 s".
function clock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  return s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`;
}
const PRESS = { vr: 'encoste a mão no botão verde', pc: 'aperte E no botão verde' };
export const OBJECTIVE_TEXT = {
  phase: ({ floor, phases }) => `FASE ${floor} DE ${phases} — Guie o explorador até a saída pelo rádio. A IA vai tentar prendê-lo: fique perto da VARREDURA.`,
  limbo: ({ left }) => `O EXPLORADOR CAIU NO LIMBO — Opia vem pelo corredor e a porta não fecha. Olhe o telão e guie-o pelo rádio até levar Waldosia à flor: restam ${left} s.`,
  monsterOpen: ({ energy }) => (energy
    ? 'PARTYGOER NO CORREDOR — Corra até o painel da porta e feche no VERMELHO, já!'
    : 'PARTYGOER NO CORREDOR — Sem energia para a porta: espere a reserva e feche no VERMELHO assim que puder.'),
  monsterHold: ({ left }) => `SEGURE A PORTA FECHADA — O partygoer vai embora em ${left} s. Não abra ainda.`,
  caged: ({ label, cooldown, vr }) => (cooldown > 0
    ? `A IA PRENDEU O EXPLORADOR EM ${label} — A varredura volta em ${cooldown} s. Espere no botão e ${PRESS[vr ? 'vr' : 'pc']} assim que puder.`
    : `A IA PRENDEU O EXPLORADOR EM ${label} — Corra até a VARREDURA no fundo da sala e ${PRESS[vr ? 'vr' : 'pc']}!`),
  cageSoon: ({ label, seconds, cooldown }) => (cooldown > 0
    ? `A IA VAI CERCAR O EXPLORADOR EM ${label} (${seconds} s) — Sem varredura agora (${cooldown} s): mande ele correr pelo rádio!`
    : `A IA VAI CERCAR O EXPLORADOR EM ${label} (${seconds} s) — Aperte a VARREDURA antes que feche!`),
  blockSoon: ({ label, seconds, cooldown }) => (cooldown > 0
    ? `A IA VAI FECHAR ${label} EM ${seconds} s — Varredura recarregando: avise o explorador pelo rádio para desviar.`
    : `A IA VAI FECHAR ${label} EM ${seconds} s — Aperte a VARREDURA ou avise o explorador pelo rádio para desviar.`),
  // A cada 20 s: quanto de sanidade ele ainda tem (e quanto tempo isso dá).
  sanityNotice: ({ sanity, left }) => `O EXPLORADOR SÓ TEM ${sanity}% DE SANIDADE — Cerca de ${clock(left)} para escapar. Guie ele até a saída.`,
  explorerSanityNotice: ({ sanity, left }) => `VOCÊ SÓ TEM ${sanity}% DE SANIDADE — Cerca de ${clock(left)} para achar a porta.`,
  lowTime: ({ left }) => `O EXPLORADOR TEM ~${left} s DE SANIDADE — Guie ele direto para a saída pelo rádio (ou até uma Água de Amêndoa).`,
  walled: ({ label }) => `A IA FECHOU ${label} — Ache outro caminho no telão e guie o explorador pelo rádio.`,
};

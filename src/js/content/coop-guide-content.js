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
  'O quadrado amarelo é a saída. O ponto vermelho é a Bactéria. Mande ele por outro caminho.',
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

// Nome curto de cada peça da sala do operador (coop-tutorial.js OPERATOR_STEPS),
// para as listas do que falta examinar.
export const EXAMINE_LABELS = {
  qps: 'QPS',
  desk: 'mesa e telão',
  door: 'porta',
  panel: 'painel da porta',
  scan: 'varredura',
  mic: 'microfone',
};

export function missingText(missing = []) {
  return missing.map((id) => EXAMINE_LABELS[id] || id).join(', ');
}

// Legendas do tutorial. `vr`/`pc` trocam um pedaço conforme o modo.
export const TUTORIAL_TEXT = {
  qps: 'O QPS — Pegue o chip na mesa e encoste no notebook. É ele que acende o mapa no telão.',
  desk: 'SUA MESA — No telão você vê onde o explorador está. Ele precisa chegar até você com o repelente para espantar os monstros do corredor.',
  door: 'A PORTA — É por aqui que as criaturas chegam. Quando uma vier, as luzes piscam e o mapa fica estático.',
  panel: {
    vr: 'O PAINEL DA PORTA — Encoste a mão no vermelho (ou faça a pinça/gatilho mirando nele) para fechar e segure 10 s: a criatura desiste. O branco acende a luz. Os dois gastam energia.',
    pc: 'O PAINEL DA PORTA — Olhe para um botão e aperte E. O vermelho fecha a porta (segure 10 s). O branco acende a luz. Os dois gastam energia.',
  },
  scan: {
    vr: 'A VARREDURA — Quando a IA prender o explorador, encoste a mão aqui para soltar ele.',
    pc: 'A VARREDURA — Quando a IA prender o explorador, aperte E (ou clique) aqui para soltar ele.',
  },
  mic: 'O MICROFONE — Verde, ele te ouve. Vermelho, você está mudo. Encoste, clique ou aperte V para trocar.',
  examined: 'TUDO CERTO — Você já conhece a sala. O explorador pode sair: agora é guiar ele pela voz.',
  waitOperator: ({ done, total, missing = [] }) => (missing.length
    ? `CALMA — O operador ainda está conhecendo a sala dele (${done}/${total}). Falta ele ver: ${missingText(missing)}. A porta abre assim que ele terminar.`
    : `CALMA — O operador ainda está conhecendo a sala dele (${done}/${total}). A porta abre assim que ele terminar.`),
  // Operador: o que ainda falta examinar (as peças pendentes têm uma seta amarela em cima).
  missing: ({ done, total, missing = [] }) => `FALTA EXAMINAR (${done}/${total}): ${missingText(missing)} — Vá até as setas amarelas. O explorador só sai do lobby depois disso.`,
  roomReady: 'PODE IR — O operador terminou. A porta está aberta.',
  qlink: {
    vr: 'SEU RELÓGIO — Vire o pulso esquerdo para o rosto para ver sua sanidade e energia. O botão MIC liga e desliga sua voz.',
    pc: 'SEU RELÓGIO — Aperte H para ver sua sanidade e energia, e V para ligar ou desligar sua voz.',
  },
  visor: {
    vr: 'O VISOR — Faça uma pinça na testa para ligar. Ele mostra as paredes roxas: espere abrir e passe. Gasta energia.',
    pc: 'O VISOR — Aperte Z para ligar. Ele mostra as paredes roxas: espere abrir e passe. Gasta energia.',
  },
  exit: (ready) => (ready
    ? 'A SAÍDA — Daqui você desce para a primeira fase. De agora em diante, o operador te guia pela voz.'
    : 'A SAÍDA — Daqui você desce. A porta abre quando o operador terminar de conhecer a sala dele.'),
  voice: 'FALE COM ELE — O operador te ouve e só ele vê o mapa. Conte o que você está vendo e peça o caminho.',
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
  phase: ({ floor, phases }) => `FASE ${floor} DE ${phases} — Leve o explorador até a saída pela voz. A IA vai tentar prender ele: fique perto da varredura.`,
  limbo: ({ left }) => `ELE CAIU NO LIMBO — A Opia está vindo e a porta não fecha. Olhe o telão e ajude ele a levar a Waldosia até a flor. Faltam ${left} s.`,
  monsterOpen: ({ energy }) => (energy
    ? 'TEM UM PARTYGOER VINDO — Corra até o painel e feche a porta no vermelho!'
    : 'TEM UM PARTYGOER VINDO — Acabou a energia. Feche a porta no vermelho assim que ela voltar.'),
  monsterHold: ({ left }) => `SEGURA A PORTA — Mais ${left} s e ele vai embora.`,
  caged: ({ label, cooldown, vr }) => (cooldown > 0
    ? `ELE FICOU PRESO EM ${label} — A varredura volta em ${cooldown} s. Espere no botão e ${PRESS[vr ? 'vr' : 'pc']}.`
    : `ELE FICOU PRESO EM ${label} — Corra até a varredura e ${PRESS[vr ? 'vr' : 'pc']}!`),
  cageSoon: ({ label, seconds, cooldown }) => (cooldown > 0
    ? `A IA VAI CERCAR ELE EM ${label} (${seconds} s) — A varredura ainda não voltou: mande ele correr!`
    : `A IA VAI CERCAR ELE EM ${label} (${seconds} s) — Aperte a varredura antes que feche!`),
  blockSoon: ({ label, seconds, cooldown }) => (cooldown > 0
    ? `UMA PAREDE VAI FECHAR EM ${label} (${seconds} s) — Avise ele para desviar.`
    : `UMA PAREDE VAI FECHAR EM ${label} (${seconds} s) — Aperte a varredura ou avise ele para desviar.`),
  // A cada 20 s: quanto de sanidade ele ainda tem (e quanto tempo isso dá).
  sanityNotice: ({ sanity, left }) => `ELE ESTÁ COM ${sanity}% DE SANIDADE — Dá uns ${clock(left)}. Leve ele até a saída.`,
  explorerSanityNotice: ({ sanity, left }) => `VOCÊ ESTÁ COM ${sanity}% DE SANIDADE — Dá uns ${clock(left)} para achar a porta.`,
  lowTime: ({ left }) => `ELE ESTÁ NO LIMITE (~${left} s) — Mande ele direto para a saída ou para uma Água de Amêndoa.`,
  walled: ({ label }) => `A IA FECHOU ${label} — Ache outro caminho no telão e avise ele.`,
};

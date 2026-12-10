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
  'Criaturas vêm pelo corredor.',
  '',
  '• VERMELHO: fecha. Segure 10 s.',
  '• BRANCO: acende a luz.',
  '• Os dois gastam energia.',
  '',
  'Painel na parede, perto da porta.',
], IMG.buttons);
const PARTYGOER_PANEL = panel('right', 'ARQUIVO // PARTYGOERS', 'ENTIDADE', [
  'Altos, amarelos, sorriso pintado.',
  '',
  '• Rondam o corredor e batem na porta.',
  '• Chegou? Luzes piscam, mapa estático.',
  '• Só o REPELENTE afasta de vez.',
], IMG.partygoer);
const SCREEN_PANEL = panel('nearB', 'ARQUIVO // TELÃO', 'VOCÊ GUIA', [
  'O mapa mostra o explorador.',
  '',
  '• Guie ele pela voz.',
  '• IA prendeu ele? Corra até a VARREDURA e aperte.',
  '• Ponto vermelho: Bactéria. Mande por outro caminho.',
], IMG.bacteria);

export const OPERATOR_PANELS = {
  full: [
    panel('nearA', 'ARQUIVO // QPS', 'PRIMEIRO PASSO', [
      'O chip liga o mapa.',
      '',
      '• Pegue o QPS na mesa.',
      '• Encoste no notebook.',
      '• O mapa do explorador aparece no telão.',
    ], IMG.qps),
    SCREEN_PANEL, DOOR_PANEL, PARTYGOER_PANEL,
  ],
  // Vertical slice: o mapa já vem ligado; no lugar do QPS, o repelente.
  slice: [
    panel('nearA', 'ARQUIVO // REPELENTE', 'O FINAL', [
      'O explorador vem até você.',
      '',
      '• Ele traz a lata pela fase 3.',
      '• Borrifa nos partygoers.',
      '• A porta abre e vocês se encontram.',
    ], IMG.repellent),
    SCREEN_PANEL, DOOR_PANEL, PARTYGOER_PANEL,
  ],
};

// Lobby do explorador (duo completo): os dois arquivos que o notebook abria
// viram placas (coop-explorer.js). No slice já são placas (slice-content.js).
export const EXPLORER_GUIDE = {
  mission: {
    title: 'EXPLORADOR // MISSÃO', subtitle: 'RESGATE',
    body: 'O operador está preso 5 níveis abaixo, cercado por PARTYGOERS.\n\n• O repelente está na 5ª fase.\n• Sem ele a última porta não abre.\n• O operador vê o mapa: fale com ele.\n\nVR: ande no lugar para andar.',
    image: 'assets/img/pc/repelente.png',
    width: 1.4, height: 0.95, fontSize: 29,
  },
  partygoers: {
    title: 'ARQUIVO // PARTYGOERS', subtitle: 'ENTIDADE',
    body: 'Altos, amarelos, sorriso pintado.\n\n• Rondam no escuro e batem nas portas.\n• Luz e porta de ferro seguram por pouco.\n• Só o REPELENTE afasta de vez.',
    image: 'assets/img/pc/partygoer.png',
    width: 1.4, height: 0.95, fontSize: 29,
  },
};

// Tutorial do relógio e do visor, em painéis no estilo ARQUIVO // (sem imagem:
// o texto ocupa o painel todo), e a placa da saída. No duo completo ficam no
// lugar das placas das estações (acima das mesas); no slice, onde não há
// mesas, nas paredes livres (coop-explorer.js).
const qlinkBody = (pick) => [
  'Seu relógio: sanidade e energia.',
  '',
  pick,
  '• VR: vire o pulso esquerdo para o rosto.',
  '• PC: aperte H.',
  '• Botão MIC no relógio: pinça (V no PC).',
  '• Sanidade cai perto das criaturas.',
].filter((line) => line !== null).join('\n');
const visorBody = (pick) => [
  'Óculos que mostram as paredes roxas.',
  '',
  pick,
  '• VR: pinça na testa. PC: Z.',
  '• Roxa oscilando: passe quando abrir.',
  '• Gasta energia (a porta do operador também).',
  '• Sem energia? Água de Amêndoa.',
].filter((line) => line !== null).join('\n');
const gearPanel = (title, subtitle, body) => ({ title, subtitle, body, width: 1.4, height: 0.95, fontSize: 29 });
const EXIT_PANEL = {
  title: 'SAÍDA // FASE 1', subtitle: 'PORTA',
  body: 'Siga por aqui.\nAbre quando o operador\nexaminar a sala dele.',
  width: 1.35, height: 0.7, fontSize: 30,
};
EXPLORER_GUIDE.qlink = gearPanel('ARQUIVO // Q-LINK', 'O RELÓGIO', qlinkBody('• Pegue na mesa: pinça (E no PC).'));
EXPLORER_GUIDE.visor = gearPanel('ARQUIVO // VISOR ZETA', 'OS ÓCULOS', visorBody('• Pegue na mesa: pinça (E no PC).'));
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

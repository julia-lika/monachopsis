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
      '• Ele traz a lata pela fase 2.',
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
  voice: 'RÁDIO — O operador ouve você e só ele vê o mapa. Conte o que está vendo e peça o caminho.',
};

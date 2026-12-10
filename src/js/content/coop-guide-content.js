// Textos do tutorial do duo: as placas de instruções na parede (que antes
// ficavam como arquivos no notebook do lobby) e as legendas contextuais da
// parte de baixo da tela (coop-tutorial.js). Formato das legendas:
// "TÍTULO — frase" (canvas-text.js, style: subtitle).

// Placa do operador, na parede ao lado do balcão (operator-lobby.js).
export const OPERATOR_GUIDE = {
  title: 'OPERADOR // COMO JOGAR', subtitle: 'INSTRUÇÕES',
  body: [
    'QPS: pegue o chip na mesa e encoste no notebook. O mapa liga no telão.',
    'TELÃO: mostra onde o explorador está. Guie ele pela voz.',
    'VARREDURA: a IA tenta prender o explorador. Aperte o botão e solte ele.',
    'PORTA: criatura no corredor? VERMELHO fecha (segure 10 s). BRANCO acende a luz. Os dois gastam energia.',
    'REPELENTE: ele traz a lata até você e espanta os partygoers do corredor.',
    'BACTÉRIA: ponto vermelho no telão. Mande ele por outro caminho.',
    '',
    'PC: WASD anda, E ou clique aperta, V liga o mic.',
    'VR: ande no lugar para andar, encoste a mão nos botões.',
  ].join('\n'),
  width: 1.8, height: 1.3, fontSize: 30,
};

// Vertical slice: o mapa já vem ligado e os comandos ficam na outra placa
// (SLICE_SIGNS.operator).
export const OPERATOR_GUIDE_SLICE = {
  title: 'OPERADOR // COMO JOGAR', subtitle: 'INSTRUÇÕES',
  body: [
    'TELÃO: o mapa do explorador já está ligado. Guie ele pela voz.',
    'LILÁS PISCANDO: uma parede vem aí. Avise ele.',
    'VARREDURA: a IA tenta prender o explorador. Corra até o botão e solte ele.',
    'PORTA: partygoer no corredor? VERMELHO fecha (segure 10 s). BRANCO acende a luz. Gastam a energia do visor dele.',
    'REPELENTE: ele traz a lata até você e espanta os partygoers.',
  ].join('\n'),
  width: 1.8, height: 1.05, fontSize: 30,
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

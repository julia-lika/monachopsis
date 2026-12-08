// Textos do VERTICAL SLICE do duo (coop-world.js SLICE): placas de comandos
// nos lobbies (explorador e operador, VR e desktop) e os arquivos do
// computador. A fase 1 é nas Poolrooms (nadar, umibozu) e a 2 nas Backrooms
// (Bactéria, repelente). Textos curtos: o slice inteiro dura ~3 minutos.
// Publicado em window.QB_SLICE_CONTENT para os componentes sem import
// (lobby-computer.js).

export const SLICE_SIGNS = {
  explorerDesktop: {
    title: 'EXPLORADOR // DESKTOP', subtitle: 'COMANDOS',
    body: 'WASD  andar\nMouse  olhar\nESPAÇO  nadar\nZ  visor\nE  pegar e beber\nF  borrifar\nV  microfone',
  },
  explorerVr: {
    title: 'EXPLORADOR // VR', subtitle: 'COMANDOS',
    body: 'Analógico  andar\nBraçadas  nadar\nPinça na testa  visor\nPinça no item  pegar\nGarrafa na boca  beber\nPinça na lata  borrifar',
  },
  // Placa larga acima das duas TVs (coop-explorer.js addSliceTvs).
  tv: {
    title: 'AS CRIATURAS', subtitle: 'OLHE BEM',
    body: 'Essas são as criaturas\nque você irá enfrentar.',
  },
  operator: {
    title: 'OPERADOR // COMANDOS', subtitle: 'DESKTOP E VR',
    body: 'DESKTOP\nWASD andar, mouse olhar\nE ou clique  botões\nV  microfone\n\nVR\nAnalógico  andar\nEncoste a mão  botões',
  },
};

export const SLICE_FILES = {
  explorer: [
    {
      title: 'FASE 1 // POOLROOMS', subtitle: 'NADAR',
      body: [
        'O chão some. É água funda.',
        '',
        '• PC: ESPAÇO sem parar.',
        '• VR: braçadas, como no mar.',
        '• Parou de nadar, afunda.',
        '• Ilha seca: dá pra descansar.',
      ],
    },
    {
      title: 'TV // AS CRIATURAS', subtitle: 'CONHEÇA ANTES',
      body: [
        'As duas TVs na parede mostram quem te espera.',
        '',
        '• Fase 1, na água: o umibozu. Se ele encostar, sua sanidade vai embora. Nade pra longe.',
        '• Fase 2: a Bactéria. Não encare: cubra os olhos.',
      ],
      image: 'bacteria',
    },
    {
      title: 'FASE 2 // REPELENTE', subtitle: 'O FINAL',
      body: [
        'A lata está no caminho da fase 2.',
        '',
        '• Pegue e leve até o operador.',
        '• Partygoers na porta dele? Borrife.',
        '• Paredes roxas podem fechar. Fale com ele.',
      ],
      image: 'repellent',
    },
  ],
  operator: [
    {
      title: 'OPERADOR // TELÃO', subtitle: 'VOCÊ GUIA',
      body: [
        'O mapa dele já está no telão.',
        '',
        '• Lilás piscando: parede vindo.',
        '• Corra até a VARREDURA e aperte.',
        '• Ela solta a jaula também.',
        '• Fale o caminho pela voz.',
      ],
    },
    {
      title: 'ARQUIVO // AS CRIATURAS', subtitle: 'O QUE ELE ENFRENTA',
      body: [
        'Fase 1, Poolrooms: o umibozu nada atrás dele. Mande ele pra longe da água.',
        '',
        'Fase 2, Backrooms: a Bactéria. Avise para cobrir os olhos.',
        '',
        'Os dois aparecem no telão quando chegam perto.',
      ],
      image: 'bacteria',
    },
    {
      title: 'PORTA // PARTYGOERS', subtitle: 'SUA SALA',
      body: [
        'Um partygoer vem pelo corredor.',
        '',
        '• VERMELHO: fecha a porta. Segure 10 s.',
        '• BRANCO: acende a luz.',
        '• Gastam a energia do visor dele.',
      ],
      image: 'buttons',
    },
  ],
};

window.QB_SLICE_CONTENT = { SLICE_SIGNS, SLICE_FILES };

// Textos do VERTICAL SLICE do duo (coop-world.js SLICE): placas de comandos
// nos lobbies (explorador e operador, VR e desktop) e os arquivos do
// computador. A fase 1 é nas Poolrooms (nadar) e a 2 nas Backrooms
// (repelente). As outras criaturas ficam só nas TVs; o arquivo é dos partygoers. Textos curtos: o slice inteiro dura ~3 minutos.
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
      title: 'ARQUIVO // PARTYGOERS', subtitle: 'ENTIDADE',
      body: [
        'Altos, amarelos, sorriso pintado.',
        '',
        '• Cercam a sala do operador.',
        '• Porta e luz seguram por pouco.',
        '• Só o REPELENTE afasta de vez.',
        '',
        'Viu um sorriso no escuro? Não vá até ele.',
      ],
      image: 'partygoer',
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
      title: 'ARQUIVO // PARTYGOERS', subtitle: 'ENTIDADE',
      body: [
        'Altos, amarelos, sorriso pintado.',
        '',
        '• Rondam o corredor da sua sala.',
        '• Batem na porta e gritam.',
        '• Só o REPELENTE do explorador afasta de vez.',
      ],
      image: 'partygoer',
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

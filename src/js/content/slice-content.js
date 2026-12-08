// Textos do VERTICAL SLICE do duo (coop-world.js SLICE): uma placa de comandos
// por papel (PC e VR lado a lado), a placa das TVs e os arquivos. No lobby do
// explorador os arquivos (partygoers e repelente) são placas fixas e o
// computador some; o do operador abre SLICE_FILES.operator. A Bactéria e o
// umibozu ficam só nas TVs. Textos curtos: o slice inteiro dura ~3 minutos.
// Publicado em window.QB_SLICE_CONTENT para os componentes sem import
// (lobby-computer.js).

export const SLICE_SIGNS = {
  // Uma placa por papel: cada ação com o comando do PC e o do VR lado a lado.
  explorer: {
    title: 'EXPLORADOR // COMANDOS', subtitle: 'PC E VR',
    body: 'AÇÃO       PC      VR\nAndar      WASD    analógico\nOlhar      mouse   cabeça\nNadar      ESPAÇO  braçadas\nVisor      Z       pinça na testa\nPegar      E       pinça no item\nBeber      E       garrafa na boca\nBorrifar   F       pinça na lata\nMicrofone  V       pinça no relógio',
    width: 1.9, height: 1.35, fontSize: 30,
  },
  operator: {
    title: 'OPERADOR // COMANDOS', subtitle: 'PC E VR',
    body: 'AÇÃO       PC           VR\nAndar      WASD         analógico\nOlhar      mouse        cabeça\nBotões     E ou clique  encoste a mão\nMicrofone  V            botão do poste',
    width: 1.9, height: 0.95, fontSize: 30,
  },
  // Placa larga acima das duas TVs (coop-explorer.js addSliceTvs).
  tv: {
    title: 'AS CRIATURAS', subtitle: 'OLHE BEM',
    body: 'Essas são as criaturas\nque você irá enfrentar.',
    width: 2.6, height: 0.6,
  },
  // Os arquivos do explorador ficam fixos nas paredes do lobby (sem o computador).
  partygoers: {
    title: 'ARQUIVO // PARTYGOERS', subtitle: 'ENTIDADE',
    body: 'Altos, amarelos, sorriso pintado.\n\n• Cercam a sala do operador.\n• Porta e luz seguram por pouco.\n• Só o REPELENTE afasta de vez.',
    image: 'assets/img/pc/partygoer.png',
    width: 1.4, height: 0.95, fontSize: 29,
  },
  repellent: {
    title: 'ARQUIVO // REPELENTE', subtitle: 'O FINAL',
    body: 'A lata está no caminho da fase 2.\n\n• Pegue e leve até o operador.\n• Partygoers na porta dele? Borrife.\n• Paredes roxas? Fale com ele.',
    image: 'assets/img/pc/repelente.png',
    width: 1.4, height: 0.95, fontSize: 29,
  },
};

// O explorador não abre estes no slice (o computador dele fica escondido); ficam
// para quem reabrir o computador fora do slice não ver um painel vazio.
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

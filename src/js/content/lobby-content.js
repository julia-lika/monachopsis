// Conteúdo do lobby (fase 0): placas, paredes de treino e posições dos móveis.
// Posições em células do mapa do lobby; `wall` diz em qual parede a peça fica.
// O lobby-builder converte isso em entidades.

export const LOBBY_FURNITURE = [
  // Nos modelos do pack, a frente de cada móvel aponta para -Z.
  // Balcão do briefing logo à frente do spawn (célula 1,1, olhando para +X),
  // com a frente virada para o jogador. A borda da frente fica no limite da
  // célula bloqueada: no VR dá para encostar a mão no computador.
  { piece: 'desk', cellX: 2.9, cellZ: 1.35, rotation: 90, scale: [0.7, 1, 0.8] },
  { piece: 'officeChair', cellX: 3.75, cellZ: 1.4, rotation: 90 },
  { piece: 'metalTable', wall: 'right', inset: 0.6, cellZ: 1.66, rotation: 90 },
  { piece: 'terminal', wall: 'right', inset: 0.6, cellZ: 1.66, y: 0.75, rotation: 90 },
  // Estações de equipamento: uma mesa menor (o mesmo modelo) para cada item.
  // Afastadas da parede: a borda da frente fica no limite da célula bloqueada,
  // onde o jogador consegue encostar e alcançar os itens no VR.
  { piece: 'desk', wall: 'left', inset: 0.62, cellZ: 4.2, rotation: 90, scale: [0.6, 1, 0.75] },
  { piece: 'desk', wall: 'left', inset: 0.62, cellZ: 6.7, rotation: 90, scale: [0.6, 1, 0.75] },
  { piece: 'desk', wall: 'left', inset: 0.62, cellZ: 9.2, rotation: 90, scale: [0.6, 1, 0.75] },
];

// Notebook do briefing na borda da frente do balcão, com a tela virada para o
// jogador (-X): a tela do notebook olha para +Z local, então gira -90°.
export const LOBBY_COMPUTER = { cellX: 2.67, cellZ: 1.35, y: 0.736, rotation: -90 };

// Telão de slides sobre computação quântica (parede do fundo, canto esquerdo).
export const LOBBY_SLIDES = { wall: 'far', cellX: 2.5, y: 1.6, width: 2.4 };

// TV de segurança com a entidade andando, embaixo da placa da ENTIDADE.
export const LOBBY_TV = { wall: 'right', cellZ: 8.6, y: 0.78, inset: 0.345 };

export const LOBBY_SIGNS = [
  {
    // Painel solto sobre o balcão, logo à frente de onde o jogador nasce
    // (célula 1,1, olhando para +X): é a primeira coisa que ele vê.
    cellX: 3.15, cellZ: 1.35, y: 1.78, rotation: -90,
    title: 'FASE 0 // LOBBY', subtitle: 'TREINAMENTO',
    body: 'Leia o computador.\nPegue os 3 itens.\n\nWASD  andar\nShift  correr',
  },
  {
    wall: 'left', cellZ: 4.2, y: 1.85,
    title: 'ESTAÇÃO 1: Q-LINK', subtitle: 'O RELÓGIO',
    body: 'Sanidade e energia.\n\nE  pegar\nH  ver no pulso',
  },
  {
    wall: 'right', cellZ: 4.2,
    title: 'ÁGUA DE AMÊNDOA', subtitle: 'SUPRIMENTO',
    body: 'Sanidade e energia de volta.\n\nE  pegar\nE  beber',
  },
  {
    wall: 'left', cellZ: 6.7, y: 1.85,
    title: 'ESTAÇÃO 2: VISOR ZETA', subtitle: 'OS ÓCULOS',
    body: 'Mostra as paredes roxas.\n\nE  pegar\nZ  ligar',
  },
  {
    wall: 'right', cellZ: 6.5, y: 2.32, height: 0.62,
    title: 'PAREDE DE TREINO', subtitle: 'TUNELAMENTO + SUPERPOSIÇÃO',
    body: 'Ciano: X atravessa.\nRoxa: visor ligado, encoste.',
  },
  {
    wall: 'right', cellZ: 8.6,
    title: 'ENTIDADE', subtitle: 'PERIGO',
    body: 'Não olhe.\nCubra os olhos.',
  },
  {
    wall: 'left', cellZ: 9.2, y: 1.85, height: 0.95,
    title: 'ESTAÇÃO 3: QPS', subtitle: 'O CHIP QUÂNTICO',
    body: 'Mostra o mapa.\n\nE  pegar\nM  ver no pulso',
  },
  {
    wall: 'far', cellX: 6.4, height: 0.6,
    title: 'SAÍDA', subtitle: 'ANDAR 01',
    body: 'Tudo pego?\nA porta abre.',
  },
];

// Paredes de treino bem marcadas: ciano = salto de fase, roxo = visor zeta.
export const LOBBY_TRAINING_WALLS = [
  {
    cellZ: 6.5, cells: 2, color: '#44ffcc',
    title: 'ATRAVESSE AQUI', floorText: 'SALTO DE FASE — APERTE X',
    hint: 'Para atravessar: palmas na parede (VR) ou X (PC).',
    roomSide: { title: 'VOLTE POR AQUI', hint: 'Para voltar ao salão: palmas na parede (VR) ou X (PC).' },
  },
  {
    cellZ: 10, cells: 1, color: '#b46bff',
    title: 'VISOR ZETA', floorText: 'LIGUE O VISOR (Z) E ENCOSTE',
    hint: 'Ligue o visor (pinça na testa no VR, Z no PC) e passe quando ela ficar transparente.',
  },
];

// Luz do lobby: a sala fica na penumbra e só as partes importantes têm uma poça
// de luz, cada uma com a sua luminária acesa no teto (lobby-builder.js). A cor
// das paredes de treino puxa para a cor delas. `cellX` sem `wall` = no salão;
// `training: true` = dentro da sala de treino (só existe no lobby inteiro).
export const LOBBY_LIGHTS = [
  { name: 'computador', cellX: 2.9, cellZ: 1.35 },
  { name: 'terminal', wall: 'right', inset: 0.6, cellZ: 1.66 },
  { name: 'estacao-qlink', wall: 'left', inset: 0.62, cellZ: 4.2 },
  { name: 'agua-de-amendoa', wall: 'right', inset: 0.55, cellZ: 4.2 },
  { name: 'estacao-visor', wall: 'left', inset: 0.62, cellZ: 6.7 },
  { name: 'parede-ciano', wall: 'right', inset: 0.9, cellZ: 6.5, color: '#a8fff0' },
  { name: 'tv-entidade', wall: 'right', inset: 0.7, cellZ: 8.6 },
  { name: 'estacao-qps', wall: 'left', inset: 0.62, cellZ: 9.2 },
  { name: 'parede-roxa', wall: 'right', inset: 0.9, cellZ: 10, color: '#dcbcff' },
  { name: 'telao', wall: 'far', inset: 0.9, cellX: 2.5 },
  { name: 'saida', wall: 'far', inset: 0.8, cellX: 5 },
  { name: 'sala-de-treino', cellX: 10, cellZ: 8, training: true },
];

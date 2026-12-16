// Campanha do modo solo: 5 andares normais, a agente morta no fim do 5º e mais
// 5 andares difíceis (a entidade fica furiosa). Depois do 10º, o jogador escapa.
// O duo não usa nada disto: lá o operador é dono do andar.
export const CAMPAIGN = {
  agentFloor: 5,
  lastNormalFloor: 5,
  finalFloor: 10,
  // Recomeço quando a sanidade zera depois de achar a agente.
  hardRestartFloor: 6,
  // Distância (em metros, no chão) para "achar" o corpo.
  agentFoundRadius: 1.5,
};

export const AGENT_MESSAGE = 'A ENTIDADE NÃO QUERIA QUE VOCÊ A ENCONTRASSE.\nAGORA ELA ESTÁ FURIOSA.\nCORRA.';

// Ritmo normal da entidade (o mesmo de antes da campanha).
const NORMAL_PACE = { chaseMs: 900, huntMs: 650, huntRadius: 5 };

// A entidade está furiosa quando a agente já foi achada (no resto do andar 5 e
// em todos os andares difíceis).
export function isEnraged(floor, agentFound) {
  return Boolean(agentFound) && floor >= CAMPAIGN.agentFloor;
}

export function isHardFloor(floor) {
  return floor > CAMPAIGN.lastNormalFloor;
}

// Quanto o andar difícil já avançou: 0 no fim do andar 5 / andar 6, 1 no andar 10.
function hardProgress(floor) {
  const span = CAMPAIGN.finalFloor - CAMPAIGN.hardRestartFloor;
  return Math.min(1, Math.max(0, (floor - CAMPAIGN.hardRestartFloor) / span));
}

// Dificuldade do andar: ritmo da entidade e multiplicador da queda de sanidade.
// Uma célula tem 1,05 m: caçando, a entidade normal anda ~1,6 m/s; furiosa,
// ~2,0 m/s no andar 6 e ~2,2 m/s no andar 10 (o jogador anda a ~2,2 m/s e
// corre mais rápido no desktop). Ainda dá para fugir, mas não dá para parar.
export function difficulty(floor, agentFound) {
  if (!isEnraged(floor, agentFound)) {
    return { enraged: false, drainMultiplier: 1, ...NORMAL_PACE };
  }

  const t = hardProgress(floor);
  return {
    enraged: true,
    // Sanidade cai de 1,5x (andar 6) a 2,5x (andar 10) mais rápido.
    drainMultiplier: 1.5 + 1 * t,
    chaseMs: Math.round(640 - 60 * t),
    huntMs: Math.round(520 - 45 * t),
    huntRadius: 8,
  };
}

// Duo: o Skin Stealer vai atrás do explorador mais rápido que no solo normal.
// Caçando (até 7 células) ~2,0 m/s, de longe ~1,5 m/s: o explorador (~2,2 m/s)
// ainda foge, mas por pouco; parar para conversar com o operador é perigoso.
// A sanidade cai 2x mais rápido que no solo normal (andar a andar e perto dela).
export const DUO_PACE = { enraged: false, drainMultiplier: 2, chaseMs: 700, huntMs: 520, huntRadius: 7 };

// Duo e vertical slice: pegar o repelente de sorrisos dispara o mesmo evento da
// agente morta do solo (frase, clarão vermelho, tela avermelhada, música
// intensa). O Skin Stealer fica furioso no resto da fase: caça de mais longe, anda
// mais rápido e a sanidade cai 1,5x mais que no duo normal.
export const DUO_ENRAGED_PACE = { enraged: true, drainMultiplier: 3, chaseMs: 580, huntMs: 470, huntRadius: 9 };
export const REPELLENT_MESSAGE = 'A ENTIDADE NÃO QUERIA QUE VOCÊ O ENCONTRASSE.\nAGORA ELA ESTÁ FURIOSA.\nCORRA.';

export function isFinalFloor(floor) {
  return floor >= CAMPAIGN.finalFloor;
}

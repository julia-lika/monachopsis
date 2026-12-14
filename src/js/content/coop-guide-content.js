// Textos do tutorial do duo: as legendas contextuais da parte de baixo da
// tela (coop-tutorial.js). Formato das legendas:
// "TÍTULO — frase" (canvas-text.js, style: subtitle).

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
    ? 'TEM UM PARTYGOER VINDO — Feche a porta no vermelho, ou ele entra e é game over!'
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

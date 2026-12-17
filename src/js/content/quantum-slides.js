// Slides do telão do lobby: computação quântica e aprendizado por reforço do
// zero, no visual da apresentação do projeto (moedas, gato de Schrödinger,
// caixas). Pensados para quem nunca estudou computação. O texto segue o que o
// código faz de verdade: circuito em backend/quantum_circuit.py, banco em
// data/quantum-bank.json (medido na ibm_fez), gerador em js/map-generator.js,
// colapso em js/collapse-bank.js e a IA do duo em js/coop/coop-rl.js.
//
// Três partes (section vira o selo no topo do slide):
//   1. QUÂNTICA DO ZERO: bit, qubit, superposição, medição, emaranhamento.
//   2. DO QUÂNTICO AO JOGO: mapa, mudanças, QPS, Visor Zeta, salto de fase.
//   3. A IA QUE APRENDE: reforço, tabela Q, explorar x aproveitar, colapso.
//
// Cada slide: theme ('dark' | 'cream' | 'yellow'), section, title, cards (1 a
// 3, lado a lado), note opcional (faixa embaixo), flow (setas entre os cards)
// ou table. Card: label, heading, text, image (assets/slides/...), diagram,
// caption. Todo texto em português precisa da tradução em js/i18n-en.js.

export const SLIDE_IMAGES = {
  coins: 'assets/slides/moedas.png',
  spinning: 'assets/slides/moeda-girando.png',
  cat: 'assets/slides/gato-caixa.png',
  cats: 'assets/slides/gatos-emaranhados.png',
  bars: 'assets/slides/barras.png',
};

export const SLIDE_SECTIONS = {
  quantum: 'QUÂNTICA DO ZERO',
  game: 'DO QUÂNTICO AO JOGO',
  rl: 'A IA QUE APRENDE',
};

export const QUANTUM_SLIDES = [
  // ---------- Abertura ----------
  {
    theme: 'dark',
    section: 'quantum',
    title: 'Como este jogo pensa',
    cards: [
      {
        heading: 'Relaxa: não tem conta',
        text: 'Este labirinto tem dois cérebros. Um computador quântico sorteia como cada andar nasce e muda. Uma IA que aprende sozinha decide onde fechar o seu caminho.\n\nVocê não precisa saber nada de computação. Se souber jogar cara ou coroa, já dá.',
      },
      { image: 'coins', caption: 'Moedas, caixas, um gato e um cachorro. É só disso que vamos precisar.' },
    ],
    note: 'Para passar: no VR, aponte a mão para o telão e faça a pinça (metade direita avança, esquerda volta) ou toque nos botões. No PC: clique ▶ e ◀ ou use [ e ].',
  },

  // ---------- Parte 1: quântica do zero ----------
  {
    theme: 'cream',
    section: 'quantum',
    title: 'O que é um bit?',
    cards: [
      {
        heading: 'Pense num interruptor',
        text: 'Todo computador guarda informação em bits. Um bit é igual a um interruptor de luz: desligado é 0, ligado é 1.\n\nFoto, música, este jogo: no fundo, tudo é uma fileira enorme de zeros e uns.',
      },
      { diagram: 'switches', caption: 'Cada lâmpada é um bit: apagada é 0, acesa é 1.' },
    ],
  },
  {
    theme: 'dark',
    section: 'quantum',
    title: 'Vários bits juntos',
    cards: [
      {
        heading: 'Cada bit dobra as opções',
        text: 'Um bit tem 2 jeitos de ficar: 0 ou 1. Dois bits têm 4: 00, 01, 10 e 11. A cada bit novo, as opções dobram.\n\nCom 12 bits, já são 4096. Cada andar do jogo é um desses códigos, tipo 010110101100.',
      },
      { diagram: 'doubling', caption: '1, 2, 3 … 12 bits: 2, 4, 8 … 4096 combinações.' },
    ],
  },
  {
    theme: 'dark',
    section: 'quantum',
    title: 'Um bit é uma moeda parada.\nUm qubit é uma moeda girando.',
    cards: [
      { label: 'BIT COMUM', image: 'coins', text: 'Cara ou coroa. É 0 ou 1, sempre, e dá para ver qual é.' },
      { label: 'QUBIT', image: 'spinning', text: 'Enquanto gira, ela é um pouco 0 e um pouco 1 ao mesmo tempo.' },
    ],
  },
  {
    theme: 'cream',
    section: 'quantum',
    title: 'Superposição: as duas coisas ao mesmo tempo',
    cards: [
      {
        heading: 'A moeda no ar',
        text: 'Enquanto a moeda gira, ela não é só cara nem só coroa. É as duas, cada uma com a sua chance, tipo 70% cara e 30% coroa. Isso é superposição.\n\nNum computador quântico, essa "moeda" é o qubit. Ele pode ser feito de átomos, de luz ou de circuitos supergelados.',
      },
      { diagram: 'superposition', caption: 'Dá para ajustar as chances antes de olhar.' },
    ],
  },
  {
    theme: 'cream',
    section: 'quantum',
    title: 'O gato de Schrödinger: vivo e morto até abrir a caixa',
    cards: [
      {
        heading: 'Imagina a cena',
        text: 'Um gato está numa caixa fechada, e um evento quântico sorteia a sorte dele. Enquanto ninguém abre, a física diz que o gato está vivo e morto ao mesmo tempo.\n\nSchrödinger inventou essa história em 1935 justamente para mostrar como isso soa estranho. É só uma metáfora: na vida real, quem faz isso são átomos e qubits.',
      },
      { image: 'cat', caption: 'Vivo e morto juntos, até alguém abrir a caixa.' },
    ],
  },
  {
    theme: 'dark',
    section: 'quantum',
    title: 'Abrir a caixa é medir',
    flow: true,
    cards: [
      { label: 'ANTES', heading: 'Caixa fechada', text: 'Vivo e morto, cada um com a sua chance.' },
      { label: 'MEDIR', heading: 'Abrir a caixa', text: 'Olhar obriga o gato a "escolher".' },
      { label: 'DEPOIS', heading: 'Um resultado só', text: 'Vivo ou morto. Nunca os dois.' },
    ],
    note: 'É como bater a mão numa moeda girando: ela para em cara ou em coroa. Medir de novo um qubit recém-medido dá o mesmo resultado.',
  },
  {
    theme: 'cream',
    section: 'quantum',
    title: 'Regra de Born: a chance vira resultado',
    cards: [
      {
        heading: 'Quem manda é a chance',
        text: 'Ninguém escolhe o que sai na medição. Mas as chances estão certas: uma moeda com 90% de cara, medida 10 vezes, dá cara umas 9 vezes. Isso é a regra de Born.\n\nNo jogo, cada parede tremendo tem uma chance de virar parede e o resto de virar passagem. O qubit medido decide qual.',
      },
      { diagram: 'born', caption: '10 medições de uma parede com 90% de chance: 9 paredes e 1 passagem.' },
    ],
  },
  {
    theme: 'cream',
    section: 'quantum',
    title: 'Emaranhamento: duas caixas combinadas',
    cards: [
      { image: 'cats', caption: 'Dois gatos, duas caixas, e os resultados andam juntos.' },
      {
        heading: 'Destinos amarrados',
        text: 'Emaranhar dois gatos é combinar as caixas. Nenhum dos dois tem resultado próprio, mas eles andam juntos: abriu uma caixa e viu o gato vivo? Já sabe o que tem na outra.\n\nNo jogo, os 12 qubits de cada andar ficam amarrados em fila, e as paredes "em dois lugares" usam 2 qubits amarrados: fecha um lado ou o outro, nunca os dois.',
      },
    ],
  },
  {
    theme: 'cream',
    section: 'quantum',
    title: 'Algoritmo quântico = circuito com portas',
    cards: [
      {
        heading: 'Fios e caixinhas',
        text: 'Cada fio é um qubit. Cada caixinha é uma porta quântica. Você lê da esquerda para a direita, como uma receita.\n\n• H: faz a moeda girar, meio a meio.\n• CNOT: vira o segundo qubit se o primeiro for 1. É assim que os dois ficam amarrados.\n• Medição: abre a caixa e sai 0 ou 1.',
      },
      { diagram: 'circuit', caption: 'O circuito mais famoso: sai 00 ou 11, nunca 01 nem 10.' },
    ],
  },
  {
    theme: 'yellow',
    section: 'quantum',
    title: 'Clássico x quântico',
    table: [
      ['', 'Computador clássico', 'Computador quântico'],
      ['Guarda', 'Bits: 0 ou 1', 'Qubits: 0 e 1, com chances'],
      ['Portas', 'NOT, AND, OR', 'H, X, CNOT, RY, CZ'],
      ['Enquanto calcula', 'Um valor de cada vez', 'Várias possibilidades juntas'],
      ['Resultado', 'Sempre o mesmo', 'Um sorteio: roda várias vezes'],
      ['Serve para', 'Quase tudo do dia a dia', 'Alguns problemas difíceis (moléculas, criptografia)'],
    ],
    note: 'O quântico não é um computador mais rápido para tudo. Aqui no jogo, o quântico sorteia, o clássico constrói as salas e a IA decide onde atacar.',
  },

  // ---------- Parte 2: do quântico ao jogo ----------
  {
    theme: 'dark',
    section: 'game',
    title: 'Um computador quântico de verdade',
    cards: [
      {
        heading: 'Medido na IBM',
        text: 'Cada andar tem o seu circuito de 12 qubits. Ele rodou 1024 vezes num computador quântico real da IBM (ibm_fez), e o jogo guarda quantas vezes saiu cada código.\n\nSão 3 portas: RY gira a moeda no ângulo que a gente quiser, CX (o mesmo CNOT) amarra duas moedas e CZ muda o ritmo do giro.',
      },
      {
        label: 'A MESMA CAIXA, ABERTA MIL VEZES',
        image: 'bars',
        text: 'Ao entrar num andar, o jogo sorteia um desses resultados medidos, respeitando as chances.',
      },
    ],
    note: 'Gráfico ilustrativo. A máquina real tem ruído, então o resultado sai um pouco mais bagunçado que o ideal, e isso fica no jogo.',
  },
  {
    theme: 'dark',
    section: 'game',
    title: 'Como o mapa nasce',
    cards: [
      {
        heading: 'Cada qubit é um pedaço do andar',
        text: 'O andar é dividido numa grade de 3 por 4: são 12 regiões, uma para cada qubit. Se o qubit deu 1, a região vira uma sala aberta. Se deu 0, vira corredores.\n\nQuando dois vizinhos dão o mesmo bit, a parede entre eles some. Como o circuito amarra os qubits em fila, isso acontece mais do que no acaso: é o emaranhamento aparecendo na planta.',
      },
      { diagram: 'map', caption: '010110101100 → q0=0 corredores, q1=1 sala aberta… O QPS mostra isso no andar.' },
    ],
  },
  {
    theme: 'dark',
    section: 'game',
    title: 'O labirinto muda quando ninguém está medindo',
    flow: true,
    cards: [
      { label: 'MEDINDO', heading: 'Perto de você', text: 'O QPS (uns 4 m em volta) e os seus olhos medem o tempo todo. Ali, nada muda.' },
      { label: '18 S SEM MEDIR', heading: 'Ele evolui', text: 'Sem ninguém medindo, aquele trecho volta a ficar em superposição.' },
      { label: 'MEDIDO DE NOVO', heading: 'Outro resultado', text: 'O qubit daquela região é medido de novo. Se o bit mudou, a sala vira corredores (ou o contrário).' },
    ],
    note: 'Você percebe pelo aviso: a luz treme e passa um zumbido. O labirinto nunca fica sem saída. Os números (raio, 18 s) são regra de jogo; a ideia vem do efeito Zeno, no próximo slide.',
  },
  {
    theme: 'cream',
    section: 'game',
    title: 'Efeito Zeno: quem vigia, congela',
    cards: [
      {
        heading: 'Panela vigiada não ferve',
        text: 'Um sistema quântico que é medido sem parar quase não consegue mudar: cada medição puxa ele de volta. Isso é o efeito Zeno quântico, e já foi visto em laboratório com átomos.\n\nQuando param de medir, ele volta a evoluir. Na próxima medição, pode dar outra coisa.',
      },
      { image: 'spinning', caption: 'Sem ninguém olhando ela gira; vigiada o tempo todo, fica parada.' },
    ],
  },
  {
    theme: 'dark',
    section: 'game',
    title: 'O QPS é o seu mapa (e mede sem parar)',
    cards: [
      {
        heading: 'Pegue no lobby e leve junto',
        text: 'O QPS é o chip da estação 3. Ele mede tudo a uns 4 m de você, o tempo todo, e desenha o mapa (pulso direito ou M).\n\nClaro é o que ele está medindo agora. Apagado é a última leitura. Chiando com "?" é um trecho que mudou depois. A porta fica entre alguns lugares possíveis (amarelo tracejado): quando um deles entra no raio, o QPS mede e sorteia onde ela aparece.',
      },
      { diagram: 'qpsMap', caption: 'Mapa do QPS com um trecho que mudou (?).' },
    ],
  },
  {
    theme: 'cream',
    section: 'game',
    title: 'Parede em superposição e Visor Zeta',
    cards: [
      {
        heading: 'Parede ou passagem?',
        text: 'Algumas paredes estão "parede e passagem" ao mesmo tempo e ficam piscando, como a moeda girando. O Visor Zeta (Z ou a pinça na testa) mostra quais são: no mapa, elas aparecem em lilás.\n\nEla só deixa passar quando abre. Entrou nessa hora? Você a mediu: ela vira passagem e só volta a piscar quando você sai. O salto de fase não funciona nela.',
      },
      { diagram: 'superposedWall', caption: 'Teste na parede roxa de treino, no fundo do salão à direita.' },
    ],
  },
  {
    theme: 'dark',
    section: 'game',
    title: 'Salto de fase: tunelamento',
    cards: [
      {
        heading: 'Atravessar a parede',
        text: 'No mundo quântico, uma partícula às vezes passa por uma barreira que, pelas regras do dia a dia, ela nunca conseguiria. Isso é tunelamento, e depende de sorte.\n\nNo jogo: palmas na parede (ou X) para atravessar até 2 blocos. Gasta 25 de energia e 3 de sanidade, e dá certo 92% das vezes. Só vale para as paredes marcadas em ciano no mapa, não para as lilás.',
      },
      { diagram: 'tunneling', caption: 'A onda bate na barreira e um pedacinho passa.' },
    ],
  },
  {
    theme: 'yellow',
    section: 'game',
    title: 'Do gato ao jogo',
    table: [
      ['Na história', 'No Monachopsis'],
      ['Uma moeda girando', 'Um qubit (cada andar tem 12)'],
      ['Mil caixas iguais', 'Os 1024 resultados medidos na IBM, guardados no jogo'],
      ['Abrir a caixa', 'Entrar num andar: o jogo sorteia um desses resultados'],
      ['O que saiu', 'Um código de 12 bits: cada bit monta uma parte do mapa'],
      ['Olhar a caixa sem parar', 'O QPS, que mede tudo a uns 4 m de você o tempo todo'],
      ['Caixa fechada', 'A porta e as paredes em superposição'],
    ],
  },

  // ---------- Parte 3: a IA que aprende (aprendizado por reforço) ----------
  {
    theme: 'dark',
    section: 'rl',
    title: 'Aprendizado por reforço: aprender com petisco',
    cards: [
      {
        heading: 'Como se ensina um cachorro',
        text: 'Ninguém explica a regra para o cachorro. Ele tenta alguma coisa. Se ganhou petisco, repete. Se levou bronca, evita. Depois de muitas tentativas, ele sabe o que funciona.\n\nIsso é aprendizado por reforço (reinforcement learning, ou RL). Em vez de um cachorro, aqui quem aprende é a IA do labirinto.',
      },
      { diagram: 'rlLoop', caption: 'Olha a situação → faz uma jogada → recebe pontos → aprende. E de novo.' },
    ],
  },
  {
    theme: 'cream',
    section: 'rl',
    title: 'As três peças do reforço',
    flow: true,
    cards: [
      { label: 'ESTADO', heading: 'O que a IA vê', text: 'Um resumo da situação: em que fase o explorador está, quão longe da porta, se está demorando e se ficou travado.' },
      { label: 'AÇÃO', heading: 'O que ela faz', text: 'Uma de 7 jogadas: esperar, cortar o caminho perto, no meio ou longe, cortar em dois lugares (perto ou longe) ou montar uma jaula.' },
      { label: 'RECOMPENSA', heading: 'Os pontos', text: 'Um número que diz se a jogada foi boa. Ganha quando atrapalha, perde quando deixa o jogo injusto.' },
    ],
    note: 'Essa IA joga no modo duo. Ela mexe nas paredes do labirinto do explorador, e o operador vê cada jogada no telão antes de ela acontecer.',
  },
  {
    theme: 'dark',
    section: 'rl',
    title: 'O que vale ponto para a IA',
    cards: [
      {
        label: 'GANHA PONTOS',
        text: '• O explorador precisa desviar: cada passo a mais até a porta vale um pouquinho\n• A parede colapsou em cima do caminho dele: +1\n• Prendeu o explorador numa jaula: +1,5',
      },
      {
        label: 'PERDE PONTOS',
        text: '• O explorador ficou travado mais de 40 s: −2\n• A sanidade dele caiu abaixo de 35: −1,5\n• A fase passou de 1,5 vez o tempo esperado: −1',
      },
    ],
    note: 'Os pontos ficam entre −4 e +4 por jogada. Com essa conta, ela aprende a ser chata sem deixar o jogo impossível.',
  },
  {
    theme: 'dark',
    section: 'rl',
    title: 'Tabela Q: a cola da IA',
    cards: [
      {
        heading: 'Uma nota para cada jogada',
        text: 'A IA guarda uma tabela. Cada linha é uma situação, cada coluna é uma jogada, e cada casa tem uma nota: quanto vale fazer aquilo ali.\n\nNa hora de jogar, ela olha a linha da situação de agora e escolhe a maior nota. Depois que vê os pontos, corrige um pouco aquela nota. Por isso o nome: Q-learning.',
      },
      { diagram: 'qTable', caption: 'A casa em destaque é a jogada que a IA escolheria nessa situação.' },
    ],
    note: 'A conta: nota nova = nota velha + 30% × (pontos de agora + 80% da melhor nota da próxima situação − nota velha). Os 80% fazem ela pensar um pouco no futuro.',
  },
  {
    theme: 'cream',
    section: 'rl',
    title: 'Explorar ou aproveitar?',
    cards: [
      {
        heading: 'O prato de sempre ou um novo?',
        text: 'Se você pede sempre o mesmo prato, nunca descobre um melhor. Se pede sempre um novo, come mal muitas vezes.\n\nA IA faz igual: em 4 de cada 5 jogadas ela usa a melhor nota da tabela (aproveitar). Em 1 de cada 5, escolhe uma jogada ao acaso (explorar), só para ver o que acontece.',
      },
      { diagram: 'explore', caption: '80% das vezes a melhor nota, 20% das vezes uma jogada ao acaso.' },
    ],
  },
  {
    theme: 'dark',
    section: 'rl',
    title: 'Treinada antes, aprendendo agora',
    flow: true,
    cards: [
      { label: 'ANTES DO JOGO', heading: '300 partidas de treino', text: 'A IA jogou sozinha contra um explorador simulado e já chega com a tabela preenchida.' },
      { label: 'DURANTE', heading: 'Aprende com vocês', text: 'A cada jogada, ela corrige a tabela no computador do operador. Quanto mais partidas, mais ela conhece a dupla.' },
      { label: 'SEMPRE', heading: 'Regras de segurança', text: 'Sempre sobra caminho até a porta, nada acontece com a sanidade baixa e a jaula some sozinha.' },
    ],
    note: 'As regras de segurança escolhem quais jogadas valem agora. A IA só decide entre elas: ela aprende a pressionar, mas não consegue trapacear.',
  },
  {
    theme: 'cream',
    section: 'rl',
    title: 'IA e quântico juntos',
    flow: true,
    cards: [
      { label: '1 · A IA ESCOLHE', heading: 'Qual jogada e onde', text: 'Pela tabela Q: por exemplo, cortar o caminho uns 5 passos à frente do explorador.' },
      { label: '2 · SUPERPOSIÇÃO', heading: 'A parede treme', text: 'A parede aparece roxa, tremendo: ainda é parede e passagem. Às vezes em dois lugares, com 2 qubits amarrados.' },
      { label: '3 · MEDIÇÃO', heading: 'O qubit decide', text: 'Segundos depois ela colapsa pela regra de Born: vira parede ou passagem. A IA escolhe o lugar, mas não o resultado.' },
    ],
    note: 'O operador tem a VARREDURA: medir antes da hora. Tudo o que estava tremendo vira passagem e a jaula some. Às vezes a IA contra-ataca logo depois, enquanto a varredura recarrega.',
  },
  {
    theme: 'yellow',
    section: 'rl',
    title: 'O que é de verdade e o que é jogo',
    cards: [
      {
        label: 'DE VERDADE',
        text: '• O circuito de 12 qubits de cada andar, medido na IBM\n• Sortear o andar, a porta e cada trecho que muda com essas medições\n• Os colapsos das paredes, sorteados por circuitos de 1 e 2 qubits\n• O Q-learning: a tabela, os pontos e o aprendizado',
      },
      {
        label: 'INVENÇÃO DO JOGO',
        text: '• A entidade, a sanidade e a energia\n• O tempo e o raio para um trecho mudar\n• Montar as salas a partir do código\n• Quanto vale cada ponto da IA (escolha de design)',
      },
    ],
    note: 'Boa sorte, agente. A porta amarela no fundo do salão leva ao ANDAR 01.',
  },
];

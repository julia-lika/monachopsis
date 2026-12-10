# Monachopsis

Horror liminal em WebXR, sozinho ou em dupla: um explora no VR, o outro guia do PC.
Os labirintos nascem de medições num computador quântico da IBM, e uma IA aprende
a te encurralar. Você nunca está onde deveria estar.

## Proposta e entrega

Monachopsis (antes Quantum Backrooms VR) é um jogo de horror liminal feito com
A-Frame e WebXR. No modo solo, você atravessa a campanha de 10 andares. No modo
duo, assimétrico, o explorador anda pelo labirinto no Meta Quest e o operador o
guia do PC, os dois conectados por WebRTC. Os labirintos são gerados a partir de
medições reais num computador quântico da IBM, e a IA do duo aprende com
Q-learning onde fechar o caminho.

As entregas de cada semana, incluindo a ficha de projeto e as apresentações, estão
na documentação: https://julia-lika.github.io/monachopsis/docs/semanas/

- Semana 1, apresentação e ficha de projeto: https://julia-lika.github.io/monachopsis/docs/semanas/semana-1/
- Semana 2, parte quântica e ambientação: https://julia-lika.github.io/monachopsis/docs/semanas/semana-2/
- Semana 3, modo duo, sons e assets: https://julia-lika.github.io/monachopsis/docs/semanas/semana-3/

O código da documentação fica em [`docs/`](docs/).

## Rodar

```bash
docker compose up --build
```

Abra `https://localhost:8443`. Na primeira execução, aceite o certificado local do Caddy.

O conteúdo de desenvolvimento fica em `src/`. Como essa pasta é montada no contêiner, alterações em `src/index.html` aparecem após recarregar o navegador sem refazer a imagem.

## Mapas do modo solo

Na tela inicial (e no menu dentro do VR) dá para escolher o mapa do modo solo
antes de ENTRAR NO LOBBY:

- **Backrooms (Nível 0)**: o mapa de sempre, carpete e papel de parede amarelo.
- **Poolrooms (Nível 37)**: azulejo branco, luz fria, névoa verde-água e
  piscinas "sem fundo" nas salas abertas (qubit = 1: verde-água na borda, preta
  no meio), com arandelas, grades de ventilação, bancos de azulejo e ralos.

Nas Poolrooms o miolo das salas abertas vira piscina funda: o jogador não
entra na água (ela bloqueia como parede e o Salto de Fase não cai nela) e anda
pela borda seca de azulejo. O mapa sempre deixa um caminho seco da entrada até
todas as posições da porta e os itens. As piscinas são ligadas por canais; onde
um canal cruza o caminho, há uma ponte de azulejo. Pela água nada um **monstro
gigante** (~2,7 m): ele sente o jogador em qualquer ponto do andar e segue pelos
canais até a água mais perto dele, mergulha debaixo das pontes, emerge até o
peito quando chega perto, e de perto a sanidade despenca. Ele nunca
sai da água, então a regra é manter distância da borda.

O labirinto, a porta em superposição, a entidade e a campanha são os mesmos nos
dois mapas. O lobby de treinamento continua igual, e a porta
dele leva ao andar 1 do mapa escolhido. A escolha fica salva no save, então
CONTINUAR volta no mesmo mapa. O modo cooperativo usa sempre as Backrooms.

## Modo cooperativo (2 jogadores)

O objetivo do duo é o **explorador** chegar com segurança à sala do
**operador**. O operador (desktop ou VR) clica em SER O OPERADOR e fica na
sala dele, no lobby: um telão mostra o código da sala, o labirinto inteiro do
explorador, a porta e cada jogada da IA. O explorador (Quest ou outro PC)
digita o código de 4 letras e começa num lobby só dele, onde não há nada além
do Visor Zeta para pegar (a energia do visor aparece no Q-LINK). Ele não tem
QPS: com o visor ligado, o próprio visor mede o labirinto ao redor e desenha o
mapa, gastando energia. Ele só tem a
sanidade e o microfone (mutado ou não). Os dois conversam por voz pela mesma
conexão.

- São 5 fases. A porta do lobby do explorador leva à fase 1, e a porta da fase
  5 leva à sala do operador, onde os dois se veem (um boneco com visor marca o
  outro jogador). Se a sanidade zerar, ele volta ao começo da mesma fase, com o
  mesmo labirinto.
- O labirinto é uma **IA com aprendizado por reforço** (Q-learning tabular,
  `src/js/coop/coop-rl.js`). A cada jogada ela olha a fase, a distância do
  explorador até a porta, se a fase já passou do tempo esperado e se ele está
  travado, e escolhe: esperar, cortar o caminho perto, no meio ou longe,
  dividir o corte entre dois lugares, ou cercá-lo numa jaula (uma na fase 1,
  mais nas seguintes). Ela é agressiva: primeira jogada 5 s depois de o
  explorador entrar, uma jogada a cada 5,5 a 13,5 s (aperta a cada fase), até
  fase + 1 paredes de pé ao mesmo tempo (no máximo 4, 5 com pressão alta) e
  contra-ataque logo depois de uma varredura. Ganha recompensa quando o caminho até a porta fica mais longo e
  quando o colapso fecha o caminho; perde quando o explorador fica travado, a
  sanidade cai demais ou a fase passa muito do tempo. Assim ela fica invasiva
  sem deixar o jogo impossível: sempre sobra um desvio, a jaula some sozinha em
  17 s e, com o explorador travado ou com pouca sanidade, ela só espera.
- Cada jogada é **quântica**: as paredes entram em superposição (o explorador
  as vê tremeluzindo em roxo, o operador vê a probabilidade de cada uma no
  telão) e alguns segundos depois colapsam pela regra de Born, em parede ou em
  passagem. No corte dividido, a superposição é entre dois lugares e o colapso
  escolhe um. As paredes da IA se desfazem depois de 60 s. O operador tem 5 s de
  aviso antes de um corte e 6 s antes de um cerco.
- A VARREDURA é um botão num pedestal no fundo da sala do operador: ele corre
  até lá e aperta (E, clique ou encostar a mão no VR). Cancela a próxima jogada
  e desfaz a jaula. Recarga de 14 s. V muta o microfone do operador.
- O explorador muta o microfone com V (desktop) ou fazendo a pinça com a outra
  mão perto do Q-LINK (VR); o telão mostra quando ele está mudo.
- A tabela da IA fica salva no navegador do operador
  (`quantum-backrooms-duo-rl-v2`; a v1 era da IA mais branda), então ela continua aprendendo entre
  partidas. `?rl=novo` zera. `?semente=N` fixa a semente dos labirintos e dos
  colapsos, para repetir a mesma partida.
- **Registro do estudo**: o operador grava, por fase, as jogadas da IA, as
  superposições e colapsos, jaulas, varreduras, sanidade a cada 5 s, tempo,
  mutes do microfone e o aparelho de cada um (VR ou desktop), com a semente.
  O botão BAIXAR REGISTRO DO ESTUDO (ou L) baixa um JSON completo e um CSV com
  uma linha por evento.
- Conexão navegador a navegador (WebRTC via PeerJS). Não precisa de servidor
  próprio; o serviço público do PeerJS só faz o pareamento pelo código. O
  operador é o host: gera as fases, roda a IA e manda o labirinto; o explorador
  manda posição, olhar, sanidade e mutes.
- Se a rede bloquear a conexão direta (Wi-Fi da faculdade, isolamento de
  clientes, NAT restrito), o jogo passa sozinho para o **plano B**: as mensagens
  e a voz vão pelo próprio servidor de pareamento do PeerJS (WebSocket na porta
  443), com um pouco mais de atraso. O status mostra "(PELO SERVIDOR)".
  `?rede=relay` força o plano B e `?rede=direta` desliga.
- Se o explorador não conectar, a tela diz onde parou. "Sala não encontrada"
  é código errado ou o operador saiu do jogo. "A conexão não fechou" é a rede: as duas
  pontas acham a sala, mas a rede (Wi-Fi da faculdade, isolamento de clientes,
  NAT restrito) bloqueia a conexão direta. Permita o microfone nas duas pontas,
  ponha os dois no mesmo Wi-Fi ou no roteador do celular, ou use um servidor
  TURN próprio nos dois links:
  `?turn=turn:SERVIDOR:3478&turnuser=USUARIO&turnpass=SENHA`.
- Para testar sem rede, em duas abas do mesmo navegador:
  `index.html?transporte=local&operador&sala=TEST` e `index.html?transporte=local&sala=TEST`
  (`operador.html` também leva ao jogo como operador)
  (sem voz).
- **Tutorial**: legendas curtas na parte de baixo da tela, no momento certo:
  cada uma reaparece sempre que o jogador volta a chegar perto da peça (no
  máximo uma vez a cada 20 s) e todas param quando a partida começa (o
  explorador entra na primeira fase). O explorador só sai do lobby depois que o
  operador examinar a sala inteira (chegar perto de cada peça: QPS, mesa e
  telão, porta, painel da porta, varredura e microfone); as dicas do operador
  mostram o progresso (ex.: 3/6 examinados) e a porta do explorador avisa que
  está esperando. `?tutorial=pular` no link do operador libera direto (testes). No começo: andar no lugar (VR) e, para o operador, andar pela
  sala para entender as mecânicas. Depois, conforme o operador chega perto (ou
  olha): o QPS, a mesa e o telão, a porta do corredor, o painel da porta, o botão
  de varredura e o microfone; o explorador recebe dicas do Q-LINK, do visor e
  da saída ao chegar perto, e a do rádio. No lobby do explorador, painéis
  ARQUIVO // Q-LINK e ARQUIVO // VISOR ZETA explicam o relógio e os óculos
  (acima das mesas no duo completo; nas paredes livres no slice) e uma placa
  marca a SAÍDA. As
  instruções que ficavam no notebook agora são painéis na parede, com imagem
  (os do operador: QPS ou repelente, telão, porta e partygoers). Textos em `src/js/content/coop-guide-content.js`,
  lógica em `src/js/coop/coop-tutorial.js`.
- **Perseguição no duo**: a Bactéria vai atrás do explorador a ~1,5 m/s de
  longe e ~2,0 m/s caçando (a até 7 células; no solo normal, ~1,2 e ~1,6 m/s a
  até 5), e o umibozu caça a 2,1 m/s (no solo, 1,35). O explorador anda a
  ~2,2 m/s e nada a 3 m/s: dá para fugir, mas parar é perigoso.
- **Sanidade no duo**: cai 2x mais rápido que no solo normal (o dreno de cada
  fase e o de ficar perto da Bactéria), 2,2 %/s dentro da jaula da IA (antes
  1,6) e 20 %/s com o umibozu encostando (no solo, 15).
- **Saída do outro lado**: o explorador nasce no canto (1, 1) e a porta de
  saída fica sempre do outro lado da diagonal do mapa, mudando de lado a cada
  fase: fase 1 na borda leste, fase 2 na borda sul, fase 3 no canto oposto (e
  repete nas fases 4 e 5). Vale no duo normal e no vertical slice
  (`sideDoor` em `src/js/coop/coop-world.js`).
- **Fim de jogo**: quando o explorador e o operador se encontram (a menos de
  1,6 m, depois do repelente), os créditos rolam para os dois (quem vê o
  encontro primeiro avisa o outro pela rede) e, no fim, o jogo acaba de vez:
  tela preta com FIM, ninguém anda mais, o VR fecha sozinho depois de 7 s e a
  página mostra VOLTAR AO MENU. A exploração livre continua só como opção do
  menu, numa partida nova.
- **Tempo para achar a porta**: o Q-LINK mostra, ao lado da sanidade, quanto
  tempo ela dura no ritmo de agora (média da queda dos últimos segundos,
  contando entidade, jaula e umibozu). No duo o mesmo tempo aparece no telão do
  operador ("Tempo dele", piscando abaixo de 30 s) e, abaixo de 30 s, vira o
  objetivo dele: guiar o explorador direto para a saída.
- **Aviso de sanidade a cada 20 s** (duo, durante a fase): na legenda do
  operador, "O EXPLORADOR SÓ TEM 62% DE SANIDADE — Cerca de 1 min 35 s para
  escapar"; na do explorador, "VOCÊ SÓ TEM 62% DE SANIDADE — Cerca de 1 min 35 s
  para achar a porta". Com um objetivo urgente na tela do operador, o aviso
  espera a vez.
- **Objetivos do operador**: na mesma legenda verde, durante a partida, o que
  fazer agora, por ordem de urgência: partygoer no corredor com a porta aberta
  (feche no vermelho), explorador preso (corra até a varredura, com a recarga
  se ela não estiver pronta), cerco ou corte da IA a caminho (região e
  segundos), segurar a porta fechada (contagem), parede nova da IA (guie por
  outro caminho), limbo e o começo de cada fase. Os urgentes repetem a cada 4 s
  com a contagem atualizada e seguram as dicas do tutorial.
- Os partygoers correm pelo corredor (1,7 m/s) e visitam mais vezes (primeira
  visita entre 9 e 16 s, depois a cada 16 a 40 s).
- **Espectador (telão)**: um terceiro computador abre
  `espectador.html?sala=CÓDIGO` (ou digita o código) e vê as duas telas lado
  a lado, explorador à esquerda e operador à direita. Cada jogador transmite a
  própria tela com o som do jogo (incluindo no Quest) e a voz em separado, então
  cada voz toca uma vez e o som de cada um fica do seu lado. O espectador pode
  abrir o microfone para falar com os dois (botão de mute; a voz dele chega
  limpa, sem o efeito de rádio) e muda a resolução (240p a 720p) e o fps (10 a
  30) ao vivo; `&res=240&fps=10` já entra mais leve. A trilha toca nos dois
  jogos, então aparece duas vezes, uma de cada lado. O vídeo precisa da conexão
  direta: no plano B (pelo servidor) o espectador não recebe as telas. A tela
  do operador mostra quantos estão assistindo.

## Vertical slice do duo (3 minutos e meio)

As fases 1, 2 e 3 somam uns 3 min 30 s. `node tools/slice-time.mjs [NAV]` simula
o explorador indo até a porta (com as paredes, a jaula e a varredura do roteiro):
no caminho perfeito dá ~2 min 40 s; hesitando como quem é guiado pela voz
(NAV 2 a 2,2), entre 3 min 10 s e 3 min 40 s.

Para quem joga o cooperativo pela primeira vez (apresentações, testes com
público). Na tela inicial, **VERTICAL SLICE · 3 MIN 30** abre o mesmo painel de
papéis: o operador clica em SER O OPERADOR e o explorador digita o código, como
no duo normal. Quem decide o modo é a sala do operador; `?slice` na URL já abre
o painel nesse modo. A configuração fica em `SLICE` (`src/js/coop/coop-world.js`).

- **Lobby**: o operador já começa com o QPS conectado e o mapa no telão (sem
  o passo do QPS no tutorial). O explorador já vem com o relógio e o visor. Sem mesas, itens e
  paredes de treino nem telão de slides: uma placa de comandos por papel (cada
  ação com o comando do PC e o do VR lado a lado) e, no lobby do explorador,
  duas TVs (o umibozu e a Bactéria) e os arquivos dos partygoers e do repelente
  como placas fixas, sem o computador. Textos em `src/js/content/slice-content.js`.
- **Fase 1, a regra, nas Poolrooms**: alagado com nado e umibozu (o operador vê
  o mapa em verde-água e o umibozu quando ele chega perto). Um corte que sempre
  colapsa em parede e, logo depois, um corte com aviso longo, e o telão manda o
  operador correr até a VARREDURA.
- **Fase 2, mais funda, nas Poolrooms**: o umibozu caça de novo e a IA corta o
  caminho duas vezes com aviso curto (sem jaula, porque na água funda o
  explorador se afogaria preso).
- **Fase 3, o pico, nas Backrooms**: a lata do repelente e uma Água de Amêndoa
  ficam no caminho até a porta. Pegou a lata (ou passaram 28 s), a IA prende o
  explorador numa jaula e, ao mesmo tempo, um partygoer vem pelo corredor do
  operador: correr até a varredura ou fechar a porta, que gasta a energia do
  visor dele.
- **Final**: o corredor com os partygoers, o repelente, a porta abre e os
  créditos mostram o tempo, quantas vezes o labirinto tentou prender a dupla,
  as paredes que fecharam e as varreduras (também no telão do operador).
- 3 fases em vez de 5 e sem visitas aleatórias do partygoer. Sem o limbo do
  anjo: zerar a sanidade recomeça tudo da fase 1 para os dois (mesmos
  labirintos e roteiro; a lata e as garrafas voltam, a sanidade volta a 100%).
- A IA é roteirizada: não lê nem grava a tabela de Q-learning. A semente é
  fixa (`SLICE.seed`, ou `?semente=N`), então os labirintos são sempre os
  mesmos. O registro do estudo marca `mode: vertical-slice`.

## IBM Quantum

O navegador nunca recebe o token da IBM. A API Python em `backend/` é acessada
internamente pelo Caddy em `/api/measure`.

1. Copie `.env.example` para `.env`.
2. Preencha `IBM_QUANTUM_API_KEY` com a chave da IBM Quantum Platform.
3. Preencha `IBM_QUANTUM_INSTANCE` com a instância/CRN, se sua conta exigir.
4. Opcionalmente, defina `IBM_QUANTUM_BACKEND` para fixar um backend; vazio usa o
   backend operacional menos ocupado com pelo menos 12 qubits.
5. Rode novamente:

```bash
docker compose up --build
```

Sem uma chave válida, `/api/measure` usa o fallback local e o HUD mostra
`LOCAL-SIM`. Com a chave, o serviço envia um circuito de 12 qubits pelo
`SamplerV2` e mostra `IBM-QPU` junto do backend utilizado.

Cada medição é limitada por um intervalo mínimo para não consumir a cota do
plano gratuito a cada entrada e saída do raio de medição.

## Banco de medições (caminho padrão)

O jogo sorteia amostras de `src/data/quantum-bank.json`, sem depender da fila
ou da cota da IBM. O HUD mostra a origem verdadeira, por exemplo
`SIMULADOR EXATO` ou `QPU IBM_TORINO // JOB D4F9A1C2 // 24/11/2026`.
Para forçar a API ao vivo, abra a página com `?live`.

O circuito (`backend/quantum_circuit.py`) tem rotações RY por andar, cadeia de CX,
nova camada de RY, anel de CZ e RY final. O circuito anterior (H + CZ) produzia
distribuição exatamente uniforme; este tem distribuição não uniforme e
correlações entre qubits vizinhos. Convenção: o caractere `i` do bitstring é o
qubit `i`.

Regerar o banco:

```bash
python3 tools/pregen.py                 # simulador, sem credenciais
IBM_QUANTUM_API_KEY=... python3 tools/pregen.py --backend ibm   # QPU real (precisa de qiskit-ibm-runtime)
```

### Medir no hardware real pelo GitHub

1. Crie a chave em https://quantum.cloud.ibm.com (plano Open, gratuito).
2. Salve-a como secret `IBM_QUANTUM_API_KEY` em Settings > Secrets and variables > Actions
   (e `IBM_QUANTUM_INSTANCE`, se a conta tiver mais de uma instância).
3. Em Actions, abra **Medir no computador quântico (IBM)** e clique em **Run workflow**.

Os andares vão num único job (um PUB por andar). O workflow grava o banco com
backend, job ID, data, profundidade do circuito transpilado e a fidelidade em
relação à distribuição ideal, faz o commit no `main` e republica o site. Se a fila
demorar mais que o limite do workflow, rode de novo passando o `job_id` mostrado
no log: ele só baixa o resultado, sem gastar cota.

Testes: `npm test` (JavaScript) e, em `backend/`,
`python3 -m unittest discover -s tests -v` (circuito).

## Vertical slice da Fase 0

O protótipo recria a camada jogável observada no Quantum Backrooms: o painel de
telemetria acompanha `FLOOR`, `QPS`, `TICK`, estados candidatos e entropia da
grade; a medição do console colapsa os candidatos e atualiza a sanidade; e o
stream local abre estados superpostos entre medições.

Controles no desktop: `WASD` movimenta, `H` abre o painel do pulso, `Q` pega o
QPS, `E` pega e bebe a Almond Water (e abre o caderno do lobby), `Z` alterna o
Visor Zeta, `X` executa um salto de fase e `P` pausa o stream. No headset, os controladores usam
laser para apontar ao console e o gatilho mede o estado. Com as mãos, o Visor Zeta
liga e desliga com uma pinça (polegar e indicador) em qualquer ponto da testa, de uma têmpora à outra.
Com o visor ligado no VR, o mapa do QPS e o circuito quântico aparecem na parte
de baixo do campo de visão. No desktop, `H` e `M` mostram o Q-LINK e o mapa como
painéis fixos na tela, ao lado do painel do circuito.

Após a medição, o QPS revela uma posição de escadas válida no mapa. Ao entrar
no volume de chegada, o jogo salva o andar concluído, aplica uma transição e
gera o próximo andar. O progresso e a sanidade são restaurados pelo save local
`quantum-backrooms-save-v1`.

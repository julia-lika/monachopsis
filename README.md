# Monachopsis

Horror liminal em WebXR, sozinho ou em dupla: um explora no VR, o outro guia do PC.
Os labirintos nascem de medições num computador quântico da IBM, e uma IA aprende
a te encurralar. Você nunca está onde deveria estar.

- **Solo**: campanha de 10 andares, nas Backrooms (Nível 0) ou nas Poolrooms (Nível 37).
  O jogo só fica salvo no LUGAR SEGURO (poste com lâmpada e banco), um por andar
  (E no PC, encostar a mão no poste no VR).
- **Duo**: o explorador anda pelo labirinto no Meta Quest e o operador o guia do PC,
  conectados por WebRTC. A IA do labirinto aprende com Q-learning onde fechar o caminho.
- **Vertical slice**: versão de ~2 min 30 do duo, com uma fase de cada mapa (Poolrooms e Backrooms), para apresentações e testes com público. A IA de Q-learning joga de verdade (lê e grava a tabela, pré-treinada): decide quando jogar, qual jogada (cortes ou jaula) e onde, e é agressiva o bastante para o operador precisar varrer nas duas fases. O único momento roteirizado é a vinda do partygoer até o operador nas Backrooms.

### Quântico + aprendizado por reforço (duo e vertical slice)

- **Labirinto**: cada fase nasce de uma medição de 12 qubits gravada na IBM (`src/data/quantum-bank.json`); cada qubit decide uma região do mapa.
- **IA (Q-learning)**: escolhe esperar ou fechar o caminho (corte perto, no meio, longe, ou em superposição entre dois lugares) e aprende com a recompensa. Chega pré-treinada em partidas simuladas (`node tools/train-rl.mjs`, gera `src/data/rl-pretrained.json`) e continua aprendendo no navegador do operador (`?rl=novo` zera). O telão do operador mostra a escolha e os valores da tabela.
- **Colapso**: cada parede em superposição colapsa lendo o próximo resultado medido de um circuito quântico (`src/data/collapse-bank.json`, `backend/collapse_circuit.py`): 1 qubit em RY para "parede ou passagem" e 2 qubits emaranhados para "parede em A ou em B, nunca nas duas". Para medir de novo na IBM: Actions > "Medir o colapso das paredes (IBM)" ou `python3 tools/pregen_collapse.py --backend ibm`.

Feito com A-Frame e WebXR (antes se chamava Quantum Backrooms VR).

## Jogar

- Jogo: https://julia-lika.github.io/monachopsis/
- Entregas de cada semana: https://julia-lika.github.io/monachopsis/docs/semanas/
- Devlog: https://julia-lika.github.io/monachopsis/docs/devlog/

O jogo está em português e inglês: clique em PT / EN no canto superior direito do menu
(no VR, no botão IDIOMA do menu do headset) ou abra com `?lang=en`. As frases em inglês
ficam em `src/js/i18n-en.js`, indexadas pela frase original em português.

## Rodar localmente

```bash
docker compose up --build
```

Abra `https://localhost:8443` e aceite o certificado local do Caddy. A pasta `src/`
é montada no contêiner, então basta recarregar o navegador depois de editar.

Por padrão o jogo usa o banco de medições pré-gerado (`src/data/quantum-bank.json`).
Para medir ao vivo na IBM, copie `.env.example` para `.env`, preencha
`IBM_QUANTUM_API_KEY` e abra o jogo com `?live`. Sem chave, a API usa um simulador local.

## Testes

```bash
npm test                                                    # JavaScript
cd backend && python3 -m unittest discover -s tests -v      # circuito quântico
```

## Estrutura

- `src/`: o jogo (A-Frame/WebXR)
- `backend/`: API Python que fala com a IBM Quantum
- `tools/`: geração do banco de medições e simulações
- `docs/`: site de documentação (Docusaurus)

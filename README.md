# Monachopsis

Horror liminal em WebXR, sozinho ou em dupla: um explora no VR, o outro guia do PC.
Os labirintos nascem de medições num computador quântico da IBM, e uma IA aprende
a te encurralar. Você nunca está onde deveria estar.

- **Solo**: campanha de 10 andares, nas Backrooms (Nível 0) ou nas Poolrooms (Nível 37).
  O jogo só fica salvo no interfone do homem das cavernas de papelão, um por andar
  (E no PC, encostar a mão no VR).
- **Duo**: o explorador anda pelo labirinto no Meta Quest e o operador o guia do PC,
  conectados por WebRTC. A IA do labirinto aprende com Q-learning onde fechar o caminho.
- **Vertical slice**: versão de 2 min 30 do duo, com uma fase de cada mapa (Poolrooms e Backrooms), para apresentações e testes com público. O roteiro marca o tempo de cada momento e a mesma IA de Q-learning escolhe onde cortar.

No duo e no vertical slice os labirintos de cada fase também saem das medições gravadas no computador quântico da IBM (o mesmo banco do solo), e as paredes da IA colapsam pela regra de Born.

Feito com A-Frame e WebXR (antes se chamava Quantum Backrooms VR).

## Jogar

- Jogo: https://julia-lika.github.io/monachopsis/
- Entregas de cada semana: https://julia-lika.github.io/monachopsis/docs/semanas/
- Devlog: https://julia-lika.github.io/monachopsis/docs/devlog/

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

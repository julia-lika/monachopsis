---
title: Roteiro da rodada de demo
sidebar_label: Roteiro da demo
sidebar_position: 2
---

# Roteiro da rodada de demo

![Telão do operador com as 12 moedas do QPS](./arquivos/telao-moedas.jpg)

## Resumo

A demo da mesa é o **vertical slice do cooperativo**: duas pessoas da banca jogam juntas, uma no Meta Quest (explorador) e outra no notebook (operador). As fases duram cerca de 2 min 30 s e, com a apresentação e a conversa no fim, cada rodada cabe em **5 minutos**.

O slice foi feito para isso: tem uma fase nas Poolrooms e uma nas Backrooms, sempre os mesmos labirintos, a IA de Q-learning jogando de verdade e um resumo da partida nos créditos. Assim toda rodada tem o mesmo tamanho e passa pelos cinco critérios da avaliação.

Se aparecer só uma pessoa, ela joga de explorador e eu faço o operador. O modo solo fica como segunda opção para quem quiser ver a campanha.

## Montagem da mesa

| Posto | Equipamento | O que abrir |
| --- | --- | --- |
| Operador | Notebook com fone e microfone | [julia-lika.github.io/monachopsis/?slice](https://julia-lika.github.io/monachopsis/?slice), papel Operador; anotar o código da sala |
| Explorador | Meta Quest carregado, área livre de 2 x 2 m | Mesmo link no navegador do Quest, papel Explorador, com o código da sala |
| Espectador (opcional) | Monitor ou TV virada para a fila | `espectador.html` do mesmo site, com as duas telas e o áudio |

**Antes de abrir a mesa**

- [ ] Quest e notebook carregados, carregador na mesa
- [ ] Uma partida inteira testada na rede do local (se a rede bloquear a conexão direta, o jogo passa pelo servidor)
- [ ] Volume do Quest alto o bastante para o barulho da sala
- [ ] Idioma em PT (botão PT / EN no menu)
- [ ] Lente do Quest limpa
- [ ] Vídeos de gameplay à mão como plano B
- [ ] Ficha de critérios aberta para anotar os comentários da banca

## Roteiro de uma rodada (5 min)

| Tempo | O que acontece | O que eu falo |
| --- | --- | --- |
| 0:00 | A banca chega na mesa | "Monachopsis é um terror liminal em VR para duas pessoas. Um explora o labirinto no Quest, o outro guia do PC. O labirinto nasceu de medições num computador quântico da IBM e uma IA aprende a fechar o caminho." |
| 0:30 | Escolher os papéis e colocar o Quest em quem explora | "Explorador, você não tem mapa, só o visor e a voz do parceiro. Operador, você vê tudo, mas não sai da sala." |
| 0:45 | Lobby: os dois apertam PRONTO e a fita de treinamento ensina cada comando (ou pulam o tutorial, se já jogaram) | No VR: "marcha no lugar para andar; balançando os braços, você corre." Para o operador: onde fica a VARREDURA. |
| 1:15 | Fase 1, Poolrooms: as 12 moedas giram e pintam o mapa no telão | "Cada moeda é um qubit medido na IBM. Deu 1, vira sala aberta; deu 0, corredores. Esse mapa foi decidido num computador quântico." |
| 1:30 | O explorador nada, o umibozu caça e o Visor Zeta mostra o monstro em lilás atrás da parede | "O visor gasta energia, use quando precisar." Apontar o LUGAR SEGURO: ali nada encosta nele. |
| 2:00 | O telão mostra a jogada da IA; parede roxa em superposição; o operador vai até a VARREDURA | Para o operador: "a IA escolheu cortar o caminho, varre antes de colapsar." Para a banca: "o colapso lê o resultado de um circuito quântico, não um aleatório comum." |
| 2:45 | Fase 2, Backrooms: o Skin Stealer gigante; o explorador pega a lata de repelente | Deixar os dois conversarem e só interferir se travarem: "operador, fala para ele onde está a saída." |
| 3:15 | Um partygoer vem pelo corredor até a sala do operador (o único momento roteirizado) | "Fecha a porta!" A porta precisa ficar fechada 10 s, e porta e luz gastam energia. |
| 3:45 | O explorador chega na sala do operador, borrifa o repelente e os dois se encontram; resumo da partida nos créditos | Ler o resumo em voz alta (tempo, jogadas da IA, paredes, varreduras). "Ela aprendeu com vocês agora." |
| 4:15 | Tirar o Quest e conversar rápido | Perguntar "o que você sentiu quando a parede ficou roxa?" e "o operador conseguiu te guiar?", e anotar as respostas. |

Se a rodada atrasar, corto a explicação das moedas e fico só com a frase do colapso, que já cobre a parte quântica.

## Como cada critério aparece na demo

| Critério | Momento que mostra | Em uma frase |
| --- | --- | --- |
| **Inovação** | As 12 moedas pintando o mapa e a parede roxa colapsando | O labirinto e o colapso das paredes vêm de medições num computador quântico da IBM (ibm_fez), e uma IA de Q-learning escolhe onde criar a incerteza. |
| **Implementação** | A partida inteira rodando no navegador do Quest e do PC, conectados direto | WebXR com A-Frame, sem instalar nada; os dois navegadores se falam por WebRTC, com voz na mesma conexão, e o jogo passa pelo servidor se a rede bloquear. |
| **Roteiro** | O explorador sem mapa, o operador preso na sala e o partygoer na porta | Os dois precisam um do outro: quem vê o mapa não pode andar e quem anda não vê o mapa. O slice termina quando eles se encontram. Para quem quiser mais, há a campanha solo de 10 andares atrás de uma agente desaparecida. |
| **Interatividade** | Marchar no lugar, Visor Zeta, VARREDURA, porta do corredor e voz | No VR você anda com o corpo; o operador corre até a varredura e segura a porta. Cada ação gasta energia. |
| **Assets** | Poolrooms com o umibozu, Skin Stealer, partygoer e texturas do Nível 0 | Modelos, texturas e sons abertos, todos creditados e otimizados para o Quest (o Skin Stealer foi de 36,9 mil para 4,4 mil triângulos). |

Os créditos de cada asset estão no `src/assets/README.md`, caso perguntem a licença.

## Perguntas prováveis da banca

| Pergunta | Resposta curta |
| --- | --- |
| O computador quântico roda ao vivo? | Não durante a partida. As medições foram feitas antes na IBM e ficam gravadas com o job e o backend; o jogo também consegue medir ao vivo com `?live` e uma chave da IBM. |
| Por que quântico e não um aleatório comum? | Os qubits são correlacionados pelo circuito, então regiões vizinhas tendem a se fundir. E a parede dupla usa dois qubits emaranhados: abre em A ou em B, nunca nas duas. |
| A IA aprende mesmo? | Sim. É Q-learning em tabela: chega pré-treinada em partidas simuladas e continua aprendendo no navegador do operador. |
| A IA pode deixar o jogo impossível? | Não. Regras de segurança sempre deixam um desvio, e a jaula some sozinha. |
| Por que duas pessoas? | A incerteza vira conversa: um vê o mapa, o outro vive dentro dele. |
| Dá para jogar sozinho? | Sim, a campanha solo tem 10 andares nas Backrooms e nas Poolrooms, com salvamento no LUGAR SEGURO. |
| Roda em quê? | Meta Quest pelo navegador e qualquer PC com navegador, sem instalar nada, em português e inglês. |
| O que vem a seguir? | Testes com público usando este mesmo slice e a submissão como demo interativa no CHI 2027 (prazo 21/01/2027). |

## Plano B

Se algo falhar na mesa, troco de plano em vez de depurar na frente da banca.

| Se acontecer | Faço |
| --- | --- |
| O Quest não conecta na sala | Recarrego os dois lados com um código novo; se não for, o explorador joga no PC (WASD e mouse) |
| A internet do local cai | Rodo local com `docker compose up --build` e abro `https://localhost:8443` |
| O Quest fica sem bateria ou trava | Mostro o vídeo de gameplay e a pessoa joga o modo solo no PC |
| Ninguém quer colocar o headset | A pessoa joga de operador e eu exploro |

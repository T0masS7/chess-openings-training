# Relatório da versão 7.4

Voltar atrás nas partidas contra o bot, e treinar contra uma abertura. As linhas, os níveis e o motor não mudaram. O relatório anterior está em [RELATORIO-V7.3.md](RELATORIO-V7.3.md).

## 7.4.1: três correções

- **Jogada neutra.** Com a partida já decidida (mais ou menos a partir de 6 peões de diferença), uma jogada que perde 2 peões ou mais leva um traço cinzento, "Neutra". Não conta como erro: não vai para "Os meus erros", não se marca na lista nem no gráfico, e no resumo tem uma fila só dela. Se deixares dar mate, continua a ser "Imprecisa".
- **O ícone e o texto dizem sempre o mesmo**, durante a partida, no fim, a rever, nos erros e nas linhas. Uma jogada do teu repertório diz "Da teoria" nos dois sítios.
- **`npm run atras`** falhava muitas vezes (5 em 8, medido outra vez), porque o bot podia responder outra coisa. Agora as respostas dele estão marcadas: 12 corridas seguidas, todas certas. Com a app antiga, o mesmo ensaio falha logo no ícone que não era o do texto.

![No telemóvel, uma jogada da teoria e uma neutra; no PC, a mesma jogada neutra](capturas/v741-neutra.webp)

## O que mudou para ti

**Voltar atrás**, em qualquer partida contra o bot:

- Tira a resposta do bot e a tua jogada. Podes repetir até ao começo, e também depois do mate ou de desistir.
- Se estiveres a ver uma jogada antiga, o botão passa a "Jogar a partir daqui".
- Depois de um erro, o botão muda de cor. Não te diz a resposta.
- Conta como ajuda: não entra no rating nem na precisão média. O erro fica guardado uma só vez, e a partida guardada também não se repete.
- Um toque duplo tira só uma jogada.

**Treinar contra uma abertura**, em Praticar → Jogar:

- Escolhes a abertura, a variante e, se quiseres, a linha. Ou carregas em "Surpreende-me".
- O bot segue a linha. Se saíres dela, procura outra da mesma abertura. Sem nenhuma, joga como o Adversário realista. Só to diz no fim.
- "Desde a primeira jogada" avisa quando já não dá para chegar à variante, e deixa-te mudar.
- No fim vês até onde seguiram, quem saiu, a melhor resposta e as armadilhas por onde passaste. Se tiveres uma linha tua para essa posição, há um botão para a treinar.

## Capturas

![Voltar atrás no telemóvel: depois de um erro, a nota, uma jogada antiga e o fim](capturas/v74-atras-telemovel.webp)

![Treinar contra uma abertura no telemóvel: a lista, a escolha, o aviso e o fim](capturas/v74-contra-telemovel.webp)

No PC: [a partida e a lista](capturas/v74-pc.webp) e [o fim](capturas/v74-pc-fim.webp). As partidas são inventadas.

## Como foi testado

| O quê | Resultado |
|---|---|
| `npm test` | 963 testes certos |
| O bot segue a linha até ao fim | Nas 310 linhas, nos dois começos |
| "Já na variante" deixa ao bot pelo menos 2 jogadas da linha | Nas 310 |
| `npm run contra` | Uma partida contra cada uma das 20 aberturas, nos dois começos |
| `npm run atras` | Roque, en passant, promoção, repetição, mate, desistir e bot a pensar |
| `npm run migracao` | Da 7.2 e da 7.3, com um separador antigo aberto, sem perder nada |
| `npm run larguras` | 32 ecrãs em 6 larguras: nenhum alarga a página |
| `npm run movimento` | Certo |

Fluidez, com 150 jogadas e o processador 4 vezes mais lento (`npm run fluidez`). Ficou igual:

| | PC, 7.3 | PC, 7.4 | Telemóvel, 7.3 | Telemóvel, 7.4 |
|---|---|---|---|---|
| Trabalho para juntar uma jogada | 101 ms | 104 ms | 98 ms | 99 ms |
| Pior paragem ao juntar | 44 ms | 39 ms | 41 ms | 40 ms |

Peso da app: 4 137 708 bytes (mais 22 KB do que a 7.3). Comprimida, 2 151 540.

## O que o revisor independente encontrou

Nenhuma perda de dados, e o "Voltar atrás" estava certo. O resto era quase tudo da parte nova contra uma abertura. As correções foram verificadas por mim, com testes novos; o revisor não as voltou a ver.

| Ponto | O que fiz |
|---|---|
| O cartão de algumas variantes mostrava a linha toda, e numa delas era uma armadilha | Corrigido: mostra só o que já vem feito |
| Os avisos de "saíste do caminho" faltavam em várias variantes, ou apareciam sem razão | Refeito, e testado em todas as variantes |
| Uma abertura importada parecida com uma da app baralhava os avisos | Corrigido |
| No fim, a linha que o bot seguia podia vir trocada | Corrigido |
| "X perdia" nem sempre era verdade | Agora diz "o bot esperava X" |
| Com 1.e4 c5 dizia que tinham seguido o King's Gambit, e contava | Agora diz que a abertura não chegou a aparecer, e não conta |
| Depois de desistir com o motor avariado, ficava o botão "Tentar outra vez" | Corrigido |
| Voltar atrás e acabar mais cedo não trocava a partida guardada | Corrigido |
| Frases pouco claras no fim | Reescritas |
| Duas linhas têm "armadilha" no nome, à vista (Italian e Smith-Morra) | Ficou assim: são armadilhas tuas contra o bot, e não dele |
| Testes que não apanhavam estes casos | Juntei-os |

## Bom saber

- Se importares uma linha muito curta, "Já na variante" começa do princípio, porque o bot precisa de ter jogadas para fazer.
- Ao juntar os dados de dois aparelhos, nas vezes que treinaste contra cada abertura fica o número maior, e não a soma.

## Por confirmar

Tudo isto foi medido no Chromium de um computador, com o tamanho de um telemóvel. Falta experimentar num iPhone a sério.

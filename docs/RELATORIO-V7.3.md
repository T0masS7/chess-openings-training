# Relatório da versão 7.3

Só aspeto e fluidez. As linhas, os níveis, o progresso e o motor não mudaram. O relatório da 7.0 à 7.2 está em [RELATORIO-V7.md](RELATORIO-V7.md).

## O que mudou para ti

| Antes (7.2) | Agora (7.3) |
|---|---|
| Ícones pequenos, com formas pouco conhecidas | A notação do xadrez (?!, ? e ??), coroa, polegar, certo, folha e X, num azulejo igual para todos |
| A barra apagava-se e mexia-se duas vezes por jogada | Fica no valor anterior e mexe-se uma vez. O número acompanha-a |
| A lista era feita de novo a cada jogada | Só entra a jogada nova. No PC é uma tabela |
| O "Porquê?" empurrava as setas ◀ ▶ | As setas estão logo abaixo do tabuleiro, e nada as empurra |
| "Reduzir movimento" só valia para a barra | Vale para tudo |

Na revisão e no fim da partida, a lista mostra o ícone das jogadas que interessam. Um erro por resolver não leva ícone.

## Capturas

![Os 8 ícones no tabuleiro e na lista, em claro, em escuro e em cinzento](capturas/v73-icones.webp)

[Telemóvel, antes e depois](capturas/v73-telemovel.webp) e [PC em modo escuro](capturas/v73-pc.webp). As partidas são inventadas.

## Fluidez

Partida de 150 jogadas, com o processador 4 vezes mais lento (`npm run fluidez`):

| | PC, antes | PC, agora | Telemóvel, antes | Telemóvel, agora |
|---|---|---|---|---|
| Trabalho para juntar uma jogada | 200 ms | 150 ms | 200 ms | 109 ms |
| Pior paragem ao juntar | 220 ms | 69 ms | 214 ms | 51 ms |
| Botões criados por jogada | 285 | 1 | 285 | 1 |
| Trabalho por jogada, com as setas depressa | 28,0 ms | 28,1 ms | 22,6 ms | 23,4 ms |
| Imagens atrasadas, com as setas depressa | 1,6% | 1,2% | 6,3% | 0,4% |

- Os valores variam de uma vez para a outra, às vezes 20%. Servem para comparar as duas versões medidas na mesma altura.
- Ao juntar jogadas, as imagens atrasadas ficaram na mesma: 6% a 8%. São é mais curtas.
- Peso da app: 4 115 891 bytes (mais 6 KB do que a 7.2). Comprimida, 2 144 200.

## O que o revisor independente encontrou

Nada grave.

| Ponto | O que fiz |
|---|---|
| Num portátil baixo, abrir o "Porquê?" fazia deslizar a página e mexia os botões | Corrigido. O ensaio passou a testar 1366×657 |
| No treino de linhas, a barra não mostrava o valor provisório | Corrigido |
| Num telemóvel baixo, o tabuleiro saltava com mensagens de três linhas | Corrigido |
| As setas depressa pesavam mais do que na 7.2 | Corrigido: ver a tabela de cima |
| Este relatório ainda era o da versão 7 | Corrigido |
| Num telemóvel com o ecrã baixo (664 px), a lista fica escondida atrás dos botões | Ficou assim: em troca, vêem-se as setas, o valor e o "Porquê?". Com 797 px ou mais, vê-se tudo |
| Com "mate em 2 → mate em 1", a frase passa para duas linhas e empurra a lista | Ficou assim: só acontece com mates, e as setas não se mexem |

## Por confirmar

Tudo isto foi medido no Chromium de um computador. Falta experimentar num iPhone a sério, no Safari, e com um leitor de ecrã real.

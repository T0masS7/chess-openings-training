# Estado da versão 7

## 7.5 (completa, branch `claude/youthful-galileo-2guazo`)

Progresso à vista, "Porquê?" em tudo, precisão mais honesta e resumo primeiro. O Elo ficou escondido. Plano aprovado, com as notas dele, em
[PLANO-V7.5.md](PLANO-V7.5.md). Ele disse para seguir até publicar, só com tudo verde.

- [x] 0. Base: 970 testes verdes, e o que a 7.4 deixa num aparelho (`testes/dados/aparelho-v7.4.json`, inventado)
- [x] 1. A: barra em duas partes, passos de cada linha e o que mudou no fim (`src/interface/passos.ts`, `passosDaLinha`)
- [x] 2. A: guardar sem perder ao fechar a app (`src/progresso/a-meio.ts`). `npm run fechar` acaba uma linha, fecha logo a app e
  volta a abri-la, num separador e como app instalada. Antes, com uma jogada fora da linha e o motor a meio, a linha perdia-se
- [x] 3. C: amostra nova, calibração e tabela antes/depois. As 2322 partidas estão medidas em `scripts/dados/medidas-lichess.txt`
  (a amostra sai sempre igual com `npm run amostra -- /caminho/amostra.txt`). `npm run ajustar-rating` faz a tabela
- [x] 4. C: a conta nova na app (`rating.ts`, `meu-nivel.ts`, `nivel-jogado.ts`), com os números finais em `calibracao.ts`.
  **O travão disparou:** só pelas jogadas, a conta nova falha mais do que a antiga entre 400 e 1000 (652 contra 605 numa partida). Como combinado, o Elo e o
  "dentro do teu nível" estão escondidos (`MOSTRAR_ELO`, em `calibracao.ts`). A precisão e o normal para o nível ficam
- [x] 5. B: "Porquê?" em qualquer jogada, tua ou dele: toca-se nela na lista, no gráfico ou no texto por baixo do tabuleiro. A
  meio de uma partida contra o bot pergunta-se antes, e conta como ajuda. Há uma só regra para o que ainda não se pode
  mostrar: `respostaEscondida` e `semRespostas`, em `src/partidas/revisao.ts`. Testado com `npm run porque`
- [x] 6. D: o resumo primeiro. É um ecrã inteiro (`fim-da-partida.ts` e `resumo-partida.ts`), igual na revisão e contra o bot.
  A mesa esconde o tabuleiro com `noResumo`. `npm run resumo` confirma que abre sozinho, que não abre com um toque antes, que
  cabe no telemóvel e que não mostra a resposta dos erros por resolver
- [x] 7. Todos os ensaios verdes: `npm test` (1029), `larguras`, `fluidez`, `movimento`, `resumo`, `atras`, `migracao` (7.2, 7.3 e
  7.4.1), `porque`, `contra`, `praticar`, `armadilhas` e `fechar`
- [x] 8. Revisor independente, correções e publicação com push normal na `main`. O revisor encontrou 1 ponto grave (o cartão da abertura dizia a
  resposta de um erro por resolver), 4 médios e 7 pequenos. Estão no
  [relatório](RELATORIO.md), com o que se fez a cada um

Próximo passo: ele experimentar no iPhone. Se quiser o Elo de volta, é preciso uma conta que falhe menos do que a antiga entre
400 e 1000. As medidas ficam guardadas, por isso experimentar outra conta demora segundos (`npm run ajustar-rating`).

## 7.4.1 (completa, branch `claude/beautiful-bell-baxadn`)

Três correções que ele pediu depois de usar a 7.4:

- [x] 1. Com a partida já decidida, uma jogada que perde 2 peões ou mais é **neutra** (`efeitoDe`, em `efeito.ts`): traço cinzento, e não conta como erro
- [x] 2. O ícone no tabuleiro e o texto por baixo saem da mesma `classe` (`avaliarJogada`). Cada ecrã só diz que jogada leva o ícone (`comIcone`)
- [x] 3. `npm run atras` usa um bot com as respostas marcadas (`botDeRespostas`, em `scripts/ensaio.ts`). As contas continuam a ser do Stockfish
- [x] 4. Testado: `npm test` (970), `contra`, `larguras`, `migracao` (7.2 e 7.3), `porque`, `praticar`, `armadilhas`, `movimento` e `fluidez`
- [x] 5. Publicação com push normal na `main`

Depois da 7.4.1, só nos ensaios: `npm run resumo` também tem respostas marcadas. Tinha falhado uma vez ("só consegui fazer 3
jogadas"), e não se chegou a saber a causa. Encontrou-se um defeito no próprio ensaio: ao mudar de ecrã, a app ignora os
toques durante 350 ms (`palco.ts`), e ele jogava cedo demais e saltava a jogada sem dizer nada. Se voltar a falhar, ficam em
`ensaios-falhados/` a captura, o erro e o que estava no ecrã (`guardarFalha`, em `scripts/ensaio.ts`). A pasta não vai para o repositório.

## 7.4 (completa, branch `claude/beautiful-bell-baxadn`)

Voltar atrás nas partidas contra o bot, e treinar contra uma abertura. Plano aprovado, com as notas dele, em
[PLANO-V7.4.md](PLANO-V7.4.md).

- [x] 0. Medir a 7.3 (`npm run fluidez`) e guardar o que a 7.2 e a 7.3 deixam num aparelho (`testes/dados/`)
- [x] 1. A: voltar atrás e jogar a partir daqui, durante a partida, e os botões novos
- [x] 2. A: depois do fim, partida guardada, erros e médias (`npm run atras`, no telemóvel e no PC)
- [x] 3. B: a lógica do bot, sem ecrãs (`src/praticar/contra-abertura.ts` e `contra-registo.ts`), testada nas 310 linhas
- [x] 4. B: os três ecrãs (`ecra-contra.ts`, `ecra-contra-jogar.ts`) e a partida, que aceita um bot de fora
- [x] 5. B: o fim (`explicar-contra.ts`), o registo, "Outra vez", "Outra variante" e treinar a minha linha. `npm run contra`
  joga contra as 20 aberturas, nos dois começos
- [x] 6. Revisor independente: nenhuma perda de dados, 14 pontos. Estão no [relatório](RELATORIO-V7.4.md), com o que se fez a cada um
- [x] 7. Tudo testado outra vez, e publicação com push normal na `main`

Próximo passo: ele experimentar no telemóvel. Falta confirmar no Safari do iPhone.

Medida da 7.3, com 150 jogadas e o processador 4 vezes mais lento: 92 ms por jogada no PC e 83 ms no telemóvel.

## 7.3 (completa, branch `claude/dazzling-mendel-onr63u`)

Só aspeto e fluidez. Plano aprovado, com as notas dele, em [PLANO-V7.3.md](PLANO-V7.3.md).

- [x] 0. Medir a 7.2 (`npm run fluidez`; com a pasta de uma versão antiga, mede as duas)
- [x] 1. Imagem dos 3 conjuntos de ícones, e a captura do telemóvel com as setas em cima. Escolheu o 2 (Peças), com certo, polegar e X
- [x] 2. Barra de vantagem (`barra-vantagem.ts`, `mesa.aCalcular`)
- [x] 3. Lista das jogadas (`lista-jogadas.ts`), e `Jogo` num commit à parte
- [x] 4. Textos com suavidade e "reduzir movimento" (`movimento.ts`)
- [x] 5. Ensaios: `npm run movimento` (novo) falha se alguma coisa saltar; `npm run fluidez` mede
- [x] 6. Revisor independente: nada grave, 7 pontos. Corrigidos 5; os outros 2 estão explicados no [relatório](RELATORIO-V7.3.md)
- [x] 7. Ícones em `sinais.ts`, os outros conjuntos fora do código, tudo testado outra vez
- [x] 8. Publicação com push normal na `main`

Próximo passo: ele experimentar no telemóvel. Falta confirmar no Safari do iPhone.

Medida da 7.2, com 150 jogadas e o processador 4 vezes mais lento: juntar uma jogada custa cerca de 150 ms de trabalho e
cria 285 botões. Reler o histórico em `Jogo` é uma boa parte: 6,5 ms sem abrandar, a meio da partida.

Este ficheiro serve para continuar o trabalho a meio. Atualiza-se no fim de cada etapa. O plano completo e aprovado está
em [PLANO-V7.md](PLANO-V7.md). As 13 armadilhas, tal como chegaram, estão em `docs/recebido/armadilhas.pgn`.

## Partes

- **7.0** (`claude/v7-0-partidas`): perceber as minhas partidas.
- **7.1** (`claude/v7-1-armadilhas`): repertório e armadilhas.
- **7.2** (`claude/v7-2-treino`): treino mais real.

Cada parte tem um branch. Publica-se com push normal na `main`, só com tudo verde e depois de um revisor independente.
Houve uma tarefa agendada, de hora a hora, para retomar o trabalho se ele parasse. Apaga-se no fim.

## Peso e tempo de análise

| Versão | `dist` | Comprimida (tar.gz) | Analisar 80 meias-jogadas |
|---|---|---|---|
| 6.2.0 | 3 626 854 bytes | 1 956 137 bytes | 4,4 s (9 em 10 até 7,2 s) |
| 7.0.0 | 3 659 381 bytes | 1 969 213 bytes | 5,8 s (9 em 10 até 10,9 s) |
| 7.1.0 | 3 697 609 bytes | 1 977 531 bytes | igual: a análise não mudou |
| 7.2.0 | 4 109 959 bytes | 2 140 275 bytes | igual: a análise não mudou |
| 7.3.0 | 4 115 891 bytes | 2 144 200 bytes | igual: a análise não mudou |
| 7.4.0 | 4 137 708 bytes | 2 151 540 bytes | igual: a análise não mudou |
| 7.4.1 | 4 137 510 bytes | 2 148 185 bytes | igual: a análise não mudou |

O tempo é de 12 partidas do Lichess entre 500 e 900, com um só motor neste computador (`npm run tempo`). Num telemóvel
demora mais. A 7.0 demora mais porque também vê com calma os erros dele.

## 7.0

- [x] A. Página que alarga com textos longos. `npm run larguras` abre 17 ecrãs em 6 larguras (precisa do Playwright)
- [x] B1. Sequência do motor e motivo (`src/explicar/`). Ver "Prova do motivo"
- [x] B2. Ícones na casa (`src/interface/sinais.ts`) e setas próprias (`Tabuleiro.sinais`)
- [x] B3. Painel "Porquê?" (`src/interface/painel-porque.ts`) na revisão, nos erros, contra o bot e nas linhas. `npm run porque` experimenta-o no navegador, e `npm run resumo` contra o bot
- [x] C1. Contas do resumo: precisão, contagens, fases, oportunidades perdidas (`src/partidas/precisao.ts`, `fases.ts`, `resumo.ts`)
- [x] C2. Análise dos dois lados e campos novos guardados (relógio, tipos de erro, `espelho-4`)
- [x] C3. Rating calibrado com 1000 partidas do Lichess (`src/partidas/rating.ts`, contas em `docs/NIVEIS.md`). Falha 538 numa
  partida e 212 em dez: por isso destaca-se o das últimas 10
- [x] C4. Ecrã do resumo (`src/interface/resumo-partida.ts` e `fim-da-partida.ts`), na revisão e contra o bot. `npm run resumo`
  experimenta-o no navegador
- [x] Revisor independente: nada grave, 8 pontos médios e 9 pequenos. Corrigidos todos menos um: apagar partidas, voltar a
  trazê-las e revê-las conta as falhas duas vezes no diário. Por isso, o resumo da semana (7.2) conta pelas partidas
- [x] Ensaio de migração da 6.2 para a 7.0 (PC, telemóvel, sem internet, separador antigo aberto)
- [x] Publicação

### Prova do motivo (meta: 90%)

Puzzles do Lichess que não serviram para afinar as regras. Mate, garfo e descoberta comparam-se com os temas do
Lichess (`npm run motivos`). Os outros três, que o Lichess marca mal ou não tem, confirmam-se no tabuleiro e no
Stockfish a pensar mais fundo (`npm run confirmar-motivos`): a frase é verdade, e ganha mesmo o material?

| Motivo | Certo | Casos |
|---|---|---|
| Mate | 99,8% | 3125 |
| Ataque à descoberta | 94,3% | 280 |
| Garfo | 91,1% | 664 |
| Cravada | 96,2% | 53 |
| Peça sem defesa | 96,0% | 100 |
| Material | 98,0% | 100 |

Só pelos temas do Lichess, "peça sem defesa" ficava em 73% e "cravada" em 81%. A mensagem do commit 8a2f196 diz
"provado", mas nessa altura faltava ainda a segunda medição, que é esta.

## 7.1

- [x] D. 8 linhas novas aos 400, sem corte: 6 da London (2...Cc6) e 2 da Caro-Kann (2.f4)
- [x] E. 13 armadilhas (`Variante "Armadilhas"`), com `[Queda]`, `[SeNaoCair]`, "Escapar" e "Perigos para ti"
  (`src/interface/ecra-escapar.ts`, sobre o ecrã comum `ecra-posicoes.ts`, que também serve "Os meus erros")
- [x] 8 linhas para quando ele não cai. Tabela de tudo em `docs/LINHAS-V7.md`
- [x] `npm run armadilhas` experimenta tudo no navegador
- [x] Revisor independente: o xadrez das linhas está certo. Um ponto grave (duas linhas já sabidas deixavam de se ver aos
  400), um botão que apagava a pista e nove textos ou números errados. Tudo corrigido, com testes
- [x] Erro antigo, encontrado no ensaio: se a mensagem crescesse e empurrasse o tabuleiro, o toque acertava na casa errada
- [x] Verificações finais (testes, `validar`, ensaios no navegador, migração da 6.2 e da 7.0) e publicação

## 7.2

- [x] F. Adversário realista: livro de aberturas e perfil de erros por faixa (`src/bot/livro/`, `livro.ts`, `perfil.ts`,
  `realista.ts`). No fim diz até onde seguiste o repertório (`src/interface/explicar-saida.ts`). Ver "O adversário realista"
- [x] G. 10 jogadas seguras (`src/praticar/seguras.ts`, `ecra-seguras.ts`): no fim de uma linha e em Praticar
- [x] H. Castiga o erro (`src/praticar/castigar.ts`, `ecra-castigar.ts`): séries de 5
- [x] I. Resumo da semana (`src/progresso/semana.ts`, `painel-semana.ts`), em Progresso, e um aviso por semana no início
- [x] J. "Ganha o que estava ganho" (`ganhos.ts`), "Tempo para pensar" (`src/partidas/tempo.ts`) e "Posso comer?"
  (`posso-comer.ts`)
- [x] `npm run praticar` experimenta tudo no navegador
- [x] Revisor independente: 3 pontos graves, 6 médios e 8 pequenos. Tudo corrigido, com testes, menos um pequeno (último ponto)
  - Graves: "10 jogadas seguras" acusava quem só tinha deixado passar uma peça de graça. "Ganha o que estava ganho" voltava a
    contar os erros antigos dessa partida em "Os meus erros". O adversário realista usava o livro em partidas começadas a meio
  - Médios: "Posso comer?" dizia "compensa" quando havia coisa pior ou um mate melhor (agora as perguntas estão em
    `src/praticar/capturas.json`, confirmadas no Stockfish por `npm run capturas`). Frases falsas na semana e no "Tempo para
    pensar". A semana prendia o ecrã com 100 partidas. "Seguras" aceitava peças dadas quando estavas muito à frente
  - Por corrigir: um separador antigo da 7.1 que grave as preferências apaga a data do aviso da semana. Só atrasa o aviso 7 dias
- [x] Verificações finais (testes, ensaios no navegador, migração da 6.2, 7.0 e 7.1) e publicação. O `validar` não foi preciso:
  as linhas são as mesmas da 7.1

### O adversário realista

| Nível | Precisão dele / das pessoas | Erros graves em 100 jogadas, ele / pessoas | Contra o nível abaixo |
|---|---|---|---|
| 400 | 66 / 64 | 7,1 / 9,5 | |
| 700 | 73 / 74 | 6,3 / 8,0 | 36 em 60 |
| 1000 | 76 / 76 | 5,7 / 6,7 | 38,5 em 60 |
| 1500 | 79 / 81 | 5,1 / 5,7 | 18 em 30 |
| 2000 | 85 / 86 | 4,0 / 3,4 | 23,5 em 30 |

Medido com `npm run realista` (40 partidas nos níveis 400 e 700, 30 nos outros). Metas: precisão a 5 pontos ou menos, erros
graves a 25% ou menos. O 400 fica mesmo no limite (25,3% abaixo). As pessoas de 700 e de 1000 perdem quase o mesmo por
jogada, e o 1000 não ganhava ao 700 (63,5 em 120): por isso o 400 e o 700 erram um pouco mais (`COMPENSAR` em `scripts/perfil.ts`).

## Próximo passo

A versão 7 está completa e publicada. O resumo está em [RELATORIO-V7.md](RELATORIO-V7.md). Falta só o que não dá para testar daqui:
um iPhone a sério e as partidas de uma conta a sério.

# Relatório da versão 7

Três partes, publicadas uma a uma: **7.0** (perceber as minhas partidas), **7.1** (repertório e armadilhas) e **7.2** (treino mais real). O da versão 6 está em [RELATORIO-V6.md](RELATORIO-V6.md).

## O que mudou para ti

| Antes (6.2) | Agora (7.2) |
|---|---|
| Dizia onde erraste | Diz também porquê, mostra o castigo a vermelho e a melhor a verde, e joga a sequência no tabuleiro |
| No fim da partida, só um gráfico | Um resumo: precisão dos dois, quantas jogadas de cada tipo, as três fases, o que mais te custou e "cerca de N" |
| Só os teus erros | Também as oportunidades perdidas: ele errou e tu não aproveitaste |
| 282 linhas | 310, com 13 armadilhas (12 novas), e 8 linhas que tapam buracos aos 400 |
| Um bot com a força que escolhes | Também um adversário que abre e erra como as pessoas do teu nível |
| Praticar: erros, perigos e finais | Mais cinco: 10 jogadas seguras, Castiga o erro, Ganha o que estava ganho, Posso comer? e a tua semana em três frases |

## Capturas

| Porquê? | Resumo da partida | Armadilhas |
|---|---|---|
| <img src="capturas/v7-porque.webp" width="240" alt="Seta vermelha no castigo, seta verde na melhor e o motivo por baixo"> | <img src="capturas/v7-resumo.webp" width="240" alt="O que mais te custou, a precisão dos dois e as jogadas de cada tipo"> | <img src="capturas/v7-armadilhas.webp" width="240" alt="O grupo Armadilhas de uma abertura"> |

| Castiga o erro | Posso comer? | A tua semana |
|---|---|---|
| <img src="capturas/v7-castigar.webp" width="240" alt="Ele acabou de errar e tens de o aproveitar"> | <img src="capturas/v7-comer.webp" width="240" alt="A resposta certa e a conta da troca"> | <img src="capturas/v7-semana.webp" width="240" alt="Três frases: o que melhorou, onde falhas mais e o que treinar"> |

No PC: [resumo da partida](capturas/v7-pc-resumo.webp) e [Praticar](capturas/v7-pc-praticar.webp). As partidas das capturas são inventadas.

## Linhas novas

28 novas e 2 mais compridas. As jogadas, as fontes e **o que vês de cada uma no nível 400** estão em [LINHAS-V7.md](LINHAS-V7.md). As outras 280 ficaram iguais.

| Abertura | Buracos (400, sem corte) | Armadilhas | Se ele não cair |
|---|---|---|---|
| Sistema London | 6 | 1 | 2 |
| Caro-Kann | 2 | 4 | 0 |
| Danish Gambit | 0 | 3 | 1 |
| 1.e4: outras respostas | 0 | 1 | 3 |
| French Defense | 0 | 2 | 1 |
| King's Gambit | 0 | 1 | 0 |
| Smith-Morra Gambit | 0 | 1 | 1 |
| **Total** | **8** | **13** | **8** |

- Uma das 13 armadilhas (Exchange 6.O-O) é uma linha antiga que cresceu. O progresso dela fica.
- **Aos 400**, só uma armadilha entra no treino de hoje: a do sacrifício em f7 (caem 92 em 100). As outras vês e treinas quando quiseres.
- Em três delas quase ninguém cai no teu nível. Ficaram pelo que ensinam, e a app diz os números.

## Números medidos

- **Motivos do "Porquê?"**: certos em 91% a 99,8% dos casos, conforme o motivo. Sem certeza, a app mostra só a sequência.
- **"Cerca de N"**: numa só partida falha até 538 pontos em 2 de cada 3 casos. Em dez, até 212. Por isso o destaque é a média das últimas 10.
- **Adversário realista**, em 30 a 40 partidas por nível, comparado com as pessoas do mesmo nível no Lichess:

| Nível | Precisão dele / das pessoas | Erros graves em 100 jogadas, ele / pessoas | Contra o nível abaixo |
|---|---|---|---|
| 400 | 66 / 64 | 7,1 / 9,5 | |
| 700 | 73 / 74 | 6,3 / 8,0 | 36 em 60 |
| 1000 | 76 / 76 | 5,7 / 6,7 | 38,5 em 60 |
| 1500 | 79 / 81 | 5,1 / 5,7 | 18 em 30 |
| 2000 | 85 / 86 | 4,0 / 3,4 | 23,5 em 30 |

A precisão fica a 2 pontos ou menos da das pessoas, e cada nível ganha ao de baixo. **O que ficou aquém:** no nível 400 ele faz cerca de um quarto menos erros graves do que as pessoas. É mesmo no limite do que eu queria (25%), por isso pode parecer-te um pouco mais certinho do que um adversário a sério.

## Peso e tempo de análise

| Versão | App | Comprimida | Analisar uma partida de 40 jogadas |
|---|---|---|---|
| 6.2.0 | 3,63 MB | 1,96 MB | 4,4 s |
| 7.0.0 | 3,66 MB | 1,97 MB | 5,8 s |
| 7.1.0 | 3,70 MB | 1,98 MB | 5,8 s |
| 7.2.0 | @@A@@ MB | @@B@@ MB | 5,8 s |

O tempo foi medido neste computador; um telemóvel demora mais. Subiu na 7.0 porque a app também vê com calma os erros dele.

## O que os revisores encontraram

Um revisor independente viu o plano e cada parte antes de ser publicada.

- **7.0**: nada grave, 8 pontos médios e 9 pequenos. Corrigidos todos menos um: se apagares partidas, as voltares a trazer e as revires, os erros contam duas vezes no diário. O resumo da semana conta pelas partidas, por isso não é afetado.
- **7.1**: um ponto grave: duas linhas que já sabias deixavam de aparecer aos 400. Também um botão que apagava a pista e nove textos ou números errados. Tudo corrigido.
- **7.2**: 3 pontos graves, 6 médios e 8 pequenos. Corrigidos todos menos um pequeno.
  - Graves: "10 jogadas seguras" acusava-te de perder material quando só tinhas deixado passar uma peça de graça; "Ganha o que estava ganho" voltava a contar erros antigos como novos; e o adversário realista usava o livro de aberturas em partidas começadas a meio.
  - Médios: em "Posso comer?", muitas capturas que "compensavam" eram más para o motor, e agora cada pergunta é confirmada antes; o resumo da semana dizia coisas falsas (por exemplo, "0 em vez de 0") e prendia o ecrã com 100 partidas; e "Tempo para pensar" escondia os erros feitos à pressa numa média.
  - Por corrigir: se deixares aberto um separador antigo da 7.1, o aviso da semana pode atrasar-se 7 dias. Não se perde progresso.

**Um erro antigo que encontrei a ensaiar:** se a mensagem crescia e empurrava o tabuleiro, o toque acertava na casa errada. Está corrigido desde a 7.1.

## O que falta saber

- **iPhone:** só tinha o Chromium. Experimenta tu no Safari.
- **As tuas partidas a sério:** testei com partidas inventadas e do Lichess, não com a tua conta.
- **O adversário realista** foi medido em partidas do Lichess, e o nível é uma estimativa na escala do Chess.com.

## Decisões fáceis de reverter

- "Posso comer?" só usa perguntas em que a conta da troca e o Stockfish dizem o mesmo. Assim não treinas capturas que a seguir correm mal.
- Em "Ganha o que estava ganho" jogas contra o adversário realista do teu nível, sem avisos.
- O aviso da semana aparece no início só quando não há outro mais importante.
- Vão para "Os meus erros" até 2 oportunidades perdidas por partida, além dos 3 erros de sempre.

## Origem e licenças

- Frequências, erros por nível, nomes e puzzles: base do Lichess (CC0). Só entraram as contas, sem partidas nem nomes.
- A fórmula da precisão é a que o Lichess publica. O código é meu, e a app continua em GPL-3.0.
- As fontes das linhas estão em cada uma. As que não têm fonte dizem "Só Stockfish".

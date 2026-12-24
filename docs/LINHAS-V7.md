# Linhas novas da versão 7.1

- **28 linhas novas** e **2 linhas antigas mais compridas**. Com as 282 que já havia, são 310.
- **Nível** é o primeiro em que a linha entra no treino. **Avaliação** é a do Stockfish 19 Lite no fim da linha, em peões e do teu lado.
- Todas passaram pelo Stockfish à profundidade 18.
- As outras 280 linhas antigas ficam iguais: o mesmo nível, o mesmo corte, e à vista nos mesmos níveis. Há um teste que o confirma.

## 1. Buracos tapados: 8 linhas

Exceção escolhida à mão: entram aos 400 e vão sem corte até à jogada que ensinam. No PGN têm `[SemCorte "sim"]`.
Um teste joga um treino por dia e confirma que aparecem todas no treino de hoje, para quem começa e para quem vem da 6.2.

| Linha | Nível | Avaliação | Jogadas | O que vês desta linha no nível 400 | Fonte |
|---|---|---|---|---|---|
| Caro-Kann, Contra 2.f4: Com 3.e5 | 400 | +0,0 | 1.e4 c6 2.f4 d5 3.e5 Bf5 | A linha toda, também no treino de hoje | [carokannchess.com, Caro-Kann: 2.f4](https://carokannchess.com/caro-kann) |
| Caro-Kann, Contra 2.f4: Com 3.exd5 | 400 | +0,4 | 1.e4 c6 2.f4 d5 3.exd5 cxd5 | A linha toda, também no treino de hoje | [carokannchess.com, Caro-Kann: 2.f4](https://carokannchess.com/caro-kann) |
| Sistema London, Contra 2...Cc6: 3...Cf6 e 4...Bf5 | 400 | +0,6 | 1.d4 d5 2.Bf4 Cc6 3.e3 Cf6 4.Cf3 Bf5 5.Bb5 | A linha toda, também no treino de hoje | Só Stockfish |
| Sistema London, Contra 2...Cc6: 3...Bf5 e 4...e6 | 400 | +0,4 | 1.d4 d5 2.Bf4 Cc6 3.e3 Bf5 4.c4 e6 5.Cc3 | A linha toda, também no treino de hoje | Só Stockfish |
| Sistema London, Contra 2...Cc6: 3...Bf5 e 4...e5: um peão de graça | 400 | +1,1 | 1.d4 d5 2.Bf4 Cc6 3.e3 Bf5 4.c4 e5 5.Bxe5 | A linha toda, também no treino de hoje | Só Stockfish |
| Sistema London, Contra 2...Cc6: 3...Bf5 e 4...Cb4: o cavalo quer ir a c2 | 400 | +1,1 | 1.d4 d5 2.Bf4 Cc6 3.e3 Bf5 4.c4 Cb4 5.Da4+ Bd7 6.Dxb4 | A linha toda, também no treino de hoje | Só Stockfish |
| Sistema London, Contra 2...Cc6: 3...f6 e 4...e5 | 400 | +1,9 | 1.d4 d5 2.Bf4 Cc6 3.e3 f6 4.Cf3 e5 5.dxe5 fxe5 6.Cxe5 | A linha toda, também no treino de hoje | Só Stockfish |
| Sistema London, Contra 2...Cc6: 3...e5 e 4...g5 | 400 | +0,9 | 1.d4 d5 2.Bf4 Cc6 3.e3 e5 4.dxe5 g5 5.Bg3 | A linha toda, também no treino de hoje | Só Stockfish |

Na linha 3...f6, o texto da jogada 5.dxe5 avisa que tomar com o bispo perde uma peça.

## 2. Armadilhas: 13 linhas

| Armadilha | Nível | Avaliação | Jogadas | Quantos caem | O que vês desta linha no nível 400 | Fonte |
|---|---|---|---|---|---|---|
| Caro-Kann: Exchange 6.O-O: o peão de d4 de graça | 700 | +0,4 | 1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Bd3 Cc6 5.Cf3 Bg4 6.O-O Bxf3 7.Dxf3 Cxd4 | 6.O-O. Em cada 100 que chegam aqui, 16 caem. (675 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 700 | [Wikibooks, Chess Opening Theory: Caro-Kann, Troca, 4...Nc6, até 5...Bg4; o resto é do Stockfish](https://en.wikibooks.org/wiki/Chess_Opening_Theory/1._e4/1...c6/2._d4/2...d5/3._exd5/3...cxd5/4._Bd3/4...Nc6) (por confirmar) |
| Caro-Kann: 2.Cc3 e 3.e5: o cavalo de e4 fica no ar | 1000 | +5,7 | 1.e4 c6 2.Cc3 d5 3.e5 d4 4.Ce4 Dd5 5.Cf3 Dxe4+ | 5.Cf3. É raro chegar aqui: ainda não dá para medir quantos caem. (5 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 1000 | Só Stockfish |
| Caro-Kann: Classical 5.Df3: o bispo solto em g5 | 1500 | +5,8 | 1.e4 c6 2.d4 d5 3.Cc3 dxe4 4.Cxe4 Bf5 5.Df3 e6 6.Bg5 Bxe4 7.Dxe4 Dxg5 | 6.Bg5. Em cada 100 que chegam aqui, 6 caem. (33 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 1500 | [carokannchess.com, Caro-Kann: Classical Variation](https://carokannchess.com/caro-kann) |
| Caro-Kann: Classical 5.Cg5: o sacrifício que falha | 400 | +2,3 | 1.e4 c6 2.d4 d5 3.Cc3 dxe4 4.Cxe4 Bf5 5.Cg5 h6 6.Cxf7 Rxf7 | 6.Cxf7. Em cada 100 que chegam aqui, 92 caem. (184 partidas) | A linha toda, também no treino de hoje | [LWSed, Caro-Kann: armadilhas em partidas do Lichess](https://lwsed.com/tools/caro-kann-defense-traps/) |
| Danish Gambit: 5...d6 e 6...Bg4: a cravada falsa | 1000 | +1,9 | 1.e4 e5 2.d4 exd4 3.c3 dxc3 4.Bc4 cxb2 5.Bxb2 d6 6.Cf3 Bg4 7.Bxf7+ Rxf7 8.Ce5+ Re8 9.Cxg4 | 6...Bg4. Em cada 100 que chegam aqui, 11 caem. (162 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 1000 | Só Stockfish |
| Danish Gambit: 5...Dg5: a dama gulosa | 1500 | +8,0 | 1.e4 e5 2.d4 exd4 3.c3 dxc3 4.Bc4 cxb2 5.Bxb2 Dg5 6.Cf3 Dxg2 7.Tg1 Dh3 8.Bxf7+ Rxf7 9.Cg5+ | 6...Dxg2. É raro chegar aqui: ainda não dá para medir quantos caem. (7 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 1500 | Só Stockfish |
| Danish Gambit: 4...Cf6 e 5...Cxe4: o garfo que não funciona | 1000 | +5,1 | 1.e4 e5 2.d4 exd4 3.c3 dxc3 4.Bc4 Cf6 5.Cxc3 Cxe4 6.Cxe4 d5 7.Dxd5 | 5...Cxe4. Em cada 100 que chegam aqui, nenhum cai. (144 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 1000 | Só Stockfish |
| 1.e4: outras respostas: Scandinavian 3...Dc6: a dama cravada | 1500 | +6,5 | 1.e4 d5 2.exd5 Dxd5 3.Cc3 Dc6 4.Bb5 Dxb5 5.Cxb5 | 3...Dc6. Em cada 100 que chegam aqui, 2 caem. (3264 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 1500 | [Wikibooks, Scandinavian Defense: 3.Cc3 (avisa contra 3...Dc6)](https://en.wikibooks.org/wiki/Chess_Opening_Theory/1._e4/1...d5/2._exd5/2...Qxd5/3._Nc3) |
| French Defense: Advance 6.Be3: b2 sem defesa | 700 | +1,0 | 1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Cc6 5.Cf3 Db6 6.Be3 Dxb2 | 6.Be3. Em cada 100 que chegam aqui, 27 caem. (287 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 700 | [LWSed, French: armadilhas em partidas do Lichess](https://lwsed.com/tools/french-defense-traps/) |
| French Defense: Steinitz 7.Be2: o golpe em e5 | 2000 | +1,6 | 1.e4 e6 2.d4 d5 3.Cc3 Cf6 4.e5 Cfd7 5.f4 c5 6.Cf3 Cc6 7.Be2 cxd4 8.Cxd4 Cdxe5 9.fxe5 Dh4+ 10.g3 Dxd4 | 8.Cxd4. Em cada 100 que chegam aqui, 92 caem (em todos os níveis, segundo a fonte). (10610 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 2000 | [trychessmate, 26 armadilhas em partidas do Lichess](https://www.trychessmate.com/blog/chess-opening-traps-lichess-data) |
| King's Gambit: 2...f6: xeque em h5 | 700 | +5,6 | 1.e4 e5 2.f4 f6 3.fxe5 fxe5 4.Dh5+ g6 5.Dxe5+ | 3...fxe5. Em cada 100 que chegam aqui, 95 caem. (134 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 700 | Só Stockfish |
| Sistema London: 3...Db6: o peão envenenado de b2 | 1500 | +5,1 | 1.d4 d5 2.Bf4 c5 3.e3 Db6 4.Cc3 Dxb2 5.Cxd5 | 4...Dxb2. Em cada 100 que chegam aqui, 69 caem (abaixo de 1200, segundo a fonte).  | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 1500 | [trychessmate, 26 armadilhas em partidas do Lichess](https://www.trychessmate.com/blog/chess-opening-traps-lichess-data) |
| Smith-Morra Gambit: 2...Cc6 e 3...Cd4: o cavalo sem saída | 1000 | +7,6 | 1.e4 c5 2.d4 Cc6 3.d5 Cd4 4.c3 Cb5 5.Bxb5 | 3...Cd4. Em cada 100 que chegam aqui, 10 caem. (420 partidas) | Vê-se no grupo "Armadilhas" e treinas quando quiseres. No treino de hoje, só a partir do nível 1000 | [LWSed, Sicilian (Smith-Morra): armadilhas em partidas do Lichess](https://lwsed.com/tools/sicilian-alapin-smith-morra-traps/) |

- **Quantos caem** foi contado em 2 milhões de partidas do Lichess, com os dois jogadores do mesmo nível. Usei só o nível 400 quando havia 100 partidas ou mais; senão, juntei os níveis seguintes.
- Com menos de 25 partidas a app não diz um número, a não ser que a fonte da linha o tenha contado.
- **Peão envenenado de b2**: a fonte diz 69% abaixo de 1200, sem dizer em quantas partidas. Em todos os níveis são 24%, em 37 843. Na minha amostra caíram 2 em 15.
- **Quase ninguém cai em três delas**: "4...Cf6 e 5...Cxe4" (nenhuma vez em 144), "Scandinavian 3...Dc6" (2 em 100) e "Classical 5.Df3" (6 em 100). Ficam, porque o que ensinam é útil, mas não contes com elas.
- **"Exchange 6.O-O"** é a linha antiga "5.Cf3 em vez de 5.c3", agora mais comprida. Guarda o progresso (`[Origem "10"]`) e fica no nível 700. Ganha só um peão.
- A resposta normal, 6.c3, está na linha irmã "4.Cf3, por outra ordem de jogadas", que também cresceu: 1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Cf3 Cc6 5.Bd3 Bg4 6.c3 e6. No nível 400 vês: até 4...Cc6, também no treino de hoje. O resto vem a partir do nível 700.

## 3. Se ele não cair: 8 linhas

As respostas mais comuns de quem não cai e que ainda não tinham linha. Cada armadilha tem também uma frase a dizer o que fazer.

| Linha | Nível | Avaliação | Jogadas | O que vês desta linha no nível 400 | Fonte |
|---|---|---|---|---|---|
| Danish Gambit, Danish Gambit Accepted: 5...d6 e 6...Cf6 | 400 | +2,5 | 1.e4 e5 2.d4 exd4 3.c3 dxc3 4.Bc4 cxb2 5.Bxb2 d6 6.Cf3 Cf6 7.Db3 Dd7 8.O-O | Nada de novo: o começo é igual ao de outra linha. A resposta dele aparece a partir do nível 700 | Só Stockfish |
| 1.e4: outras respostas, Contra 1...d5: Scandinavian Defense: 3...Da5 | 400 | +0,5 | 1.e4 d5 2.exd5 Dxd5 3.Cc3 Da5 4.d4 c6 5.Cf3 Cf6 6.Bc4 | Até 4.d4, também no treino de hoje. O resto vem a partir do nível 700 | [Wikipedia, Scandinavian Defense: linha principal de 3...Da5](https://en.wikipedia.org/wiki/Scandinavian_Defense) |
| 1.e4: outras respostas, Contra 1...d5: Scandinavian Defense: 3...Dd8 | 400 | +0,8 | 1.e4 d5 2.exd5 Dxd5 3.Cc3 Dd8 4.d4 Cf6 5.Cf3 | Até 4.d4, também no treino de hoje. O resto vem a partir do nível 700 | [Wikibooks, Scandinavian Defense: 3...Dd8](https://en.wikibooks.org/wiki/Chess_Opening_Theory/1._e4/1...d5/2._exd5/2...Qxd5/3._Nc3/3...Qd8) |
| 1.e4: outras respostas, Contra 1...d5: Scandinavian Defense: 3...De5+ | 400 | +0,9 | 1.e4 d5 2.exd5 Dxd5 3.Cc3 De5+ 4.Be2 Bg4 5.d4 Bxe2 6.Cgxe2 | Até 4.Be2, também no treino de hoje. O resto vem a partir do nível 700 | Só Stockfish |
| French Defense, Advance Variation: Milner-Barry Gambit: 6.Bd3 | 400 | +0,0 | 1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Cc6 5.Cf3 Db6 6.Bd3 cxd4 7.cxd4 Bd7 | Nada de novo: o começo é igual ao de outra linha. A resposta dele aparece a partir do nível 700 | [Wikipedia, French Defence: Milner-Barry Gambit](https://en.wikipedia.org/wiki/French_Defence) |
| Sistema London, Contra ...c5 cedo: ...Db6 e ...Cf6: o cavalo vai a b5 | 1500 | +0,8 | 1.d4 d5 2.Bf4 c5 3.e3 Db6 4.Cc3 Cf6 5.Cb5 Ca6 6.c3 | Nada: só aparece a partir do nível 1500 | Só Stockfish |
| Sistema London, Contra ...c5 cedo: ...Db6 e ...e6: o cavalo vai a b5 | 1500 | +0,7 | 1.d4 d5 2.Bf4 c5 3.e3 Db6 4.Cc3 e6 5.Cb5 Ca6 6.c3 | Nada: só aparece a partir do nível 1500 | Só Stockfish |
| Smith-Morra Gambit, Não tomam em d4: 2...Cc6 e o cavalo que volta para b8 | 1000 | +1,7 | 1.e4 c5 2.d4 Cc6 3.d5 Cb8 4.Cc3 d6 5.f4 | Nada: só aparece a partir do nível 1000 | Só Stockfish |

## 4. Perigos para ti

São três cartões na página da abertura. Primeiro vês o erro e o castigo, depois encontras tu a jogada certa.

| Abertura | Posição | A jogada que perde | O castigo | Certo |
|---|---|---|---|---|
| Caro-Kann | 1.e4 c6 2.d4 d5 3.e5 Bf5 4.h4 | 4...e6? (+4,0 para as brancas) | 5.g4 Be4 6.f3 Bg6 7.h5: o bispo fica preso | 4...h5 |
| Caro-Kann | 1.e4 c6 2.d4 d5 3.Cc3 dxe4 4.Cxe4 Bf5 5.De2 | 5...Cd7?? | 6.Cd6 é mate: o peão de e7 está cravado | 5...Dxd4 ou 5...e6 |
| King's Gambit | 1.e4 e5 2.f4 Bc5 | 3.fxe5?? | 3...Dh4+ 4.g3 Dxe4+ 5.De2 Dxh1: perdes a torre | 3.Cf3 |

## 5. O que mudei nos teus textos

Tirei "desenvolve", por ser um termo difícil, e parti as frases com mais de 18 palavras. As jogadas ficaram todas como estavam.

| Armadilha | Como ficou o "E agora?" |
|---|---|
| 3...Db6: o peão envenenado de b2 | Tens duas ameaças. O cavalo pode ir a c7: dá xeque e ataca a torre. E a torre pode ir a b1, atacar a dama. Se a dama der xeque em b4, toma-a com o cavalo. Depois tira as outras peças e faz roque. |
| 5...d6 e 6...Bg4: a cravada falsa | Recuperaste a peça. Agora põe a dama em b3, a apontar para o rei, e faz roque. |
| 5...Dg5: a dama gulosa | O teu cavalo dá xeque e ataca a dama em h3 ao mesmo tempo: vais ganhá-la. Depois joga com calma. Com uma dama a mais, trocar peças ajuda-te. |
| 4...Cf6 e 5...Cxe4: o garfo que não funciona | Tens um cavalo a mais por um peão. Se vier xeque em b4, tapa-o com o cavalo em c3. Depois tira o cavalo de g1 e faz roque. |
| 2...f6: xeque em h5 | A dama dá xeque e ataca a torre de h8 ao mesmo tempo. Depois do xeque, toma a torre. Se a dama preta der xeque em e4, tapa-o com o cavalo em e2. Nunca leves o rei para f2. A seguir traz a tua dama de volta, para não ficar presa. |
| Scandinavian 3...Dc6: a dama cravada | Ganhaste a dama por um bispo. O teu cavalo em b5 ainda ataca c7. Leva o cavalo de g1 para f3, faz roque e não tenhas pressa. |
| 2.Cc3 e 3.e5: o cavalo de e4 fica no ar | Tens um cavalo a mais. As brancas vão atacar a tua dama: recua-a logo que for preciso. Depois tira o bispo de c8 e joga o peão para e6. |
| Classical 5.Df3: o bispo solto em g5 | Tens um bispo a mais. Leva o cavalo de g8 para f6, com ataque à dama, e o de b8 para d7. |
| Classical 5.Cg5: o sacrifício que falha | Tens um cavalo por um peão, e a tua torre está segura. Põe o cavalo em f6 e o peão em e6. O rei volta para g8 quando puderes. |
| Advance 6.Be3: b2 sem defesa | Tens um peão a mais e atacas a torre de a1 e o peão de c3. Não te demores lá: tira a dama antes que a prendam. Depois tira as outras peças. |
| Steinitz 7.Be2: o golpe em e5 | Recuperaste a peça e ficas com um peão a mais. O rei branco perdeu a proteção. Tira o bispo de f8 e faz roque. |

Também mudei três coisas nas fontes. A Scandinavian 3...Dc6 passou a "fonte lida", porque a Wikibooks avisa contra ela.
As de trychessmate, lwsed e carokannchess também, porque pude abrir as páginas. As outras são "só Stockfish".

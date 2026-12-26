# Os níveis das linhas

Cada linha entra num nível: 400, 700, 1000, 1500 ou 2000. Tu escolhes o teu, e a app mostra só as linhas até esse
nível, cortadas ao tamanho dele. A app sugere subir, mas nunca bloqueia: na página de cada abertura podes espreitar os
outros níveis.

## Critérios

Uma linha entra no primeiro nível em que passa em todos.

| Nível | Partidas medidas | Cada resposta do adversário aparece em | Jogadas tuas | Jogadas únicas | A ideia de cada jogada cabe em |
|---|---|---|---|---|---|
| 400 | até 1000 | 10% ou mais | 4 | nenhuma | 2 frases |
| 700 | 1000 a 1250 | 5% ou mais | 6 | até 1 | 2 frases |
| 1000 | 1250 a 1500 | 3% ou mais | 8 | até 2 | 2 frases |
| 1500 | 1550 a 1850 | 2% ou mais | 12 | até 4 | 3 frases |
| 2000 | 2000 ou mais | qualquer uma | a linha toda | sem limite | sem limite |

- **Frequência:** em cada 100 partidas que chegam à posição, quantas têm aquela resposta. Conta a faixa do nível ou uma
  mais baixa: se uma jogada é comum aos 400, também a vais ver aos 1000. Com menos de 25 partidas numa faixa, juntam-se
  todas. Se nem assim chegar, a posição é rara e a linha só entra a partir dos 1000.
- **Jogada única:** a segunda melhor jogada perde 1 peão ou mais (Stockfish 19 Lite, profundidade 16). Retomar uma peça,
  sair de xeque ou tirar uma peça atacada não conta, porque é fácil de ver.
- **Trocas:** se o corte calhar a meio de uma troca, a linha segue até a troca acabar.
- **"Castigar erros":** estas linhas nunca se cortam, porque o que ensinam está no fim. Entram no nível em que cabem
  inteiras, com até 2 jogadas tuas a mais do que as outras.
- **Linhas repetidas:** cortadas, há linhas que ficam iguais. Mostra-se uma, e as outras aparecem quando se separam.

### Aberturas que começam mais acima

As primeiras jogadas da Ruy Lopez ou da Najdorf são comuns em todos os níveis, mas o plano delas é difícil de seguir.
Por isso há um nível mínimo por abertura, escolhido à mão:

| A partir de | Aberturas |
|---|---|
| 400 | Caro-Kann, London, Slav, French, King's Gambit, Danish, Italian, Scandinavian, "2.Cf3: outras respostas" |
| 700 | Four Knights, Smith-Morra (pelas contas de cima), 1.e4 c5 com 2.c3 |
| 1000 | Scotch, Vienna, Queen's Gambit |
| 1500 | Ruy Lopez, Sicilian, King's Indian |
| 2000 | Najdorf (dentro da Sicilian), Grünfeld, Catalan |

Se ligares uma abertura acima do teu nível, treinas as primeiras linhas dela.

## Como a linha cresce

Aos 400 aprendes as primeiras 4 jogadas. Quando sobes, a app ensina só as novas. O que já sabias por inteiro continua a
ser revisto por inteiro.

## Quando a app sugere subir

Quando sabes 80% das linhas do teu nível, nas aberturas que tens ligadas, e o teu nível nos puzzles está 200 pontos
acima dele. Aos 400, são puzzles de 600. O ecrã "O teu nível" diz o que falta. Podes subir antes disso.

## De onde vêm os números

- Uma amostra de 283 856 partidas da [base do Lichess](https://database.lichess.org/) (licença CC0), de outubro de 2026,
  com classificação e sem as mais rápidas (bullet). As contas estão em `scripts/dados/respostas.json`.
- O Elo do Lichess costuma ser mais alto do que o do Chess.com. As faixas da tabela já contam com isso, mas é uma
  estimativa.

## O Elo de uma partida

**Está escondido na app desde a 7.5.** A conta foi refeita, mas não passou no teste combinado antes de a medir: só pelas
jogadas, tinha de falhar menos do que a antiga entre 400 e 1000. Numa partida e em 5 falha mais, e com 10 fica quase igual. Os
números estão em [Quanto falha](#quanto-falha). A conta continua no código, e volta a aparecer com `MOSTRAR_ELO`, em
`src/partidas/calibracao.ts`. O que se segue explica-a.

Uma partida sozinha diz pouco: podes jogar muito acima ou muito abaixo do costume. Por isso a app não tenta adivinhar o teu
nível do zero. Parte do nível que já conhece, e a partida puxa esse número um bocadinho. Uma puxa pouco, dez puxam muito.

**O que conta.** Só as tuas jogadas com a partida por decidir (entre 10% e 90% de hipóteses de ganhar), e que não são das
tuas linhas. Com a partida perdida, já quase não há o que perder, e jogar mal parecia jogar bem. As jogadas das linhas
sabes de cor. Partidas com ajuda (pistas, treinador, voltar atrás, ver a melhor) não contam.

**De onde parte**, por esta ordem:

1. o teu Elo nessa partida, junto com o do adversário, que pesa um quinto;
2. o Elo da última partida que importaste;
3. o nível que escolheste nas aberturas;
4. o nível do bot, só se não tiveres escolhido nenhum.

**O que mostrava:**

- com menos de 12 jogadas que contam, não há Elo. Mas essas jogadas entram na média, com o peso que têm;
- até 4 partidas completas, só um intervalo. A partir de 5, também o número;
- cada partida puxa o número, no máximo, 100 pontos. A média vai até à 10.ª partida completa;
- "abaixo", "dentro" ou "acima do teu nível" é só desta partida. Se a diferença for menor do que a falha da conta, diz
  "dentro", e por isso é o que vai dizer quase sempre.

**A conta.** Em cada jogada que conta vê-se quantos pontos de hipóteses de ganhar se perderam, e faz-se a média de
ln(1 + pontos). A perda normal desce com o nível, numa reta. O contrário da reta dá o nível em que essa perda é a mais
normal. Depois juntam-se as duas coisas, o nível conhecido e o das jogadas, cada uma a pesar conforme o que costuma falhar.
Os números estão em `src/partidas/calibracao.ts`.

### Quanto falha

Medido em partidas públicas do Lichess que não entraram nas contas: 2322 analisadas ao todo, na escala do Chess.com. O
"antes" é a conta da 7.4.1, nas mesmas partidas. 22% das partidas ficam sem Elo, por terem menos de 12 jogadas que contam.

**Entre 400 e 1000:**

| | Antes | Depois: só as jogadas | Depois: com o Elo do adversário | Depois: com o meu Elo |
|---|---|---|---|---|
| **Uma partida** (515) | | | | |
| 2 em cada 3 falham por menos de | 605 | **652** | 73 | 49 |
| Dá mais de 400 a mais | 30% | **38%** | 1% | 0% |
| O Elo certo está no intervalo | – | 63% | 97% | 100% |
| **5 partidas** (45 pessoas) | | | | |
| 2 em cada 3 falham por menos de | 464 | **545** | 110 | 83 |
| Dá mais de 400 a mais | 27% | 24% | 2% | 0% |
| O Elo certo está no intervalo | – | 58% | 93% | 100% |
| **10 partidas** (45 pessoas) | | | | |
| 2 em cada 3 falham por menos de | 435 | 419 | 119 | 100 |
| Dá mais de 400 a mais | 20% | 18% | 0% | 0% |
| O Elo certo está no intervalo | – | 64% | 89% | 96% |

**Todos os níveis:**

| | Antes | Depois: só as jogadas | Depois: com o Elo do adversário | Depois: com o meu Elo |
|---|---|---|---|---|
| **Uma partida** (1021) | | | | |
| 2 em cada 3 falham por menos de | 584 | 614 | 79 | 47 |
| Dá mais de 400 a mais | 24% | 29% | 1% | 0% |
| O Elo certo está no intervalo | – | 68% | 94% | 98% |
| **5 partidas** (79 pessoas) | | | | |
| 2 em cada 3 falham por menos de | 413 | 468 | 115 | 79 |
| Dá mais de 400 a mais | 20% | 22% | 3% | 0% |
| O Elo certo está no intervalo | – | 62% | 87% | 95% |
| **10 partidas** (79 pessoas) | | | | |
| 2 em cada 3 falham por menos de | 270 | 355 | 119 | 92 |
| Dá mais de 400 a mais | 11% | 11% | 0% | 0% |
| O Elo certo está no intervalo | – | 66% | 84% | 92% |

- **O travão era a coluna "só as jogadas" contra a "antes".** Numa partida e em 5, a conta nova falha mais. Com 10, fica
  quase igual, e com 45 pessoas essa diferença não diz nada.
- **As duas últimas colunas não provam nada:** já sabem o teu Elo ou o do adversário, e por isso quase não falham.
- **Porque é que não melhorou?** O mais provável: a conta nova deita fora as jogadas com a partida decidida e as das linhas.
  Isso corrige casos como o da dama dada à 6.ª jogada, mas sobram menos jogadas, e com menos jogadas a sorte pesa mais.

### A escala do Chess.com

A amostra é do Lichess, que dá números mais altos. A passagem segue estes pontos, tirados da tabela do início. É uma
estimativa:

| Lichess | 850 | 1125 | 1375 | 1700 | 2150 |
|---|---|---|---|---|---|
| Chess.com | 400 | 700 | 1000 | 1500 | 2000 |

As partidas do Lichess que importares trazem o Elo de lá, e a app passa-o para esta escala.

## A precisão

A fórmula é a do Lichess, e não se compara com a do Chess.com. Em destaque está a das jogadas com a partida por decidir. A
da partida toda aparece mais abaixo. O normal para cada nível vem das mesmas partidas da calibração:

| Nível | 400 | 700 | 1000 | 1500 | 2000 |
|---|---|---|---|---|---|
| Precisão normal | 65 | 69 | 73 | 79 | 85 |

É a média de cada nível. De partida para partida varia muito.

## Voltar a fazer as contas

```bash
npm run medir -- amostra.txt   # conta as respostas numa amostra de partidas
npm run niveis                 # escreve [Nivel] nos ficheiros de aberturas/
npm run niveis -- ver          # mostra o motivo de cada nível, sem mudar nada
npm run amostra -- amostra.txt    # escolhe as partidas para o Elo. Sai sempre igual
npm run calibrar -- amostra.txt   # analisa-as (umas 2 horas). Se parar, continua onde ia
npm run ajustar-rating            # acha os números de src/partidas/calibracao.ts e mede quanto falham
```

A amostra tem uma partida por linha: a faixa e as primeiras jogadas, por exemplo `400 e4 e5 Nf3 Nc6`.

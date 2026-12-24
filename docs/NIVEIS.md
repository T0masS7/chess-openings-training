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

## O rating de uma partida

No resumo de uma partida, a app diz "cerca de N". É uma estimativa, feita assim:

1. Analisei 1000 partidas rápidas do Lichess, entre 460 e 2540 de rating, com a mesma análise da app. São 2000 jogadores.
2. Em cada uma medi duas coisas: quanto se perde por jogada nas primeiras 12 jogadas, e quanto se perde com o jogo por
   decidir. São as que mais mudam de nível para nível.
3. A conta procura o nível em que uma partida como a tua é a mais normal. Depois passa-a para a escala do Chess.com.
4. Guardei de fora 1 em cada 5 partidas para medir quanto falha.

| | 2 em cada 3 vezes falha por menos de |
|---|---|
| Numa só partida | 538 pontos |
| Em 10 partidas juntas | 212 pontos |

Uma só partida falha demais. Por isso o que se destaca é o nível das últimas 10, e o da partida fica mais pequeno. Na
app os números estão arredondados para cima: 550 e 250.

A passagem do Lichess para o Chess.com segue estes pontos, tirados da tabela do início. Também é uma estimativa:

| Lichess | 850 | 1125 | 1375 | 1700 | 2150 |
|---|---|---|---|---|---|
| Chess.com | 400 | 700 | 1000 | 1500 | 2000 |

Não há rating com menos de 15 jogadas tuas, nem quando jogas com treinador, pistas ou jogadas mudadas.

## Voltar a fazer as contas

```bash
npm run medir -- amostra.txt   # conta as respostas numa amostra de partidas
npm run niveis                 # escreve [Nivel] nos ficheiros de aberturas/
npm run niveis -- ver          # mostra o motivo de cada nível, sem mudar nada
npm run amostra                # escolhe as partidas para o rating
npm run calibrar               # analisa-as (cerca de uma hora)
npm run ajustar-rating         # acha os números de src/partidas/rating.ts e mede quanto falham
```

A amostra tem uma partida por linha: a faixa e as primeiras jogadas, por exemplo `400 e4 e5 Nf3 Nc6`.

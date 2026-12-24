# Relatório da versão 6

Três partes, publicadas uma a uma: **6.0** (aprender e não esquecer), **6.1** (níveis, aberturas e puzzles) e **6.2** (as tuas partidas e praticar).

## O que mudou para ti

| Antes (5.0) | Agora (6.2) |
|---|---|
| Uma linha ficava sabida com 2 passagens no mesmo dia, e não voltava | Volta 1, 3, 7, 14, 30 e 60 dias depois. Se falhares, volta mais cedo |
| Uma linha nova aparecia sem explicação | Primeiro vês, depois jogas com ajuda, depois sozinho |
| As mesmas linhas para quem tem 400 ou 1500 | 5 níveis. Aos 400, cada linha para na tua 4.ª jogada |
| 152 linhas em 8 aberturas | 282 linhas em 20 aberturas |
| 2040 puzzles, até 1200 | 6000 puzzles, até 2200, com 6 temas novos |
| Só erros das partidas contra o bot | Também os das tuas partidas do Chess.com ou de um PGN |

## Capturas

| Início | Praticar | O que está em perigo? |
|---|---|---|
| <img src="capturas/inicio.webp" width="240" alt="Início: treino de hoje e quatro botões"> | <img src="capturas/praticar.webp" width="240" alt="Praticar: partidas, jogos rápidos e finais"> | <img src="capturas/perigo.webp" width="240" alt="Exemplo com as peças em perigo a laranja"> |

| Onde saíste do repertório | Encontra melhor | A partida revista |
|---|---|---|
| <img src="capturas/onde-saiste.webp" width="240" alt="A app diz com que jogada saíste da linha"> | <img src="capturas/erro.webp" width="240" alt="A app pára num erro e pede uma jogada melhor"> | <img src="capturas/partida-revista.webp" width="240" alt="Gráfico da vantagem ao longo da partida"> |

No PC, em modo escuro: [escolher o nível](capturas/pc-nivel.webp) e [partida revista](capturas/pc-partida-revista.webp). As partidas das capturas são inventadas.

## Linhas novas

130 novas e 12 alongadas. A tabela completa, com jogadas, nível, avaliação e fonte, está em [LINHAS-V6.md](LINHAS-V6.md). As contas são somadas: a coluna 1000 já inclui as de 400 e 700.

| Abertura | Jogas | 400 | 700 | 1000 | 1500 | 2000 |
|---|---|---|---|---|---|---|
| Italian Game | brancas | 7 | 8 | 12 | 12 | 12 |
| 2.Cf3: outras respostas | brancas | 6 | 7 | 9 | 11 | 11 |
| 1.e4: outras respostas (só as novas) | brancas | 0 | 2 | 4 | 4 | 4 |
| Scandinavian Defense | pretas | 4 | 6 | 12 | 12 | 12 |
| Four Knights Game | brancas | 0 | 4 | 8 | 8 | 8 |
| Scotch Game | brancas | 0 | 0 | 10 | 10 | 10 |
| Vienna Game | brancas | 0 | 0 | 12 | 12 | 12 |
| Queen's Gambit | brancas | 0 | 0 | 17 | 18 | 18 |
| Ruy Lopez | brancas | 0 | 0 | 0 | 9 | 9 |
| Sicilian Defense | pretas | 0 | 0 | 0 | 10 | 15 |
| King's Indian Defense | pretas | 0 | 0 | 0 | 10 | 10 |
| Grünfeld Defense | pretas | 0 | 0 | 0 | 0 | 4 |
| Catalan Opening | brancas | 0 | 0 | 0 | 0 | 5 |
| **Todas as novas** | | **17** | **27** | **84** | **116** | **130** |

Só 16 das linhas novas estão inteiras numa fonte lida. Nas outras, a app diz até onde vai a fonte e marca *Por confirmar*. Todas passaram pelo Stockfish à profundidade 18.

## Peso

| Versão | App | Comprimida |
|---|---|---|
| 5.0.0 | 2,68 MB | 1,53 MB |
| 6.0.0 | 2,93 MB | 1,72 MB |
| 6.1.0 | 3,57 MB | 1,94 MB |
| 6.2.0 | 3,63 MB | 1,96 MB |

Funciona tudo sem internet, menos buscar partidas ao Chess.com.

## O que os revisores encontraram

Um revisor independente viu cada parte antes de ser publicada.

- **6.0**: 6 problemas a sério e 10 pequenos, todos corrigidos. Exemplos: repor a cópia do progresso da versão 5 e retomar um treino deixado a meio.
- **6.1**: nada grave. 5 problemas médios, cerca de 20 textos e 7 pequenos, quase todos corrigidos. Exemplos: linhas que paravam a meio de uma troca, e pistas que diziam a jogada.
- **6.2**: nada grave. 5 problemas médios, 14 pequenos e 5 textos, corrigidos. Exemplos: o treinador calava-se se afogasses o rei a ganhar, dois toques seguidos podiam abandonar a partida, e a app dizia "nível acima do teu" quando a resposta estava só noutro grupo de aberturas. Ficou um por resolver: se saíres a meio da análise de uma partida, ela recomeça do princípio. O ecrã avisa.

**Um erro meu:** nas versões 6.0 e 6.1, a barra de vantagem ficou parada durante o treino das linhas. Nas partidas funcionava. Dei por ela ao fazer a 6.2, e está corrigida.

## Melhorias pequenas que não pediste

- "Três aberturas chegam": a app aconselha uma de brancas e uma defesa contra cada primeira jogada.
- Ao ligares uma abertura de 1.e4, sugere os grupos de respostas que faltam.
- Um cartão diz o que falta para subires de nível.
- Com um tema de puzzles escolhido, o teu nível só mexe metade.
- O puzzle em que a sequência acaba volta daqui a 3 dias.
- Antes de "O que está em perigo?" vês um exemplo resolvido.
- No telemóvel, as pistas sobem para onde se veem.
- No treino de hoje podes saltar o minuto de "O que está em perigo?".

## O que falta saber

- **Chess.com:** a API recusou os pedidos feitos daqui, por isso a importação só foi testada com respostas a fingir, no mesmo formato. Se falhar no teu telemóvel, a app explica e podes colar o PGN.
- **iPhone:** só tinha o Chromium. Experimenta tu no Safari.
- **Uma versão 6.0 esquecida noutro separador:** a app pode voltar a pedir o resto de uma linha que já tinhas aprendido. Fora isso, não se perde nada.

## Decisões fáceis de reverter

- Uma linha que já treinaste mas é de um nível acima fica em pausa, com o progresso guardado. Podes mantê-las ativas com um toque.
- As linhas que te aparecem nas partidas passam à frente das outras no treino de hoje.
- Ficam guardadas as últimas 100 partidas.
- Vão para "Os meus erros" no máximo 3 erros por partida.

## Origem e licenças

- Puzzles, nomes e frequências: Lichess (CC0). Fontes das linhas: Wikibooks e Wikipedia, com ligação em cada uma.
- Sons: feitos por `scripts/gerar-sons.py`. Nada do Chess.com nem dos sons "standard" do Lichess.
- As ideias vieram do Lichess, do Chess.com e do Chessable, mas o código é todo escrito de raiz. A app continua em GPL-3.0.

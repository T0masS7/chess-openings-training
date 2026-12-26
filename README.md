# Treino de Aberturas

App pessoal para treinar aberturas de xadrez a jogar contra um bot.

## O que faz

- **Treino de hoje**: 5, 10 ou 20 minutos (escolhes nas Definições) com as linhas que chegaram ao dia de rever, uma ou duas novas, um minuto de *O que está em perigo?*, alguns dos teus erros e puzzles. Normalmente as linhas gastam até 60% do tempo. Com muitas em atraso gastam mais, e o treino pode esticar. Se saíres a meio, continuas no mesmo sítio enquanto não fechares a app.
- **Não esquecer**: cada linha tem um dia para voltar. Se acertares, volta 1, 3, 7, 14, 30 e depois 60 dias mais tarde. Se falhares, volta amanhã e depois num intervalo mais curto. Uma linha fica **sabida** quando, depois de a aprenderes, acertas em duas revisões seguidas, sem pistas. Com mais de 8 atrasadas, não entram novas.
- **Ver que estás a progredir**: a barra tem duas partes, as linhas sabidas (escuro) e as que estás a aprender (claro), e mexe logo no primeiro treino. Cada linha diz em que passo vai e quando volta: *1 de 3 · Volta amanhã*. No fim de cada uma, a app diz o que mudou. Se não contou, por ainda não ser o dia ou por teres pedido uma pista, também diz. Uma linha acabada fica guardada, mesmo que feches a app logo a seguir.
- **Aprender uma linha nova** tem três passos: primeiro vês e lês a ideia de cada jogada, depois jogas com ajuda, depois sozinho. Aprender não conta como erro. Se já a sabes, saltas para o último passo.
- **A tua semana**, na página *Progresso*: três frases com o que melhorou, onde falhas mais e o que treinar. Compara os últimos 7 dias com os 7 anteriores. Com menos de 3 partidas analisadas, diz que ainda não dá para saber. Uma vez por semana, o início lembra-te dela.
- **Progresso**: as linhas sabidas por abertura, quantas voltam nos próximos 14 dias, o que treinaste nas últimas 5 semanas, o teu nível nos puzzles e **o teu ponto fraco**: o tema onde falhas mais. Esse tema aparece mais vezes nos puzzles misturados.
- **As minhas partidas**: traz as tuas partidas acabadas do Chess.com, só com o teu nome de utilizador, ou de um PGN (Lichess ou outro).
  - **Rever**: a app diz onde a partida saiu do teu repertório e quem saiu. Depois para em cada erro teu até achares uma jogada melhor.
  - **Resumo primeiro**: acabada a análise, abre um ecrã com o gráfico, a precisão dos dois, o Elo, uma tabela com as jogadas de cada tipo (tuas e dele), as três fases e o que mais te custou. Tocar num número da tabela leva-te a essas jogadas. Tens dois botões, *Rever os meus erros* e *Ver a partida toda*, e voltas ao resumo quando quiseres. Contra o bot, abre pouco depois do fim, se não tocares em nada.
  - **Precisão**: em destaque está a das jogadas com a partida por decidir, e ao lado o normal para o teu nível. Usa a fórmula do Lichess e não se compara com a do Chess.com.
  - **Elo**: parte do nível que a app já conhece e junta o que jogaste com a partida por decidir, sem contar as jogadas das tuas linhas. Com menos de 5 partidas diz só um intervalo. Diz também se esta foi abaixo, dentro ou acima do teu nível. As contas, e quanto falham, estão em [docs/NIVEIS.md](docs/NIVEIS.md).
  - **Porquê?**: em qualquer jogada, tua ou dele. Tocas nela na lista, no gráfico ou no texto por baixo do tabuleiro. Uma seta verde mostra a melhor e, se foi um erro, uma vermelha mostra a resposta que o castiga. Uma frase diz o motivo: mate, garfo, cravada, ataque à descoberta, peça sem defesa ou material. Só aparece quando a app tem a certeza. *O que podia acontecer* e *O que era melhor* jogam a sequência no tabuleiro. Nos erros por resolver, primeiro tentas tu. A meio de uma partida contra o bot também podes pedir a melhor, mas conta como ajuda. Também aparece nos teus erros e nas linhas.
  - **Tempo para pensar**: se a partida trouxer o relógio (as do Chess.com trazem), diz se fizeste os erros à pressa, sem tempo, ou se pensaste e não viste a ameaça.
  - **Oportunidade perdida**: ele errou e tu não aproveitaste. Até 2 por partida também vão para *Os meus erros*.
  - Os erros graves que mais custaram, no máximo 3 por partida, vão para *Os meus erros*.
  - **O que te jogam**: quantas vezes te aparece cada resposta. As linhas que te aparecem são as primeiras a entrar no treino de hoje.
  - Ficam as últimas 100, só no aparelho. O teu nome e as partidas não vão no ficheiro exportado, e o nome do adversário nunca se guarda. Podes apagar tudo com um botão.
- **Jogar com treinador**: uma partida inteira contra o bot. Antes de uma asneira grave, a app avisa-te e deixa-te mudar de jogada. Se quiseres, mostra porquê.
- **Adversário realista**: uma partida contra alguém que abre com as jogadas mais comuns no nível que escolheres e erra tanto como as pessoas desse nível. Vem de partidas do Lichess (só as contas, sem nomes). No fim, diz até que jogada seguiste o teu repertório e quem saiu dele.
- **Treinar contra uma abertura**: o bot joga a abertura, e tu jogas do outro lado.
  - Escolhes a abertura, a variante e, se quiseres, a linha, ou procuras pelo nome. Estão lá todas, de todos os níveis, com o nível escrito, e também as que importaste. No topo aparecem as que mais te calham nas tuas partidas do Chess.com. Com *Surpreende-me*, só te digo a cor.
  - Começas **já na variante** ou **desde a primeira jogada**. Neste caso, se a tua jogada impedir a abertura, a app avisa-te e podes voltar atrás ou jogar assim.
  - O bot segue a linha dele. Se saíres dela, procura outra da mesma abertura. Sem nenhuma, joga como o adversário realista do nível que escolheres. Pode ser com treinador ou sem ele.
  - Nas **armadilhas**, tenta apanhar-te. Só no fim te diz se caíste.
  - No fim vês até que jogada seguiram a abertura, quem saiu e qual era a melhor resposta. Se já tiveres uma linha tua para essa posição, há um botão para a treinar. *Outra vez* repete a mesma, e *Outra variante* muda.
  - A app conta quantas vezes treinaste contra cada uma e como correu. Vale o primeiro fim de cada partida. O progresso das tuas linhas não muda.
- **Voltar atrás**, em todas as partidas contra o bot: tira a resposta dele e a tua última jogada, e jogas outra vez. Podes repetir até ao começo, também depois do mate ou de desistir. Ao ver uma jogada antiga, o botão passa a *Jogar a partir daqui*. Conta como ajuda: a partida não entra no nível nem na precisão média, e o erro fica na mesma em *Os meus erros*, uma só vez.
- **10 jogadas seguras**: depois de uma linha, joga 10 vezes sem perder material nem levar mate. Deixar passar uma peça de graça não conta como falhar. Se falhares, vês porquê e podes voltar atrás.
- **Castiga o erro**: ele acabou de errar, e tens de o aproveitar. Séries de 5: até 3 vêm das tuas partidas e as outras dos puzzles.
- **Ganha o que estava ganho**: as posições das tuas partidas em que estavas a ganhar por muito, e não ganhaste. Joga-as outra vez, contra o adversário realista.
- **Posso comer?**: dez capturas. Dizes se a troca compensa, e depois vês a troca toda no tabuleiro. As respostas estão todas confirmadas no Stockfish.
- **O que está em perigo?**: 60 segundos a tocar nas peças que se podem perder, tuas e dele.
- **Sequência**: puzzles cada vez mais difíceis, até falhares. Não mexe no teu nível.
- **Coordenadas**: 30 segundos a encontrar a casa pedida, de brancas ou de pretas.
- **Mates e finais** contra o motor: mate com dama, com torre, com duas torres e com dois bispos, e finais de peões e de torres. Se deixares fugir, a app diz logo e podes voltar atrás.
- **Os meus erros**: a app guarda os teus erros das partidas, contra o bot ou importadas, e volta a mostrar-te a posição. Vale qualquer jogada boa, não só a melhor. Se acertares, volta daqui a 3 dias; se falhares ou pedires uma pista, volta no dia seguinte. Com duas vezes certas seguidas, fica aprendido.
- **Puzzles**: 6000, de 400 a 2200 de dificuldade, escolhidos da base do Lichess. Os fáceis têm peças soltas, mates em 1 e 2, garfos e cravadas; mais acima entram ataques à descoberta, finais, desvios, peças presas, atrações e mates em 3. Começas no nível 450 e ele sobe e desce com os teus resultados, até 2400. Podes escolher um tema (aí o nível só mexe metade) ou deixar misturar: misturados, o tema só aparece no fim. Se falhares ou pedires uma pista, o puzzle volta daqui a 3 dias; se então acertares, volta mais uma vez passados 7.
- **Praticar** junta o que podes treinar à vontade: tudo o que está aqui em cima, *Continuar treino* (volta à última abertura, variante ou linha) e *Tudo misturado* (as aberturas ligadas). O bot responde com linhas do repertório.
- **As minhas aberturas**: em *Escolher*, ligas e desligas cada uma. Só as ligadas entram no treino de hoje e em *tudo misturado*. Desligar não apaga o progresso, e podes treinar uma desligada à mão.
- **Níveis**: 400, 700, 1000, 1500 e 2000. Escolhes o teu e mudas quando quiseres. Aos 400, cada linha para na tua 4.ª jogada; quando sobes, a app ensina só as jogadas novas. Os critérios estão em [docs/NIVEIS.md](docs/NIVEIS.md).
- Cada abertura tem uma página com o teu progresso. *Treinar tudo* usa a abertura toda e *Rever* só as linhas em que chegou o dia de rever.
- Se jogares a jogada certa de **outra abertura tua**, a app diz-te de qual é e não conta como erro.
- As variantes estão em cinco grupos: **principais**, **outras respostas**, **armadilhas**, **raras** e **castigar erros**. Cada uma mostra um mini-tabuleiro e o teu progresso.
- **Procurar** encontra linhas pelo nome (novo ou antigo), pelo código ECO ou por uma jogada: `Fantasy`, `B12`, `Cf3`, `Nf3` ou `1.e4 c6 2.Cf3`.
- **Página da variante**: toca numa variante para veres as linhas dela e se cada uma é nova, está a ser aprendida ou já a sabes, e quando volta. *Ver* mostra a linha jogada a jogada, sem contar para o progresso. *Treinar* treina só essa.
- **Armadilhas**: veem-se todas, de todos os níveis, e treinas as que quiseres. No treino de hoje só entram as do teu nível. No fim de cada uma vês quantos caem, em cada 100, e o que fazer se ele não cair. *Escapar* põe-te do outro lado, na posição de quem costuma cair.
- **Perigos para ti**, na página da Caro-Kann e do King's Gambit: jogadas que parecem naturais e perdem. Vês o castigo e depois encontras tu a jogada certa.
- **E agora?** No fim de cada linha, diz-te onde pôr as peças, que peão avançar e o que evitar.
- Se saíres da linha, avisa logo. O Stockfish diz se a jogada era boa (**fora do repertório**) ou se era um **erro**.
- **Pista**: o 1.º clique mostra a ideia e o 2.º mostra a jogada.
- **Barra de vantagem** ao lado do tabuleiro, como no Lichess, com a tua cor em baixo. Por baixo tens o valor em peões, ou "mate em N". Com + estás melhor. Desliga-se nas Definições.
- **Efeito de cada jogada**: ótima, boa, imprecisa, erro ou erro grave, com a vantagem antes e depois. Conta a tua probabilidade de vitória, com a fórmula e os limites do Lichess. As jogadas do repertório nunca aparecem como erro. Com a partida já decidida, uma jogada que perde 2 peões ou mais é **neutra** (um traço cinzento): não é boa, mas também não conta como erro.
- No fim da partida há um **gráfico da tua vantagem**. Toca num ponto para veres essa jogada no tabuleiro.
- **Desenhas** setas e marcas casas no tabuleiro: com o botão direito no PC, ou com o botão *Desenhar* no telemóvel. A seta roxa com "?" é sempre a da pista.
- **Andas para trás e para a frente** nas jogadas com os botões, com a lista de jogadas ou com as setas ← → do teclado. É só para ver: para jogar, volta à última.
- No fim da linha podes **continuar a partida** contra o bot. Escolhes a força dele numa barra, de cerca de 250 a cerca de 2000 de Elo. É uma estimativa: pode não bater certo com o teu Elo num site. Abaixo de 1350, erra como um jogador fraco: deixa peças por defender e não vê ameaças.
- Durante o treino, o nome no topo é o da posição que já está no tabuleiro. Assim não revela a jogada seguinte.
- O botão *voltar* do telemóvel vai para a página anterior.
- Nas **Definições** (roda dentada) mudas o tema (automático, claro ou escuro), as cores do tabuleiro, os sons, a força do bot e os minutos por dia.
- **Sons de madeira**: *Madeira seca* ou *Madeira cheia*, para jogada, captura, xeque, roque, promoção, erro e fim. Nas Definições ligas e desligas, mudas o volume e ouves cada um.
- Funciona sem internet depois da primeira visita, incluindo os sons e os puzzles.

Aberturas incluídas:

Para jogar com as **brancas**:

- **Italian Game** (12 linhas), a partir dos 400: Giuoco Pianissimo e Two Knights com 4.d3, sempre com o mesmo plano, e ainda 3...h6, 3...d6 e 3...Cd4.
- **Four Knights Game** (8), a partir dos 700: Spanish, Scotch e o que fazer contra 3...Bc5, 3...Bb4 e 3...d6.
- **Scotch Game** (11), **Vienna Game** (12) e **Queen's Gambit** (18), a partir dos 1000.
- **Ruy Lopez** (9), a partir dos 1500: Closed, Open, Berlin, Arkhangelsk, Steinitz, Classical e Bird.
- **Catalan Opening** (5), a partir dos 2000.
- **2.Cf3: outras respostas** (11): Philidor, Petrov, Damiano e outras. Serve à Italian, à Four Knights, à Scotch e à Ruy Lopez.

Para jogar com as **pretas**:

- **Scandinavian Defense** (12), a partir dos 400, contra 1.e4: com 3...Da5.
- **Sicilian Defense** (15), a partir dos 1500, contra 1.e4. A Najdorf (5...a6) entra aos 2000.
- **King's Indian Defense** (10), a partir dos 1500, contra 1.d4.
- **Grünfeld Defense** (4), a partir dos 2000, contra 1.d4.

As que já vinham de trás:

- **Caro-Kann** (46 linhas), de pretas contra 1.e4: Advance, Exchange (com o Panov Attack), Classical e Fantasy (Maróczy), e ainda respostas a 2.Cf3, 2.Bc4 (Hillbilly), 2.Cc3, 2.d3 (Breyer), 2.c4 (Accelerated Panov), 2.f4, 2.Dh5, 2.Df3 e 2.e5.
- **Sistema London** com 2.Bf4, de brancas (41 linhas): contra ...d5, ...Bf5, ...Cf6 com ...g6, ...c5 cedo, ...e5 (Englund Gambit), ...e6 (Horwitz), ...d6, 1...Cc6 (Mikenas), 2...Cc6, ...f5 (Dutch), e ...Ch5 a atacar o bispo.
- **Slav Defense** (26 linhas), de pretas contra 1.d4: contra 2.c4 jogas 2...c6 (Czech, Quiet, Exchange e 3.Cc3). Também tens respostas a 2.Bf4 (London), 2.Cf3, 2.Cc3, 2.e3 e 2.Bg5. E contra 1.c4 e 1.Cf3 jogas o mesmo, com ...c6 e ...d5.
- **Danish Gambit** (16 linhas), de brancas depois de 1.e4 e5: aceite com dois peões, aceite com um, e recusado com 3...d5 (Sörensen), 3...d6, 3...Cf6, 3...Cc6, 2...d6 (Maróczy) e 2...Cc6.
- **King's Gambit** (13 linhas), de brancas depois de 1.e4 e5: Fischer, Schallopp, Kieseritzky, Abbazia, Cunningham e MacLeod, e ainda 2...Bc5, 2...d5 (Falkbeer), 2...d6 e 2...Dh4+ (Keene).
- **Smith-Morra Gambit** (14 linhas), de brancas contra 1...c5: Classical, Scheveningen, Siberian, Fianchetto e Kan, e o que fazer quando recusam.
- **French Defense** (15 linhas), de pretas contra 1.e4: Advance, Exchange, 3.Cc3 (Steinitz e Classical), Tarrasch, 2.Cf3 e 2.Bc4.
- **1.e4: outras respostas** (13 linhas), de brancas contra 1...c5 (Alapin, 2.c3), 1...d5, 1...e6, 1...c6, 1...d6 e 1...Cc6. Se ligares uma abertura de 1.e4, a app sugere que ligues também os grupos que lhe fazem falta.
- Sete aberturas têm **Armadilhas** (13 linhas): o adversário joga o que parece natural, e perde.
- Muitas aberturas têm **Castigar erros** (ganhas material). A Caro-Kann, o London e a Slav têm **Jogadas imprecisas** (não ganhas nada, mas ficas bem).

Só a Caro-Kann, o London e a Slav começam **ligadas**. Ligas as que quiseres em *Escolher*. Uma abertura de brancas e uma defesa contra cada primeira jogada chegam.

As jogadas, o nível, a avaliação e a fonte de cada linha da versão 6.1 estão em [docs/LINHAS-V6.md](docs/LINHAS-V6.md), e as da 7.1 em [docs/LINHAS-V7.md](docs/LINHAS-V7.md). O resumo da versão 7.5 está em [docs/RELATORIO.md](docs/RELATORIO.md), o da 7.4 em [docs/RELATORIO-V7.4.md](docs/RELATORIO-V7.4.md), o da 7.3 em [docs/RELATORIO-V7.3.md](docs/RELATORIO-V7.3.md), o da 7.0 à 7.2 em [docs/RELATORIO-V7.md](docs/RELATORIO-V7.md) e o da 6 em [docs/RELATORIO-V6.md](docs/RELATORIO-V6.md).

**Nos gambitos dás material de propósito.** A avaliação pode ser negativa e isso não é um erro. A app diz o que tens em troca, na página da variante e no fim da linha, e a barra diz "deste um peão de propósito" em vez de "estás pior".

**Nomes.** São os nomes técnicos em inglês da base do Lichess, com o código ECO e as jogadas por baixo, para os poderes procurar noutros sítios. As linhas sem nome próprio ficam com uma descrição.

**As linhas novas entram aos poucos.** Quando treinas uma abertura inteira, ou tudo misturado, entram quatro de cada vez, da mais comum para a mais rara ao nível 400 a 1000 do Lichess. As raras só entram depois de treinares todas as comuns. Na Slav, a frequência foi contada em 848 partidas de torneios públicos do Lichess, com os dois jogadores até 1500 de força. É uma amostra pequena: serve para a ordem, não para a percentagem exata. Nas aberturas da versão 5, contei partidas de um mês da [base do Lichess](https://database.lichess.org): 44 559 com os dois jogadores até 1000 e, quando havia menos de 500 exemplos, 78 706 até 1500. Na página da variante podes escolher já qualquer uma.

**Até que ponto a teoria está confirmada.** Aparece no fim de cada linha:

| Diz | Quer dizer |
|---|---|
| Teoria confirmada na fonte | A linha está numa fonte lida |
| Por confirmar | Só foi visto um excerto da fonte, ou ela não cobre a linha toda |
| Só Stockfish | As jogadas são boas, mas não é teoria de livro |

Todas passam pelo Stockfish à profundidade 18.

O **E agora?** tem a sua própria fonte, que só aparece se disser tudo o que está no texto. Sem ela, diz *Por confirmar*: o Stockfish aprova as jogadas, mas nenhum livro foi lido sobre esse plano.

## Usar

<https://t0mass7.github.io/chess-openings-training/>

Este endereço só funciona depois de publicares a app (ver [Publicar](#publicar)).

**Instalar no telemóvel**

- Android (Chrome): menu ⋮ → *Adicionar ao ecrã principal* → *Instalar*.
- iPhone (Safari): *Partilhar* → *Adicionar ao ecrã principal*.

Espera que apareça "Pronta a funcionar sem internet" no fundo do ecrã inicial. A partir daí não precisas de rede.

**Desenhar no tabuleiro**

- PC: arrasta com o botão direito para fazer uma seta, ou clica com ele para marcar uma casa. Sai verde; com Shift vermelho, com Alt azul, com Shift+Alt amarelo.
- Telemóvel: *Desenhar* liga e desliga. Enquanto está ligado, as peças não mexem.
- Repetir o mesmo desenho apaga-o. *Limpar* apaga todos, e jogar também.

**Progresso**

Fica guardado só no aparelho onde treinas, com os teus erros, os puzzles, as aberturas ligadas e a força do bot. Para o passares para outro, usa *Exportar* num e *Importar* no outro, na página *Progresso*. Importar **substitui** o que lá estiver, incluindo as aberturas importadas. Ao fim de duas semanas sem exportar, a app lembra-te.

Quem vinha da versão 5 tem no mesmo sítio um botão para voltar ao progresso de antes da versão 6.

**Importar um PGN teu**

Nas Definições, carrega em *Importar PGN* e escolhe um ficheiro ou cola o texto. No Lichess, abre o estudo e usa *Partilhar e exportar* → *PGN do estudo*.

- Cada capítulo passa a ser uma variante, e os comentários passam a ser pistas.
- As tuas jogadas marcadas com `?` ou `??` não entram no treino.
- Os capítulos que não começam na posição inicial ficam de fora, e a app diz quais.

## Correr no PC

Precisa do [Node.js](https://nodejs.org) 22.18 ou mais recente.

```bash
npm install
```

```bash
npm run dev
```

Abre o endereço que aparece no terminal (normalmente <http://localhost:5173>).

## Outros comandos

| Comando | O que faz |
|---|---|
| `npm test` | Corre todos os testes |
| `npm run validar` | Passa todas as linhas pelo Stockfish e avisa se houver erros |
| `npm run validar -- 18 london` | O mesmo, mas só para `london.pgn` e com profundidade 18 |
| `npm run avaliar` | Calcula quanto vale cada posição nova das linhas, para a barra de vantagem (`avaliacoes.json`) |
| `npm run medir -- amostra.txt` | Conta, numa amostra de partidas do Lichess, que respostas aparecem em cada nível |
| `npm run quedas -- amostra.txt` | Conta quantos adversários caem em cada armadilha (`[Queda]`) |
| `npm run niveis` | Dá um nível a cada linha (`[Nivel]`), com os critérios de [docs/NIVEIS.md](docs/NIVEIS.md) |
| `npm run nomes` | Volta a criar a lista de nomes técnicos (`nomes.json`). Precisa de internet |
| `npm run puzzles` | Junta puzzles da base do Lichess até haver os do plano (`src/puzzles/faixas/`). Precisa de internet e lê uns 300 MB |
| `npm run livro -- aberturas.txt` | Faz o livro de aberturas do adversário realista (`src/bot/livro/`) a partir de uma amostra do Lichess |
| `npm run perfil -- amostra.txt medidas.txt` | Mede quanto perdem por jogada os jogadores de cada nível, para ele errar como eles |
| `npm run realista -- medidas.txt` | Compara o adversário realista com os jogadores do Lichess, e põe cada nível a jogar contra o anterior (`so-comparar` ou `so-duelos` para fazer só uma parte) |
| `npm run capturas` | Escolhe as perguntas de *Posso comer?* nos puzzles e confirma cada uma no Stockfish (`src/praticar/capturas.json`) |
| `npm run porque` | Abre o *Porquê?* de vários tipos de jogada, tuas e dele, na revisão e contra o bot, e confirma que não mostra a resposta de um erro por resolver |
| `npm run fechar` | Acaba uma linha, fecha logo a app e volta a abri-la, num separador e como app instalada: a linha tem de contar uma só vez |
| `npm run larguras` | Abre os ecrãs todos em 6 larguras e falha se algum alargar a página |
| `npm run migracao -- pasta-antiga dados.json` | Passa de uma versão antiga para a nova com dados guardados, e confirma que nada se perde, também sem internet |
| `npm run amostra -- amostra.txt` | Escolhe partidas públicas do Lichess para acertar o Elo. Precisa de internet |
| `npm run calibrar -- amostra.txt` | Analisa-as como a app, e guarda só números em `scripts/dados/medidas-lichess.txt`. Demora umas 2 horas, e se parar continua onde ia |
| `npm run ajustar-rating` | Acha os números do Elo e mede quanto falha, antes e depois, em partidas que não entraram nas contas |
| `npm run resumo` | Joga uma partida marcada contra o bot, desiste e confirma o resumo: que abre sozinho, que cabe no telemóvel e que não diz as respostas. Se falhar, deixa uma captura e o erro em `ensaios-falhados/` |
| `npm run atras` | Volta atrás em todas as partidas contra o bot, no telemóvel e no PC: roque, promoção, bot a pensar, mate, desistência e toque duplo. O bot tem as respostas marcadas, para dar sempre o mesmo. Vê também se o ícone no tabuleiro e o texto por baixo dizem o mesmo |
| `npm run contra` | Joga contra cada uma das 20 aberturas, nos dois começos, e confirma que o bot segue a linha e não denuncia as armadilhas |
| `npm run movimento` | Joga contra o bot e revê uma partida no navegador, e falha se a barra, a lista, os botões ou a página saltarem |
| `npm run fluidez -- pasta-antiga` | Mede a fluidez numa partida de 150 jogadas, com o processador 4 vezes mais lento. Com a pasta de outra versão, compara as duas |
| `npm run ensaiar` | Põe os patamares da força do bot a jogar uns contra os outros: cada um tem de ganhar ao anterior |
| `npm run build` | Cria a versão final em `dist/` |
| `npm run preview` | Mostra a versão final. É aqui que se testa o modo sem internet |

## Publicar

1. Torna o repositório público (*Settings → General → Change visibility*).
2. Em *Settings → Pages → Source*, escolhe *GitHub Actions*.
3. Em *Actions → Testar e publicar*, carrega em *Run workflow* na `main`.

A partir daí, cada alteração que chega à `main` é testada e publicada sozinha.

## Organização

| Pasta | Responsabilidade |
|---|---|
| `aberturas/` | Um ficheiro PGN por abertura |
| `src/regras/` | Regras do xadrez (chess.js) |
| `src/repertorio/` | Lê os PGN, diz se uma jogada está na linha, dá os nomes técnicos e faz a pesquisa |
| `src/bot/` | Escolhe a linha e as respostas, e joga a partida livre (`niveis.ts` diz como ele joga em cada Elo; `realista.ts` imita as pessoas de cada nível) |
| `src/motor/` | Fala com o Stockfish |
| `src/vantagem/` | Quanto vale cada posição: valores já feitos das linhas e contas em direto nas partidas |
| `src/niveis/` | Os níveis 400 a 2000: que linhas aparecem em cada um e até que jogada |
| `src/treino/` | Junta tudo numa sessão de treino, sem saber do ecrã |
| `src/puzzles/` | Os puzzles, o teu nível, a escolha do seguinte e a resolução |
| `src/partidas/` | As tuas partidas: buscar, ler, analisar, rever e contar o que te jogam |
| `src/praticar/` | Os jogos rápidos, os finais, as jogadas seguras, castigar erros e ganhar o que estava ganho |
| `src/progresso/` | Guarda, exporta e importa o progresso, os teus erros e os puzzles feitos |
| `src/interface/` | Tabuleiro, ecrãs e estilos |
| `public/motor/` | Stockfish 19 Lite |
| `public/sons/` | Os sons, com a origem e a licença |
| `scripts/` | Validar e avaliar linhas, criar a lista de nomes, escolher os puzzles, medir a força do bot e fazer os sons |
| `testes/` | Testes automáticos |

## Adicionar uma abertura à app

Para uso rápido, importa o PGN na própria app. Para a abertura ficar sempre incluída, cria um ficheiro `.pgn` em `aberturas/`. Não é preciso mexer no código: a app encontra-o sozinha. Cada partida do ficheiro é uma linha:

```
[Event "Nome da abertura"]
[Orientation "black"]
[Variante "Nome da variante"]
[Linha "Nome da linha"]
[Frequencia "33% 2.Cf3"]
[EmTroca "Se acabar com material a menos: o que ganhas em troca."]
[Nivel "400"]
[Confianca "fonte lida"]
[Fonte "De onde vem a teoria"]
[FonteUrl "https://..."]
[Agora "O que fazer quando a linha acaba."]
[AgoraFonte "De onde vem este plano"]
[AgoraFonteUrl "https://..."]

1. e4 c6 { Pista para a jogada c6. } 2. d4 d5 { Pista para a jogada d5. } *
```

- `Orientation` é o lado que jogas: `white` ou `black`.
- `Confianca` é `fonte lida`, `por confirmar` ou `só Stockfish`. Se só leste um excerto da fonte, é `por confirmar`.
- `Frequencia` é opcional: quantas vezes, em cada 100 partidas, o adversário faz essa jogada. Usa `por medir` se não souberes. Com esta etiqueta, a linha entra aos poucos. Sem ela, entra logo.
- `EmTroca` é obrigatória se a linha acabar com material a menos. `npm run validar` aceita aí jogadas que percam até 1,5 peões, e marca-as como *gambito*.
- `Nivel` é escrita por `npm run niveis`: não precisas de a pôr à mão.
- `SemCorte` com `sim` é a exceção escolhida à mão: a linha fica no `Nivel` que lá está e nunca se corta.
- `Queda` só se usa nas armadilhas: `69% 4...Dxb2 em 1234` diz quantos caem, em que jogada e em quantas partidas se contou. `npm run quedas` escreve-a. `SeNaoCair` diz o que fazer se ele não cair.
- `Origem` só se usa para alongar uma linha antiga: diz quantas jogadas (das duas cores) ela tinha, para o progresso não se perder.
- `Agora` é opcional: o texto do "E agora?". Usa frases curtas (até 18 palavras) e explica os termos técnicos. Se não tiveres um bom plano, não ponhas a etiqueta.
- `AgoraFonte` e `AgoraFonteUrl` só entram se a fonte disser tudo o que está no texto. Sem elas, a app mostra *Por confirmar*.
- `Variante` e `Linha` podem mudar de nome sem perderes progresso.
- A pista de uma jogada é o comentário logo a seguir a ela. Escreve a ideia, sem dizer a jogada.
- Uma pista só precisa de estar escrita numa das linhas que passam por essa posição.
- Podes pôr variantes entre parênteses. Cada uma conta como mais uma linha.
- Acaba cada linha numa jogada tua.
- Não mudes as jogadas nem o `Event` de uma linha que já exista: o progresso de quem a treinou está preso a eles. Podes juntar-lhe jogadas no fim, com `Origem`, ou juntar uma linha nova.
- Em cada posição, ensina só uma jogada tua. Assim a app sabe sempre qual é a certa.

Depois corre `npm run nomes` (junta os nomes técnicos das posições novas), `npm run niveis` (dá um nível a cada linha), `npm run avaliar` (avalia as posições novas), `npm test` (verifica estas regras) e `npm run validar` (verifica as jogadas com o Stockfish).

## Licença

GPL-3.0 ou posterior (ver `LICENSE`), porque usa Stockfish, chessground e chessops.

Os nomes das aberturas vêm de [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0, sem restrições).

Os puzzles vêm da [base de puzzles do Lichess](https://database.lichess.org/#puzzles) (CC0, sem restrições). Escolhi 6000 de 400 a 2200 de rating, bem votados por quem os fez, e confirmei todas as soluções com as regras do xadrez. A fasquia sobe com a dificuldade: pelo menos 100 tentativas abaixo de 600, 200 até 800, 500 até 1000 e 1000 daí para cima. Abaixo de 600 a base quase só tem mates, por isso aí aceitei peças soltas e cravadas com 50 tentativas ou mais. Muitas das peças soltas fáceis não vêm marcadas na base: encontrei-as no tabuleiro (a jogada toma uma peça que ninguém pode retomar). Mesmo assim, só há 17 cravadas abaixo de 500.

As tuas partidas chegam pela [API pública do Chess.com](https://www.chess.com/news/view/published-data-api), pedidas pelo teu próprio aparelho. A app não traz partidas, sons nem imagens do Chess.com.

As aberturas e os erros do adversário realista são contas feitas com partidas da [base do Lichess](https://database.lichess.org) (CC0, sem restrições). Não há partidas inteiras nem nomes no repositório.

As explicações dos finais são minhas, com a fonte escrita por baixo de cada uma.

Os sons são feitos de raiz por `scripts/gerar-sons.py` (Python com numpy), deste projeto, sem gravações de ninguém. Mais em `public/sons/LEIA-ME.md`.

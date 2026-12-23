# Treino de Aberturas

App pessoal para treinar aberturas de xadrez a jogar contra um bot.

## O que faz

- **Continuar treino** volta à última abertura ou variante que treinaste.
- Cada abertura tem um cartão com o teu progresso. *Treinar* usa a abertura toda, *Rever* só as linhas que já viste e ainda não sabes, e *Variantes* deixa-te escolher uma.
- **Surpreende-me** mistura tudo. O bot responde com linhas do repertório.
- Se saíres da linha, avisa logo. O Stockfish diz se a jogada era boa (**fora do repertório**) ou se era um **erro**.
- **Pista**: o 1.º clique mostra a ideia e o 2.º mostra a jogada.
- **Desenhas** setas e marcas casas no tabuleiro: com o botão direito no PC, ou com o botão *Desenhar* no telemóvel. A seta roxa com "?" é sempre a da pista.
- **Andas para trás e para a frente** nas jogadas com os botões, com a lista de jogadas ou com as setas ← → do teclado. É só para ver: para jogar, volta à última.
- No fim da linha podes **continuar a partida** contra o bot, em 5 níveis. Ele erra como um jogador fraco: deixa peças por defender e não vê ameaças.
- As linhas onde erras mais aparecem mais vezes.
- Nas **Definições** (roda dentada) mudas o tema (automático, claro ou escuro), as cores do tabuleiro, os sons e a força do bot.
- Funciona sem internet depois da primeira visita.

Aberturas incluídas: **Caro-Kann** (Avanço, Troca com Panov, Clássica) e **Sistema London** com 2.Bf4 (contra ...d5, ...Cf6 com ...g6, e ...c5 cedo).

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

Fica guardado só no aparelho onde treinas. Para o passares para outro, usa *Exportar* num e *Importar* no outro, nas Definições. Importar **substitui** o que lá estiver, incluindo as aberturas importadas.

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
| `npm run ensaiar` | Põe os níveis do bot a jogar entre si e mede quanto erram |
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
| `src/repertorio/` | Lê os PGN e diz se uma jogada está na linha |
| `src/bot/` | Escolhe a linha e as respostas, e joga a partida livre (`niveis.ts` tem os 5 níveis) |
| `src/motor/` | Fala com o Stockfish |
| `src/treino/` | Junta tudo numa sessão de treino, sem saber do ecrã |
| `src/progresso/` | Guarda, exporta e importa o progresso |
| `src/interface/` | Tabuleiro, ecrãs e estilos |
| `public/motor/` | Stockfish 19 Lite |
| `scripts/` | Validar linhas e medir níveis |
| `testes/` | Testes automáticos |

## Adicionar uma abertura à app

Para uso rápido, importa o PGN na própria app. Para a abertura ficar sempre incluída, cria um ficheiro `.pgn` em `aberturas/`. Não é preciso mexer no código: a app encontra-o sozinha. Cada partida do ficheiro é uma linha:

```
[Event "Nome da abertura"]
[Orientation "black"]
[Variante "Nome da variante"]
[Linha "Nome da linha"]
[Fonte "De onde vem a teoria"]
[FonteUrl "https://..."]

1. e4 c6 { Pista para a jogada c6. } 2. d4 d5 { Pista para a jogada d5. } *
```

- `Orientation` é o lado que jogas: `white` ou `black`.
- A pista de uma jogada é o comentário logo a seguir a ela. Escreve a ideia, sem dizer a jogada.
- Uma pista só precisa de estar escrita numa das linhas que passam por essa posição.
- Podes pôr variantes entre parênteses. Cada uma conta como mais uma linha.
- Acaba cada linha numa jogada tua.
- Em cada posição, ensina só uma jogada tua. Assim a app sabe sempre qual é a certa.

Depois corre `npm test` (verifica estas regras) e `npm run validar` (verifica as jogadas com o Stockfish).

## Licença

GPL-3.0 ou posterior (ver `LICENSE`), porque usa Stockfish, chessground e chessops.

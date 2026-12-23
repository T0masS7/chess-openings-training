# Treino de Aberturas

App pessoal para treinar aberturas de xadrez a jogar contra um bot.

## Usar

<https://t0mass7.github.io/chess-openings-training/>

Cada alteração que chega à `main` é testada e publicada sozinha pelo GitHub Actions (`.github/workflows/publicar.yml`).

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
| `npm test` | Testes do repertório, dos desvios e do bot |
| `npm run validar` | Passa todas as linhas pelo Stockfish e avisa se houver erros |
| `npm run build` | Cria a versão final em `dist/` |

## Organização

| Pasta | Responsabilidade |
|---|---|
| `aberturas/` | Um ficheiro PGN por abertura |
| `src/regras/` | Regras do xadrez (chess.js) |
| `src/repertorio/` | Lê os PGN e diz se uma jogada está na linha |
| `src/bot/` | Escolhe a linha e as respostas |
| `src/treino/` | Junta tudo numa sessão de treino, sem saber do ecrã |
| `src/interface/` | Tabuleiro, ecrãs e estilos |
| `public/motor/` | Stockfish 19 Lite |

## Adicionar uma abertura

Cria um ficheiro `.pgn` em `aberturas/`. A app encontra-o sozinha. Cada partida do ficheiro é uma linha:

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

Depois corre `npm test` e `npm run validar`.

## Licença

GPL-3.0 ou posterior (ver `LICENSE`), porque usa Stockfish, chessground e chessops.

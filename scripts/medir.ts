/**
 * Conta com que frequência os adversários jogam as respostas das nossas linhas, em cada faixa de Elo.
 * Lê uma amostra das partidas do Lichess (CC0) e escreve scripts/dados/respostas.json.
 * Uso: npm run medir -- amostra.txt
 * Cada linha da amostra é uma partida: a faixa (400, 700, 1000, 1500 ou 2000) e as primeiras jogadas.
 * Exemplo: "400 e4 e5 Nf3 Nc6". O README diz como se faz a amostra.
 */
import { createReadStream, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chessops/chess';
import { makeFen } from 'chessops/fen';
import { makeSanAndPlay, parseSan } from 'chessops/san';
import { NIVEIS } from '../src/niveis/niveis.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';

const amostra = process.argv[2];
if (!amostra) throw new Error('Falta o ficheiro da amostra.');

const pasta = fileURLToPath(new URL('../aberturas/', import.meta.url));
/** A posição sem a casa "en passant": cada programa a escreve à sua maneira. */
const semPassant = (fen: string): string => fen.split(' ').slice(0, 3).join(' ');

/** Posição em que joga o adversário → resposta → quantas vezes, em cada faixa. `n` é o total. */
const contas = new Map<string, Map<string, number[]>>();
const zeros = () => NIVEIS.map(() => 0);
for (const f of readdirSync(pasta).filter((n) => n.endsWith('.pgn'))) {
  for (const { cor, jogadas } of lerAbertura(readFileSync(pasta + f, 'utf8'), f)) {
    for (const j of jogadas) {
      if (j.cor === cor) continue;
      const posicao = contas.get(semPassant(j.chave)) ?? new Map([['n', zeros()]]);
      posicao.set(j.san.replace(/[+#]/, ''), zeros());
      contas.set(semPassant(j.chave), posicao);
    }
  }
}

let partidas = 0;
for await (const texto of createInterface({ input: createReadStream(amostra) })) {
  const [faixa, ...sans] = texto.split(' ');
  const i = NIVEIS.findIndex((n) => String(n) === faixa);
  if (i < 0) continue;
  partidas++;
  const jogo = Chess.default();
  for (const san of sans) {
    const lance = parseSan(jogo, san);
    if (!lance) break;
    const posicao = contas.get(semPassant(makeFen(jogo.toSetup())));
    const escrito = makeSanAndPlay(jogo, lance).replace(/[+#]/, '');
    if (!posicao) continue;
    posicao.get('n')![i]!++;
    const resposta = posicao.get(escrito);
    if (resposta) resposta[i]!++;
  }
}

const linhas = [...contas]
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([chave, r]) => ` ${JSON.stringify(chave)}: ${JSON.stringify(Object.fromEntries(r))}`);
writeFileSync(new URL('./dados/respostas.json', import.meta.url), `{\n${linhas.join(',\n')}\n}\n`);
console.log(`${partidas} partidas, ${contas.size} posições.`);

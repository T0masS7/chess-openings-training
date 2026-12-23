/**
 * Cria src/repertorio/nomes.json: o nome e o código ECO de cada posição das nossas linhas.
 * Os dados são do Lichess (licença CC0): https://github.com/lichess-org/chess-openings
 * Corre isto quando juntares linhas novas. Uso: npm run nomes
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parsePgn } from 'chessops/pgn';
import { Jogo } from '../src/regras/jogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { posicoes } from '../src/repertorio/tipos.ts';

/** Versão fixa, para o resultado ser sempre o mesmo. */
const VERSAO = '48a8c0e733facfdc9a3723fe882e51ec28014074';
const ORIGEM = `https://raw.githubusercontent.com/lichess-org/chess-openings/${VERSAO}`;

/** Nomes que o Lichess usa e que são menos conhecidos. */
const MAIS_CONHECIDOS: readonly [string, string][] = [['Maróczy Variation', 'Fantasy Variation (Maróczy)']];

const raiz = fileURLToPath(new URL('..', import.meta.url));
const pasta = `${raiz}aberturas/`;
const nossas = new Set(
  readdirSync(pasta)
    .filter((f) => f.endsWith('.pgn'))
    .flatMap((f) => lerAbertura(readFileSync(pasta + f, 'utf8'), f))
    .flatMap(posicoes),
);

const nomes = new Map<string, [eco: string, nome: string]>();
for (const volume of 'abcde') {
  const resposta = await fetch(`${ORIGEM}/${volume}.tsv`);
  if (!resposta.ok) throw new Error(`${volume}.tsv: o GitHub respondeu ${resposta.status}.`);
  const [, ...entradas] = (await resposta.text()).trim().split('\n');
  for (const entrada of entradas) {
    const [eco, nome, pgn] = entrada.split('\t') as [string, string, string];
    const jogo = new Jogo();
    for (const { san } of parsePgn(pgn)[0]!.moves.mainline()) {
      if (!jogo.jogarSan(san)) throw new Error(`${nome}: a jogada ${san} é ilegal.`);
    }
    if (!nossas.has(jogo.chave)) continue;
    nomes.set(jogo.chave, [eco, MAIS_CONHECIDOS.reduce((n, [de, para]) => n.replace(de, para), nome)]);
  }
}

const linhas = [...nomes]
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([chave, nome]) => ` ${JSON.stringify(chave)}: ${JSON.stringify(nome)}`);
writeFileSync(`${raiz}src/repertorio/nomes.json`, `{\n${linhas.join(',\n')}\n}\n`);
console.log(`${nomes.size} posições com nome.`);

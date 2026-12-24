/**
 * Conta com que frequência os adversários jogam as respostas das nossas linhas, em cada faixa de Elo.
 * Lê uma amostra das partidas do Lichess (CC0) e escreve scripts/dados/respostas.json.
 * Uso: npm run medir -- amostra.txt          (só junta as posições novas: as outras ficam como estão)
 *      npm run medir -- amostra.txt tudo     (volta a contar todas)
 * A amostra faz-se com `npm run amostra-aberturas`. Cada linha é uma partida: "400 e4 e5 Nf3 Nc6".
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NIVEIS } from '../src/niveis/niveis.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { contarRespostas, semPassant, semSinais, totais } from './respostas.ts';

const [amostra, tudo] = process.argv.slice(2);
if (!amostra) throw new Error('Falta o ficheiro da amostra.');

const pasta = fileURLToPath(new URL('../aberturas/', import.meta.url));
const destino = new URL('./dados/respostas.json', import.meta.url);
type Contas = Record<string, Record<string, number[]>>;
const antigas: Contas = tudo !== 'tudo' && existsSync(destino) ? JSON.parse(readFileSync(destino, 'utf8')) : {};

/** Posição em que joga o adversário → as respostas que estão nas linhas. */
const nossas = new Map<string, Set<string>>();
/** A meia-jogada mais funda de cada posição, para não ver mais das partidas do que é preciso. */
const funda = new Map<string, number>();
for (const f of readdirSync(pasta).filter((n) => n.endsWith('.pgn'))) {
  for (const { cor, jogadas } of lerAbertura(readFileSync(pasta + f, 'utf8'), f)) {
    for (const [i, j] of jogadas.entries()) {
      if (j.cor === cor) continue;
      const chave = semPassant(j.chave);
      funda.set(chave, Math.max(funda.get(chave) ?? 0, i + 1));
      nossas.set(chave, (nossas.get(chave) ?? new Set()).add(semSinais(j.san)));
    }
  }
}
// Uma posição antiga com uma resposta nova conta-se outra vez, para as percentagens serem todas da mesma amostra.
const novas = [...nossas].filter(([chave, sans]) => [...sans].some((san) => !antigas[chave]?.[san]));
const { partidas, contas } = await contarRespostas(amostra, new Set(novas.map(([chave]) => chave)), Math.max(1, ...novas.map(([chave]) => funda.get(chave)!)));

const juntas: Contas = Object.fromEntries(Object.entries(antigas).filter(([chave]) => nossas.has(chave)));
for (const [chave, sans] of novas) {
  const daqui = contas.get(chave)!;
  // Só entram as respostas novas. As que já lá estavam guardam as contas antigas, para nenhum nível mudar.
  const daNova = { n: totais(daqui), ...Object.fromEntries([...sans].map((san) => [san, daqui.get(san) ?? NIVEIS.map(() => 0)])) };
  const velha = antigas[chave];
  if (!velha) juntas[chave] = daNova;
  else {
    const escala = velha['n']!.map((n, i) => (daNova.n[i] ? n / daNova.n[i]! : 0));
    for (const san of sans) velha[san] ??= (daNova as Record<string, number[]>)[san]!.map((v, i) => Math.round(v * escala[i]!));
    juntas[chave] = velha;
  }
}

const linhas = Object.entries(juntas)
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([chave, r]) => ` ${JSON.stringify(chave)}: ${JSON.stringify(r)}`);
writeFileSync(destino, `{\n${linhas.join(',\n')}\n}\n`);
console.log(`${partidas} partidas. ${novas.length} posições novas ou com respostas novas, ${linhas.length} no total.`);

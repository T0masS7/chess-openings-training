/**
 * Faz o livro de aberturas do adversário realista: em cada faixa de nível, o que se joga mesmo, e quantas vezes.
 *   npm run livro -- /caminho/aberturas.txt    (feito por npm run amostra-aberturas)
 * Só entram contas, sem nomes nem partidas inteiras. Escreve src/bot/livro/faixa-400.json e os outros.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { NIVEIS } from '../src/niveis/niveis.ts';
import { Jogo } from '../src/regras/jogo.ts';

const [amostra] = process.argv.slice(2);
if (!amostra) throw new Error('Falta a amostra.');
/** Até à 10.ª jogada de cada lado. */
const MEIAS_JOGADAS = 20;
/** Com menos partidas do que isto, um caminho nem se conta. */
const MIN_NO_CAMINHO = 5;
/** Em cada faixa ficam as posições mais jogadas, e só com estas partidas ou mais. As cinco faixas cabem em 150 KB. */
const [POSICOES, MIN_NA_POSICAO] = [2600, 30];
/** Uma jogada entra no livro com esta parte das partidas da posição. */
const MIN_PARTE = 0.02;

const porFaixa = new Map<string, string[]>(NIVEIS.map((n) => [String(n), []]));
for (const linha of readFileSync(amostra, 'utf8').split('\n')) {
  const espaco = linha.indexOf(' ');
  porFaixa.get(linha.slice(0, espaco))?.push(linha.slice(espaco + 1));
}

/** Quantas vezes se fez cada jogada, por posição: chegar lá por outra ordem conta na mesma. */
type Contas = Map<string, Map<string, { vezes: number; para: string }>>;

function contar(partidas: string[]): Contas {
  partidas.sort();
  const jogadas = partidas.map((p) => p.split(' ', MEIAS_JOGADAS));
  const contas: Contas = new Map();
  const jogo = new Jogo();
  // As partidas estão por ordem: as que começam igual ficam seguidas.
  function ver(de: number, ate: number, n: number): void {
    if (n === MEIAS_JOGADAS) return;
    const { chave } = jogo;
    const daqui = contas.get(chave) ?? new Map<string, { vezes: number; para: string }>();
    contas.set(chave, daqui);
    for (let i = de; i < ate; ) {
      const san = jogadas[i]![n];
      let fim = i + 1;
      while (fim < ate && jogadas[fim]![n] === san) fim++;
      if (san && fim - i >= MIN_NO_CAMINHO) {
        const lance = jogo.jogarSan(san);
        if (lance) {
          const conta = daqui.get(lance.san) ?? { vezes: 0, para: jogo.chave };
          conta.vezes += fim - i;
          daqui.set(lance.san, conta);
          ver(i, fim, n + 1);
          jogo.desfazer();
        }
      }
      i = fim;
    }
  }
  ver(0, partidas.length, 0);
  return contas;
}

/** `e4 60(…)` é uma jogada, quantas vezes em cada 100 e o que vem a seguir. `=12` é a 12.ª posição já escrita. */
function escrever(contas: Contas): { texto: string; posicoes: number } {
  const numeros = new Map<string, number>();
  const totais = [...contas.values()].map((jogadas) => [...jogadas.values()].reduce((soma, j) => soma + j.vezes, 0)).sort((a, b) => b - a);
  const minimo = Math.max(MIN_NA_POSICAO, totais[POSICOES] ?? 0);
  function posicao(chave: string): string {
    const jogadas = [...(contas.get(chave)?.values() ?? [])];
    const total = jogadas.reduce((soma, j) => soma + j.vezes, 0);
    if (total < minimo) return '';
    const feita = numeros.get(chave);
    if (feita !== undefined) return `=${feita}`;
    numeros.set(chave, numeros.size);
    const daqui = [...contas.get(chave)!].filter(([, j]) => j.vezes / total >= MIN_PARTE).sort(([, a], [, b]) => b.vezes - a.vezes);
    return `(${daqui.map(([san, j]) => `${san} ${Math.round((100 * j.vezes) / total)}${posicao(j.para)}`).join(',')})`;
  }
  return { texto: posicao(new Jogo().chave), posicoes: numeros.size };
}

let peso = 0;
for (const [faixa, partidas] of porFaixa) {
  const { texto, posicoes } = escrever(contar(partidas));
  const json = JSON.stringify({ partidas: partidas.length, livro: texto });
  const comprimido = gzipSync(json, { level: 9 }).length;
  peso += comprimido;
  writeFileSync(new URL(`../src/bot/livro/faixa-${faixa}.json`, import.meta.url), json + '\n');
  console.log(`${faixa}: ${partidas.length} partidas, ${posicoes} posições, ${Math.round(comprimido / 1000)} KB comprimidos`);
}
console.log(`Ao todo: ${Math.round(peso / 1000)} KB comprimidos.`);

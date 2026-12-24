/**
 * Escolhe as perguntas de "Posso comer?" nas posições dos puzzles e confirma cada uma no Stockfish. Só entram:
 * - as que compensam, e em que comer é mesmo uma boa jogada: num puzzle, muitas vezes há um mate melhor;
 * - as que não compensam, e em que comer é mesmo um erro.
 * Em cada faixa ficam até 200 de cada lado, com 40% das boas fáceis (ninguém come de volta).
 *   npm run capturas
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { cortar } from '../src/explicar/sequencia.ts';
import { Motor } from '../src/motor/motor.ts';
import { capturasDe, type Captura } from '../src/praticar/posso-comer.ts';
import { abrirPuzzle, COMECO_DAS_FAIXAS, type PuzzleGuardado } from '../src/puzzles/base.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { materialAMais, materialDepois } from '../src/regras/material.ts';
import { eBoa, efeitoDe } from '../src/vantagem/efeito.ts';
import { ligacaoNode } from './ligacao-node.ts';

const QUANTAS = { facil: 80, boa: 120, ma: 200 };
type Grupo = keyof typeof QUANTAS;
const CONTAS = { profundidade: 14, tempoMs: 3000 };
/** Dizer que compensa pede mais certeza: um mate melhor pode só aparecer mais fundo. */
const COM_CALMA = { profundidade: 18, tempoMs: 15_000 };
/** Quantas ficam de cada posição: repetir a mesma posição não ensina mais. */
const POR_POSICAO = 1;

const grupoDe = ({ compensa, defendem }: Captura): Grupo => (compensa ? (defendem === 0 ? 'facil' : 'boa') : 'ma');

async function confirmada(motor: Motor, { fen, cor, uci, compensa, ganho }: Captura, contas: typeof CONTAS): Promise<boolean> {
  const [antes] = await motor.analisar({ fen, ...contas });
  const [depois] = await motor.analisar({ fen, lances: [uci], ...contas });
  if (!antes || !depois) return false;
  const boa = eBoa(efeitoDe(antes.pontos, -depois.pontos));
  // E, jogando os dois bem, o material tem de acabar como a app diz.
  const fica = materialDepois(fen, [uci, ...cortar(fenDepois(fen, uci), depois.variante)], cor) - materialAMais(fen, cor);
  return compensa ? boa && fica >= ganho : !boa && fica < 0;
}

const fenDepois = (fen: string, uci: string): string => {
  const jogo = new Jogo(fen);
  jogo.jogarUci(uci);
  return jogo.fen;
};

const escolhidas: Record<string, Record<Grupo, string[]>> = {};
const vistas = { sim: 0, nao: 0, simFora: 0, naoFora: 0 };
const filas = COMECO_DAS_FAIXAS.map((faixa) => {
  escolhidas[faixa] = { facil: [], boa: [], ma: [] };
  const puzzles: PuzzleGuardado[] = JSON.parse(readFileSync(new URL(`../src/puzzles/faixas/${faixa}.json`, import.meta.url), 'utf8'));
  // Pela ordem do código, que é ao calhas: assim a escolha sai sempre igual.
  return { faixa, porVer: puzzles.map(abrirPuzzle).sort((a, b) => (a.id < b.id ? -1 : 1)) };
});

await Promise.all(
  Array.from({ length: Math.min(availableParallelism(), 4) }, async () => {
    const motor = new Motor(ligacaoNode());
    for (const { faixa, porVer } of filas) {
      const daFaixa = escolhidas[faixa]!;
      const falta = (grupo: Grupo) => daFaixa[grupo].length < QUANTAS[grupo];
      while (porVer.length > 0 && (['facil', 'boa', 'ma'] as const).some(falta)) {
        const puzzle = porVer.shift()!;
        // As mais raras primeiro.
        const capturas = capturasDe(puzzle)
          .filter((c) => falta(grupoDe(c)))
          .sort((a, b) => 'boa facil ma'.indexOf(grupoDe(a)) - 'boa facil ma'.indexOf(grupoDe(b)));
        if (capturas.length === 0) continue;
        let quantas = 0;
        for (const captura of capturas) {
          if (quantas >= POR_POSICAO) break;
          const serve = (await confirmada(motor, captura, CONTAS)) && (!captura.compensa || (await confirmada(motor, captura, COM_CALMA)));
          vistas[captura.compensa ? (serve ? 'sim' : 'simFora') : serve ? 'nao' : 'naoFora']++;
          if (!serve || !falta(grupoDe(captura))) continue;
          daFaixa[grupoDe(captura)].push(`${puzzle.id}${captura.uci}`);
          quantas++;
        }
      }
    }
    motor.fechar();
  }),
);
const porEscrever = Object.fromEntries(
  Object.entries(escolhidas).map(([faixa, grupos]) => [faixa, Object.fromEntries(Object.entries(grupos).map(([g, v]) => [g, v.sort().join(' ')]))]),
);
writeFileSync(new URL('../src/praticar/capturas.json', import.meta.url), `${JSON.stringify(porEscrever, null, 1)}\n`);
for (const [faixa, g] of Object.entries(escolhidas)) console.log(faixa, `fáceis ${g.facil.length}, boas ${g.boa.length}, más ${g.ma.length}`);
console.log(`Ficaram de fora ${vistas.simFora} das ${vistas.sim + vistas.simFora} que compensavam e ${vistas.naoFora} das ${vistas.nao + vistas.naoFora} que não.`);

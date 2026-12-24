/**
 * Põe à prova as frases do "Porquê?": compara o motivo que a app encontra em cada puzzle do Lichess com os
 * temas que o Lichess lhe deu. Diz quantas vezes acerta quando fala.
 * Uso: npm run motivos -- puzzles.csv [ver garfo]     (cada linha: posição, lances, rating, temas)
 */
import { readFileSync } from 'node:fs';
import { motivoDe, type TipoDeMotivo } from '../src/explicar/motivo.ts';
import { Jogo } from '../src/regras/jogo.ts';

const TEMAS: Partial<Record<TipoDeMotivo, string[]>> = {
  mate: ['mate'],
  'peca-solta': ['hangingPiece'],
  garfo: ['fork'],
  descoberta: ['discoveredAttack', 'discoveredCheck', 'doubleCheck'],
  cravada: ['pin'],
};

const [ficheiro, , aVer] = process.argv.slice(2);
if (!ficheiro) throw new Error('Falta o ficheiro com os puzzles.');
const contas = new Map<string, { fala: number; certo: number; ha: number }>();
const conta = (tipo: string) => contas.get(tipo) ?? contas.set(tipo, { fala: 0, certo: 0, ha: 0 }).get(tipo)!;
let puzzles = 0;
let mudos = 0;
for (const linha of readFileSync(ficheiro, 'utf8').split('\n')) {
  const [fen, lances, , marcados = ''] = linha.split(',');
  if (!fen || !lances) continue;
  puzzles++;
  const temas = marcados.split(' ');
  const [dele, ...solucao] = lances.split(' ');
  const jogo = new Jogo(fen);
  const trocada = jogo.possiveis.find((l) => l.uci === dele)?.captura;
  jogo.jogarUci(dele!);
  const motivo = motivoDe(jogo.fen, solucao.slice(0, 6), { trocada });
  for (const [tipo, nomes] of Object.entries(TEMAS)) if (nomes.some((t) => temas.includes(t))) conta(tipo).ha++;
  if (!motivo) mudos++;
  else {
    const nomes = TEMAS[motivo.tipo];
    const certo = nomes?.some((t) => temas.includes(t)) ?? false;
    conta(motivo.tipo).fala++;
    if (certo) conta(motivo.tipo).certo++;
    else if (aVer === motivo.tipo) console.log(jogo.fen, solucao.join(' '), '|', motivo.frase, '|', marcados);
  }
}
console.log(`${puzzles} puzzles. Sem motivo: ${mudos}.`);
for (const [tipo, { fala, certo, ha }] of contas) {
  console.log(`${tipo}: fala ${fala} vezes, certo em ${((100 * certo) / Math.max(1, fala)).toFixed(1)}%. O Lichess marca ${ha}.`);
}

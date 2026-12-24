/**
 * Quanto demora a app a analisar uma partida, neste computador e com um só motor.
 *   npm run tempo -- /caminho/amostra.txt [quantas] [elo mínimo] [elo máximo]
 * A amostra é a de amostra.ts. Num telemóvel demora mais.
 */
import { readFileSync } from 'node:fs';
import { Motor } from '../src/motor/motor.ts';
import { analisarPartida } from '../src/partidas/analisar.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { Avaliacoes } from '../src/vantagem/avaliacoes.ts';
import { ligacaoNode } from './ligacao-node.ts';

const [ficheiro, quantas = '20', de = '0', ate = '4000'] = process.argv.slice(2);
if (!ficheiro) throw new Error('Falta o ficheiro da amostra.');
const partidas = readFileSync(ficheiro, 'utf8').trim().split('\n').map((l) => l.split(' '));
const escolhidas = partidas.filter(([elo]) => Number(elo) >= Number(de) && Number(elo) < Number(ate)).slice(0, Number(quantas));

const motor = new Motor(ligacaoNode());
const tempos: number[] = [];
let posicoes = 0;
for (const [, , , , ...sans] of escolhidas) {
  const jogo = new Jogo();
  for (const san of sans) if (!jogo.jogarSan(san)) break;
  posicoes += jogo.chaves.length;
  const inicio = performance.now();
  await analisarPartida({ motor: () => motor, jogo, cor: 'brancas', doRepertorio: () => false, avaliacoes: new Avaliacoes() });
  tempos.push((performance.now() - inicio) / 1000);
}
const ordenados = [...tempos].sort((a, b) => a - b);
const em = (parte: number) => ordenados[Math.floor(parte * (ordenados.length - 1))]!.toFixed(1);
console.log(`${tempos.length} partidas, ${Math.round(posicoes / tempos.length)} posições em média`);
console.log(`Segundos por partida: metade até ${em(0.5)}, 9 em 10 até ${em(0.9)}, a pior ${em(1)}`);
process.exit(0);

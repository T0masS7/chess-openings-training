/**
 * Confirma com o Stockfish que os finais de src/praticar/finais.ts se ganham ou empatam mesmo.
 * Uso: npm run finais
 */
import { Motor } from '../src/motor/motor.ts';
import { FINAIS } from '../src/praticar/finais.ts';
import { ligacaoNode } from './ligacao-node.ts';

const motor = new Motor(ligacaoNode());
let mas = 0;
for (const { nome, objetivo, posicoes } of FINAIS) {
  if ('pecas' in posicoes) continue; // Dama, torres e dois bispos ganham sempre.
  for (const fen of posicoes) {
    const [melhor] = await motor.analisar({ fen, profundidade: 26, tempoMs: 4000, limpar: true });
    const pontos = melhor?.pontos ?? NaN;
    const certa = objetivo === 'empatar' ? Math.abs(pontos) < 60 : pontos > 400;
    if (!certa) mas++;
    console.log(`${certa ? 'certa' : 'ERRADA'}  ${nome}: ${fen}  ${pontos}`);
  }
}
motor.fechar();
process.exit(mas > 0 ? 1 : 0);

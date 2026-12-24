/**
 * Analisa uma amostra de partidas do Lichess com a mesma análise da app, para calibrar o rating de uma partida.
 *   npm run calibrar -- /caminho/amostra.txt /caminho/medidas.txt
 * Demora cerca de uma hora. Se parar a meio, continua onde ia. Cada linha das medidas é um jogador numa partida.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { Motor } from '../src/motor/motor.ts';
import { analisarPartida } from '../src/partidas/analisar.ts';
import { resumoDaPartida } from '../src/partidas/resumo.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { Avaliacoes } from '../src/vantagem/avaliacoes.ts';
import { ligacaoNode } from './ligacao-node.ts';

const [amostra, medidas] = process.argv.slice(2);
if (!amostra || !medidas) throw new Error('Falta a amostra ou o ficheiro das medidas.');
const MOTORES = 3;

const partidas = readFileSync(amostra, 'utf8').trim().split('\n');
const feitas = new Set(existsSync(medidas) ? readFileSync(medidas, 'utf8').trim().split('\n').map((l) => Number(l.split(' ')[0])) : []);
const porFazer = partidas.flatMap((linha, i) => (feitas.has(i) ? [] : [{ i, linha }]));
const semTeoria = () => false;

async function trabalhar(): Promise<void> {
  const motor = new Motor(ligacaoNode());
  for (let proxima = porFazer.shift(); proxima; proxima = porFazer.shift()) {
    const { i, linha } = proxima;
    const [brancas, pretas, ritmo, resultado, ...sans] = linha.split(' ');
    const jogo = new Jogo();
    for (const san of sans) if (!jogo.jogarSan(san)) break;
    const avaliacoes = new Avaliacoes();
    await analisarPartida({ motor: () => motor, jogo, cor: 'brancas', doRepertorio: semTeoria, avaliacoes });
    const { jogadas, precisao, contas, fases } = resumoDaPartida({ jogo, cor: 'brancas', doRepertorio: semTeoria, avaliacoes });
    const linhas = (['tu', 'ele'] as const).map((quem) => {
      const graves = contas[quem]['erro-grave'].length + contas[quem].erro.length + contas[quem].oportunidade.length;
      return [
        ...[i, quem === 'tu' ? brancas : pretas, ritmo, resultado, jogadas.filter((j) => j.quem === quem).length],
        ...[precisao[quem]?.toFixed(1), graves, contas[quem]['erro-grave'].length],
        fases.map((f) => `${f.fase}:${f.precisao[quem]?.toFixed(1)}`).join(','),
        jogadas.filter((j) => j.quem === quem).map((j) => `${j.antes}/${j.depois}`).join(','),
      ].join(' ');
    });
    appendFileSync(medidas!, linhas.join('\n') + '\n');
  }
}
await Promise.all(Array.from({ length: MOTORES }, trabalhar));
console.log(`${partidas.length} partidas medidas.`);
process.exit(0);

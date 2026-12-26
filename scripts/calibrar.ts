/**
 * Analisa uma amostra de partidas do Lichess com a mesma análise da app, para calibrar o rating de uma partida.
 *   npm run calibrar -- /caminho/amostra.txt [medidas.txt]
 * Demora umas 2 horas. Se parar a meio, continua onde ia. Cada linha das medidas é um jogador numa partida, só com
 * números: nem nomes nem jogadas. Por isso, as medidas podem ficar no repositório (`scripts/dados/medidas-lichess.txt`):
 * se se perder a amostra, `npm run amostra` faz outra igual, e continua-se daqui.
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Motor } from '../src/motor/motor.ts';
import { analisarPartida } from '../src/partidas/analisar.ts';
import { resumoDaPartida } from '../src/partidas/resumo.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { Repertorio } from '../src/repertorio/repertorio.ts';
import { teoriaLivre } from '../src/treino/teoria.ts';
import { Avaliacoes } from '../src/vantagem/avaliacoes.ts';
import { ligacaoNode } from './ligacao-node.ts';

const [amostra, medidas = 'scripts/dados/medidas-lichess.txt'] = process.argv.slice(2);
if (!amostra) throw new Error('Falta a amostra.');
mkdirSync(dirname(medidas), { recursive: true });
/** Um por núcleo, no máximo: a análise tem um limite de tempo, e com o computador cheio via menos. */
const MOTORES = Number(process.env.MOTORES ?? 3);

const partidas = readFileSync(amostra, 'utf8').trim().split('\n');
const feitas = new Set(existsSync(medidas) ? readFileSync(medidas, 'utf8').trim().split('\n').map((l) => Number(l.split(' ')[0])) : []);
const porFazer = partidas.flatMap((linha, i) => (feitas.has(i) ? [] : [{ i, linha }]));
const semTeoria = () => false;
/** As jogadas das linhas da app não contam para o rating: aqui também se tiram, a quem as tiver feito. */
const repertorios = new Map(readdirSync('aberturas').map((f) => [f, new Repertorio(lerAbertura(readFileSync(`aberturas/${f}`, 'utf8'), f))]));
const teorias = { tu: teoriaLivre(repertorios, 'brancas'), ele: teoriaLivre(repertorios, 'pretas') };

async function trabalhar(): Promise<void> {
  const motor = new Motor(ligacaoNode());
  for (let proxima = porFazer.shift(); proxima; proxima = porFazer.shift()) {
    const { i, linha } = proxima;
    const [grupo, brancas, pretas, ritmo, resultado, ...sans] = linha.split(' ');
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
        // Só depois da 7.5: o grupo (ver amostra.ts), o Elo do outro e as jogadas que são das linhas da app.
        ...[grupo, quem === 'tu' ? pretas : brancas],
        jogadas.filter((j) => j.quem === quem).map((j) => Number(teorias[quem].doRepertorio(jogo.chaves[j.n - 1]!, j.lance.uci))).join(''),
      ].join(' ');
    });
    appendFileSync(medidas!, linhas.join('\n') + '\n');
  }
}
await Promise.all(Array.from({ length: MOTORES }, trabalhar));
console.log(`${partidas.length} partidas medidas.`);
process.exit(0);

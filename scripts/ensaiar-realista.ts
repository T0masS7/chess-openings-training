/**
 * Confirma que o adversário realista joga como os jogadores de cada faixa: põe-o a jogar contra si mesmo, analisa as
 * partidas como a app e compara com as do Lichess. Depois, cada faixa tem de ganhar à anterior.
 *   npm run realista -- /caminho/medidas.txt [partidas por faixa] [faixa,faixa]
 */
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { lerLivro } from '../src/bot/livro.ts';
import { Realista, type Feitio } from '../src/bot/realista.ts';
import { Motor } from '../src/motor/motor.ts';
import { NIVEIS, type Nivel } from '../src/niveis/niveis.ts';
import { analisarPartida } from '../src/partidas/analisar.ts';
import { resumoDaPartida } from '../src/partidas/resumo.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { Avaliacoes } from '../src/vantagem/avaliacoes.ts';
import { FAIXAS_DO_LICHESS } from './faixas.ts';
import { ligacaoNode } from './ligacao-node.ts';

const [medidas, quantas = '24', quais = NIVEIS.join()] = process.argv.slice(2);
if (!medidas) throw new Error('Faltam as medidas (npm run calibrar).');
const faixas = quais.split(',').map(Number) as Nivel[];
const MAX_MEIAS_JOGADAS = 160;

const ler = (nome: string) => JSON.parse(readFileSync(new URL(`../src/bot/livro/${nome}.json`, import.meta.url), 'utf8'));
const perfis = ler('perfis');
const feitios = new Map<Nivel, Feitio>(NIVEIS.map((n) => [n, { livro: lerLivro(ler(`faixa-${n}`).livro), perfil: perfis[n] }]));

interface Lado { jogadas: number; precisao: number; graves: number }
const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const meio = (v: number[]) => v.toSorted((a, b) => a - b)[Math.floor(v.length / 2)]!;
const contas = (lados: Lado[]) => ({
  precisao: meio(lados.map((l) => l.precisao)),
  /** Erros graves em cada 100 jogadas: as partidas não têm todas o mesmo tamanho. */
  graves: (100 * media(lados.map((l) => l.graves))) / media(lados.map((l) => l.jogadas)),
});

const deles = readFileSync(medidas, 'utf8').trim().split('\n').map((l) => l.split(' '));
const noLichess = (faixa: Nivel) => {
  const [, de, ate] = FAIXAS_DO_LICHESS.find(([n]) => Number(n) === faixa)!;
  return contas(deles.filter((c) => Number(c[1]) >= de && Number(c[1]) < ate && Number(c[4]) >= 15).map((c) => ({ jogadas: Number(c[4]), precisao: Number(c[5]), graves: Number(c[7]) })));
};

async function jogar(motor: Motor, brancas: Nivel, pretas: Nivel): Promise<Jogo> {
  const jogo = new Jogo();
  const [a, b] = [brancas, pretas].map((n) => new Realista(motor, feitios.get(n)!));
  while (!jogo.fim && jogo.historico.length < MAX_MEIAS_JOGADAS) jogo.jogarUci(await (jogo.vez === 'brancas' ? a : b)!.pensar(jogo));
  return jogo;
}

type Tarefa = (motor: Motor) => Promise<void>;
async function emParalelo(tarefas: Tarefa[]): Promise<void> {
  await Promise.all(
    Array.from({ length: Math.min(availableParallelism(), 4) }, async () => {
      const motor = new Motor(ligacaoNode());
      for (let t = tarefas.shift(); t; t = tarefas.shift()) await t(motor);
      motor.fechar();
    }),
  );
}

const deBots = new Map<Nivel, Lado[]>(faixas.map((f) => [f, []]));
const duelos = new Map<Nivel, number[]>(faixas.map((f) => [f, []]));
const semTeoria = () => false;
const tarefas: Tarefa[] = [];
for (let i = 0; i < Number(quantas); i++) {
  for (const faixa of faixas) {
    tarefas.push(async (motor) => {
      const jogo = await jogar(motor, faixa, faixa);
      const avaliacoes = new Avaliacoes();
      await analisarPartida({ motor: () => motor, jogo, cor: 'brancas', doRepertorio: semTeoria, avaliacoes });
      const resumo = resumoDaPartida({ jogo, cor: 'brancas', doRepertorio: semTeoria, avaliacoes });
      for (const quem of ['tu', 'ele'] as const) {
        const jogadas = resumo.jogadas.filter((j) => j.quem === quem).length;
        if (jogadas >= 15) deBots.get(faixa)!.push({ jogadas, precisao: resumo.precisao[quem]!, graves: resumo.contas[quem]['erro-grave'].length });
      }
    });
    const anterior = NIVEIS[NIVEIS.indexOf(faixa) - 1];
    if (anterior === undefined) continue;
    tarefas.push(async (motor) => {
      const jogo = i % 2 ? await jogar(motor, faixa, anterior) : await jogar(motor, anterior, faixa);
      const lado = i % 2 ? 1 : -1;
      let pontos = jogo.fim ? (jogo.fim.vencedor === undefined ? 0.5 : jogo.fim.vencedor === 'brancas' ? 1 : 0) : null;
      if (pontos === null) {
        const [melhor] = await motor.analisar({ fen: jogo.fen, profundidade: 12 });
        const deBrancas = melhor!.pontos * (jogo.vez === 'brancas' ? 1 : -1);
        pontos = deBrancas > 200 ? 1 : deBrancas < -200 ? 0 : 0.5;
      }
      duelos.get(faixa)!.push(lado === 1 ? pontos : 1 - pontos);
    });
  }
}
await emParalelo(tarefas);

let falhas = 0;
for (const faixa of faixas) {
  const [bot, gente] = [contas(deBots.get(faixa)!), noLichess(faixa)];
  const duelo = duelos.get(faixa)!;
  const bem = Math.abs(bot.precisao - gente.precisao) <= 5 && Math.abs(bot.graves / gente.graves - 1) <= 0.25 && (duelo.length === 0 || media(duelo) > 0.5);
  if (!bem) falhas++;
  console.log(
    `${faixa}: precisão ${bot.precisao.toFixed(0)} (Lichess ${gente.precisao.toFixed(0)}), ` +
      `erros graves em 100 jogadas ${bot.graves.toFixed(1)} (Lichess ${gente.graves.toFixed(1)})` +
      (duelo.length > 0 ? `, contra a faixa anterior ${duelo.reduce((a, b) => a + b, 0)} em ${duelo.length}` : '') +
      (bem ? '' : '  <- fora do que se quer'),
  );
}
process.exit(falhas ? 1 : 0);

/** Partidas entre bots, em vários processos, para medir a força de cada um. */
import { availableParallelism } from 'node:os';
import type { Nivel } from '../src/bot/niveis.ts';
import { Bot } from '../src/bot/bot.ts';
import { Motor } from '../src/motor/motor.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { ligacaoNode } from './ligacao-node.ts';

const MAX_LANCES = 200;
/** Posições de partida calmas e parecidas com as da app. */
const ABERTURAS = [
  'e4 c6 d4 d5',
  'd4 d5 Bf4 Nf6',
  'e4 e5 Nf3 Nc6',
  'd4 Nf6 Bf4 g6',
  'e4 c5 Nf3 d6',
  'd4 d5 c4 c6',
  'e4 e6 d4 d5',
  'c4 e5 Nc3 Nf6',
];

export interface Duelo {
  forte: Nivel;
  fraco: Nivel;
  /** Pontos do mais forte: 1 por vitória, meio por empate. */
  pontos: number;
  jogos: number;
}

/** Resultado do ponto de vista das brancas: 1, 0,5 ou 0. */
async function jogar(motor: Motor, brancas: Nivel, pretas: Nivel, abertura: string): Promise<number> {
  const jogo = new Jogo();
  for (const san of abertura.split(' ')) jogo.jogarSan(san);
  const bot = new Bot(motor);
  while (!jogo.fim && jogo.historico.length < MAX_LANCES) {
    jogo.jogarUci(await bot.pensar(jogo, jogo.vez === 'brancas' ? brancas : pretas));
  }
  const { fim } = jogo;
  if (fim) return fim.vencedor === undefined ? 0.5 : fim.vencedor === 'brancas' ? 1 : 0;
  // Partidas longas de mais: decide o Stockfish.
  const [melhor] = await motor.analisar({ fen: jogo.fen, profundidade: 12 });
  const pontos = melhor!.pontos * (jogo.vez === 'brancas' ? 1 : -1);
  return pontos > 200 ? 1 : pontos < -200 ? 0 : 0.5;
}

/** Joga `jogos` partidas por par. O mais forte joga ora de brancas, ora de pretas. */
export async function duelos(pares: [forte: Nivel, fraco: Nivel][], jogos: number): Promise<Duelo[]> {
  const lista = pares.map(([forte, fraco]) => ({ forte, fraco, pontos: 0, jogos }));
  const fila = Array.from({ length: jogos }, (_, i) => lista.map((duelo) => ({ duelo, i }))).flat();
  await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
      const motor = new Motor(ligacaoNode());
      for (let jogo = fila.pop(); jogo; jogo = fila.pop()) {
        const { duelo, i } = jogo;
        const abertura = ABERTURAS[(i >> 1) % ABERTURAS.length]!;
        const pontos = i % 2
          ? await jogar(motor, duelo.forte, duelo.fraco, abertura)
          : 1 - (await jogar(motor, duelo.fraco, duelo.forte, abertura));
        duelo.pontos += pontos;
      }
      motor.fechar();
    }),
  );
  return lista;
}

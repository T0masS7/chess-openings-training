/**
 * Põe os níveis do bot a jogar uns contra os outros e mede quanto erram.
 * Uso: npm run ensaiar [-- jogos por par]
 */
import { availableParallelism } from 'node:os';
import { BotFraco } from '../src/bot/bot-fraco.ts';
import { NIVEIS, type Nivel } from '../src/bot/niveis.ts';
import { Motor } from '../src/motor/motor.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { ligacaoNode } from './ligacao-node.ts';

const JOGOS = Number(process.argv[2] ?? 12);
const MAX_LANCES = 160;
const ABERTURAS = ['e4 c6 d4 d5', 'd4 d5 Bf4 Nf6', 'e4 e5 Nf3 Nc6', 'd4 Nf6 Bf4 g6'];

const contas = NIVEIS.map(() => ({ lances: 0, perda: 0, graves: 0 }));

/** Resultado do ponto de vista das brancas: 1, 0,5 ou 0. */
async function jogar(motor: Motor, brancas: Nivel, pretas: Nivel, abertura: string): Promise<number> {
  const jogo = new Jogo();
  for (const san of abertura.split(' ')) jogo.jogarSan(san);
  const bot = new BotFraco(motor);
  const avaliar = async () =>
    Math.max(-1000, Math.min(1000, (await motor.analisar({ fen: jogo.fen, profundidade: 9 }))[0]!.pontos));
  let antes = await avaliar();
  while (!jogo.fim && jogo.historico.length < MAX_LANCES) {
    const nivel = jogo.vez === 'brancas' ? brancas : pretas;
    jogo.jogarUci(await bot.pensar(jogo, nivel));
    const depois = await avaliar();
    const conta = contas[nivel.numero - 1]!;
    // Só contam posições ainda por decidir: com a partida ganha, qualquer jogada serve.
    if (Math.abs(antes) < 700) {
      const perda = Math.max(0, antes + depois);
      conta.lances++;
      conta.perda += perda;
      if (perda >= 200) conta.graves++;
    }
    antes = depois;
  }
  const fim = jogo.fim;
  if (fim) return fim.vencedor === undefined ? 0.5 : fim.vencedor === 'brancas' ? 1 : 0;
  const final = antes * (jogo.vez === 'brancas' ? 1 : -1);
  return final > 200 ? 1 : final < -200 ? 0 : 0.5;
}

const pares = NIVEIS.slice(1).map((forte, i) => ({ fraco: NIVEIS[i]!, forte, pontos: 0 }));
const fila = pares.flatMap((par) => Array.from({ length: JOGOS }, (_, i) => ({ par, i })));
await Promise.all(
  Array.from({ length: availableParallelism() }, async () => {
    const motor = new Motor(ligacaoNode());
    for (let jogo = fila.pop(); jogo; jogo = fila.pop()) {
      const { par, i } = jogo;
      const abertura = ABERTURAS[(i >> 1) % ABERTURAS.length]!;
      // O forte joga ora de brancas, ora de pretas.
      const pontos = i % 2
        ? await jogar(motor, par.forte, par.fraco, abertura)
        : 1 - (await jogar(motor, par.fraco, par.forte, abertura));
      par.pontos += pontos;
    }
    motor.fechar();
  }),
);

for (const [i, c] of contas.entries()) {
  const { numero, nome } = NIVEIS[i]!;
  console.log(
    `Nível ${numero} (${nome}): perde em média ${(c.perda / c.lances / 100).toFixed(2)} peões por jogada; ` +
      `erro grave 1 em cada ${(c.lances / Math.max(1, c.graves)).toFixed(1)} jogadas`,
  );
}
for (const { fraco, forte, pontos } of pares) {
  console.log(`Nível ${forte.numero} contra nível ${fraco.numero}: ${pontos} em ${JOGOS}`);
}

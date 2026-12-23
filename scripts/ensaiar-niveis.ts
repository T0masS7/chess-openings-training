/**
 * Põe os patamares do bot a jogar uns contra os outros. Cada um tem de ganhar ao anterior.
 * Uso: npm run ensaiar [-- jogos por par [elo,elo ...]]   (ex.: npm run ensaiar -- 100 1350,1300)
 */
import { ELO_MAXIMO, ELO_MINIMO, nivelDoElo } from '../src/bot/niveis.ts';
import { duelos } from './arena.ts';

/** 50 pontos é pouco para se notar em poucas partidas. */
const DISTANCIA = 150;
/** À volta da passagem do bot fraco para o Stockfish limitado, vê-se mais de perto. */
const PASSAGEM: [number, number][] = [[1350, 1300], [1400, 1350]];

const [jogos = 40, ...escolhidos] = process.argv.slice(2);
const patamares: [forte: number, fraco: number][] = [];
for (let elo = ELO_MINIMO; elo < ELO_MAXIMO; elo += DISTANCIA) {
  patamares.push([Math.min(elo + DISTANCIA, ELO_MAXIMO), elo]);
}
const pares = escolhidos.length
  ? escolhidos.map((par) => String(par).split(',').map(Number) as [number, number])
  : [...patamares, ...PASSAGEM];

let falhas = 0;
for (const [forte, fraco] of pares) {
  // Um par de cada vez, para se ver o resultado à medida que sai.
  const [duelo] = await duelos([[nivelDoElo(forte), nivelDoElo(fraco)]], Number(jogos));
  const parte = duelo!.pontos / duelo!.jogos;
  const limitada = Math.min(0.99, Math.max(0.01, parte));
  const distancia = Math.round(400 * Math.log10(limitada / (1 - limitada)));
  if (parte <= 0.5) falhas++;
  console.log(
    `${forte} contra ${fraco}: ${duelo!.pontos} em ${duelo!.jogos} (${distancia > 0 ? '+' : ''}${distancia} de Elo)` +
      (parte <= 0.5 ? '  <- não ganhou' : ''),
  );
}
process.exitCode = falhas ? 1 : 0;

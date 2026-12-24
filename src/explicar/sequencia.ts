import type { Motor } from '../motor/motor.ts';
import { Jogo } from '../regras/jogo.ts';
import { ganhoAoComer } from '../regras/perigo.ts';

/** As jogadas que se veem no tabuleiro: as tuas e as dele, contadas uma a uma. */
const NO_MINIMO = 4;
const NO_MAXIMO = 6;
/** Um mate mostra-se até ao fim, se não for muito longe. */
const ATE_AO_MATE = 9;

const LIMITES = { profundidade: 14, tempoMs: 1500 };

/** Joga o que der a partir de `fen`. Para na primeira jogada que não exista ou no fim do jogo. */
export function jogoDaSequencia(fen: string, lances: readonly string[]): Jogo {
  const jogo = new Jogo(fen);
  for (const uci of lances) if (jogo.fim || !jogo.jogarUci(uci)) break;
  return jogo;
}

/** Só as que existem mesmo nesta posição. */
export const jogaveis = (fen: string, lances: readonly string[]): string[] =>
  jogoDaSequencia(fen, lances).historico.map(({ uci }) => uci);

/** A última jogada comeu uma peça e pode ser comida de volta? Parar aí mostrava uma conta errada. */
function aMeioDeUmaTroca(fen: string, lances: readonly string[]): boolean {
  const jogo = jogoDaSequencia(fen, lances);
  const ultima = jogo.historico.at(-1);
  return ultima !== undefined && !jogo.fim && ultima.san.includes('x') && ganhoAoComer(jogo.fen, ultima.para) > 0;
}

/** O que se mostra de uma sequência do motor: até ao mate, ou 4 a 6 jogadas sem parar a meio de uma troca. */
export function cortar(fen: string, lances: readonly string[]): string[] {
  const todas = jogaveis(fen, lances.slice(0, ATE_AO_MATE));
  if (jogoDaSequencia(fen, todas).fim?.vencedor) return todas;
  for (let n = Math.min(NO_MAXIMO, todas.length); n >= NO_MINIMO; n--) {
    if (!aMeioDeUmaTroca(fen, todas.slice(0, n))) return todas.slice(0, n);
  }
  return todas.slice(0, NO_MAXIMO);
}

/** Pede ao motor o que falta, até haver jogadas que cheguem para se perceber. */
export async function completar(
  motor: Motor,
  fen: string,
  comeco: readonly string[],
  sinal?: AbortSignal,
): Promise<string[]> {
  let lances = jogaveis(fen, comeco);
  while (lances.length < NO_MINIMO) {
    const jogo = jogoDaSequencia(fen, lances);
    if (jogo.fim) break;
    const [melhor] = await motor.analisar({ fen, lances, ...LIMITES }, sinal);
    const novas = jogaveis(jogo.fen, melhor?.variante ?? []);
    if (novas.length === 0) break;
    lances = [...lances, ...novas];
  }
  return cortar(fen, lances);
}

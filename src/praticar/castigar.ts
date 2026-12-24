import type { Aleatorio } from '../bot/bot-repertorio.ts';
import { motivoDe } from '../explicar/motivo.ts';
import { lancesDe, type PartidaGuardada } from '../partidas/partida-guardada.ts';
import { E_UM_ERRO } from '../partidas/resumo.ts';
import type { Puzzle } from '../puzzles/base.ts';
import { Jogo, type Cor } from '../regras/jogo.ts';
import { doLado, probabilidade } from '../vantagem/vantagem.ts';

/** "Castiga o erro": ele acabou de errar, e tens de o aproveitar. */
export const POR_SERIE = 5;
/** Quantas podem vir das tuas partidas. As outras são puzzles, para haver sempre alguma nova. */
const DAS_TUAS = 3;
/** Já estavas a ganhar por muito, ou nem com o erro dele ficas melhor: aí, aproveitá-lo não muda nada. */
const [JA_GANHO, FICAS_MELHOR] = [85, 60];

export interface ErroDele {
  /** A posição antes da jogada dele, e a jogada (UCI). */
  antes: { fen: string; jogada: string };
  /** A posição em que tens de o castigar. */
  fen: string;
  cor: Cor;
  /** O que o motor jogava, ou a solução do puzzle. Em UCI. */
  castigo: string[];
  /** Vem de uma partida tua? */
  minha: boolean;
}

/** Os erros dele numa partida tua já analisada que davam para castigar. */
export function errosDele({ lances, cor, analise }: Pick<PartidaGuardada, 'lances' | 'cor' | 'analise'>): ErroDele[] {
  if (!analise) return [];
  const { pontos, sequencias } = analise;
  const melhores = analise.melhores.split(' ');
  const jogo = new Jogo();
  const erros: ErroDele[] = [];
  for (const [i, uci] of lancesDe({ lances }).entries()) {
    const { vez, fen } = jogo;
    if (!jogo.jogarUci(uci)) break;
    const [antes, depois] = [pontos[i], pontos[i + 1]];
    if (vez === cor || antes === undefined || depois === undefined || jogo.fim) continue;
    const [tinhas, tens] = [antes, depois].map((p) => probabilidade(doLado(p, cor))) as [number, number];
    if (tens - tinhas < E_UM_ERRO || tinhas > JA_GANHO || tens < FICAS_MELHOR) continue;
    const melhor = melhores[i + 1];
    const castigo = sequencias?.[i + 1]?.split(' ') ?? (melhor && melhor !== '-' ? [melhor] : []);
    erros.push({ antes: { fen, jogada: uci }, fen: jogo.fen, cor, castigo, minha: true });
  }
  return erros;
}

/** Num puzzle, a primeira jogada é sempre o erro do adversário. */
export function erroDoPuzzle({ fen, lances: [jogada, ...castigo], cor }: Pick<Puzzle, 'fen' | 'lances' | 'cor'>): ErroDele {
  const jogo = new Jogo(fen);
  jogo.jogarUci(jogada!);
  return { antes: { fen, jogada: jogada! }, fen: jogo.fen, cor, castigo, minha: false };
}

/** O castigo vê-se no tabuleiro: um mate, um garfo, uma peça sem defesa… Sem isso, qualquer jogada parecia servir. */
export function veSeOCastigo({ antes, fen, castigo }: ErroDele): boolean {
  const comida = new Jogo(antes.fen).jogarUci(antes.jogada)?.captura;
  return motivoDe(fen, castigo, { tua: true, trocada: comida }) !== null;
}

/** Uma série: primeiro as das tuas partidas, à sorte, e depois os puzzles. As que já saíram ficam para o fim. */
export function umaSerie(
  minhas: readonly ErroDele[],
  puzzles: readonly Puzzle[],
  jaSairam: ReadonlySet<string>,
  aleatorio: Aleatorio = Math.random,
): ErroDele[] {
  const baralhar = <T>(lista: readonly T[]): T[] =>
    lista.map((v) => [aleatorio(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const novas = (lista: ErroDele[]) => [...lista.filter((e) => !jaSairam.has(e.fen)), ...lista.filter((e) => jaSairam.has(e.fen))];
  const tuas: ErroDele[] = [];
  for (const erro of novas(baralhar(minhas))) {
    if (tuas.length === DAS_TUAS) break;
    if (veSeOCastigo(erro)) tuas.push(erro);
  }
  const outras = novas(baralhar(puzzles).slice(0, 4 * POR_SERIE).map(erroDoPuzzle));
  return [...tuas, ...outras].slice(0, POR_SERIE);
}

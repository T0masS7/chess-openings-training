import type { Cor } from '../regras/jogo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { lancesDe, type PartidaGuardada } from './partida-guardada.ts';

/** Quantas partidas tuas passaram por cada linha. É por isto que as linhas novas entram primeiro. */
export type Encontros = ReadonlyMap<string, number>;

type DaPartida = Pick<PartidaGuardada, 'lances' | 'cor'>;

/**
 * Cada partida conta para as linhas que a acompanharam durante mais tempo. Tem de lá estar pelo
 * menos uma resposta do adversário: a tua primeira jogada não diz nada sobre o que te jogam.
 */
export function encontros(partidas: readonly DaPartida[], linhas: readonly Linha[]): Encontros {
  const vezes = new Map<string, number>();
  for (const partida of partidas) {
    const lances = lancesDe(partida);
    const iguais = linhas
      .filter((l) => l.cor === partida.cor)
      .map((l) => ({ id: l.id, n: quantasIguais(l, lances) }));
    const maior = Math.max(0, ...iguais.map(({ n }) => n));
    if (maior < 2) continue;
    for (const { id, n } of iguais) if (n === maior) vezes.set(id, (vezes.get(id) ?? 0) + 1);
  }
  return vezes;
}

function quantasIguais({ jogadas }: Linha, lances: readonly string[]): number {
  let n = 0;
  while (n < jogadas.length && jogadas[n]!.uci === lances[n]) n++;
  return n;
}

export interface Resposta {
  /** A jogada do adversário, em UCI. */
  uci: string;
  vezes: number;
}

/** O que te jogam de cada lado: de brancas, a resposta à tua 1.ª jogada; de pretas, a 1.ª jogada deles. */
export interface OQueTeJogam {
  cor: Cor;
  /** A tua primeira jogada, quando jogas de brancas. */
  depoisDe?: string;
  partidas: number;
  /** Da mais comum para a mais rara. */
  respostas: Resposta[];
}

export function oQueTeJogam(partidas: readonly DaPartida[]): OQueTeJogam[] {
  const grupos = new Map<string, OQueTeJogam>();
  for (const { cor, lances } of partidas) {
    const [primeira, segunda] = lances.split(' ');
    const dele = cor === 'brancas' ? segunda : primeira;
    if (!primeira || !dele) continue;
    const chave = cor === 'brancas' ? primeira : '';
    const grupo = grupos.get(chave) ?? { cor, ...(chave && { depoisDe: chave }), partidas: 0, respostas: [] };
    grupos.set(chave, grupo);
    grupo.partidas++;
    const igual = grupo.respostas.find((r) => r.uci === dele);
    if (igual) igual.vezes++;
    else grupo.respostas.push({ uci: dele, vezes: 1 });
  }
  for (const { respostas } of grupos.values()) respostas.sort((a, b) => b.vezes - a.vezes);
  return [...grupos.values()].sort((a, b) => b.partidas - a.partidas);
}

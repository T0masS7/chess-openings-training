import { jogoDe } from '../partidas/analisar.ts';
import { lancesDe, type PartidaGuardada, type Resultado } from '../partidas/partida-guardada.ts';
import type { Jogo } from '../regras/jogo.ts';
import { materialAMais } from '../regras/material.ts';
import { doLado, probabilidade } from '../vantagem/vantagem.ts';

/** "Ganha o que estava ganho": posições das tuas partidas em que estavas a ganhar por muito, e não ganhaste. */

/** A partir daqui, em pontos da probabilidade de vitória, era para ganhar. */
const A_GANHAR = 88;
/** Mostram-se as mais recentes. */
export const MAX_GANHOS = 12;

export interface PosicaoGanha {
  /** O código da partida. */
  id: string;
  quando: number;
  resultado: Exclude<Resultado, 'ganhei'>;
  cor: PartidaGuardada['cor'];
  /** Quantas meias-jogadas estavam feitas. */
  n: number;
  /** Em peões, na altura. Pode não ser nenhum, se o que tinhas era um ataque. */
  material: number;
}

/** A última vez, em cada partida, em que era a tua vez e estavas a ganhar por muito. */
export function posicoesGanhas(partidas: readonly PartidaGuardada[]): PosicaoGanha[] {
  return [...partidas]
    .sort((a, b) => b.quando - a.quando)
    .flatMap((partida) => {
      const { cor, resultado, analise } = partida;
      if (!analise || resultado === 'ganhei') return [];
      const quantas = lancesDe(partida).length;
      const n = analise.pontos.findLastIndex(
        (p, i) => i < quantas && (i % 2 === 0) === (cor === 'brancas') && probabilidade(doLado(p, cor)) >= A_GANHAR,
      );
      return n < 0 ? [] : [{ partida, resultado, n }];
    })
    .slice(0, MAX_GANHOS)
    .map(({ partida, resultado, n }) => {
      const { id, quando, cor } = partida;
      return { id, quando, cor, resultado, n, material: materialAMais(ateLa(partida, n).fen, cor) };
    });
}

/** A partida até a essa posição, com as jogadas todas. */
export const ateLa = (partida: Pick<PartidaGuardada, 'lances'>, n: number): Jogo =>
  jogoDe({ lances: lancesDe(partida).slice(0, n).join(' ') });

/** O nome do registo de quantas vezes já a ganhaste. */
export const recordeDe = (id: string) => `ganho-${id}` as const;

import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Variante } from './catalogo.ts';
import { ultimoNome } from './nomes.ts';
import { posicoes, type Linha } from './tipos.ts';

/** A posição que melhor mostra uma variante, e como se chega lá. */
export interface Retrato {
  posicao: string;
  sans: string[];
  /** Verdadeiro se for só um exemplo: a variante não tem uma posição de partida só dela. */
  exemplo: boolean;
}

/** Jogadas escritas num nome, ex.: "Contra ...Cf6 e ...g6" → Cf6, g6. */
const JOGADAS = /[RDTBC]?[a-h]?x?[a-h][1-8]/g;

export function retratoDaVariante({ nome, linhas }: Variante): Retrato {
  const linha = linhas[0]!;
  const ate = ondeSeVe(nome, linha).n;
  const n = ate || linha.jogadas.length;
  return {
    posicao: posicoes(linha)[n - 1]!,
    sans: linha.jogadas.slice(0, n).map((j) => j.san),
    exemplo: ate === 0,
  };
}

/**
 * Quantas jogadas da linha chegam para se ver a variante. 0 se o nome não o disser. É certo quando o nome técnico é o de
 * uma posição; quando só fala de jogadas, como "Contra ...d5", pode ainda ir dar a outra variante.
 */
export function ondeSeVe(nome: string, linha: Linha): { n: number; certo: boolean } {
  const comNome = posicoes(linha).findIndex((p) => ultimoNome([p])?.nome.endsWith(nome));
  if (comNome >= 0) return { n: comNome + 1, certo: true };

  const sans = linha.jogadas.map((j) => notacaoPortuguesa(j.san));
  let ate = 0;
  for (const jogada of nome.match(JOGADAS) ?? []) {
    const onde = sans.indexOf(jogada, ate);
    if (onde < 0) break;
    ate = onde + 1;
  }
  return { n: ate, certo: false };
}

/** Os códigos ECO por que as linhas se repartem: "B12", "B13–B14" ou "A45, D00". */
export function codigosEco(linhas: readonly Linha[]): string {
  const codigos = [...new Set(linhas.flatMap((l) => l.oficial?.eco ?? []))].sort();
  const [primeiro, ultimo] = [codigos[0], codigos.at(-1)];
  if (!primeiro || !ultimo) return '';
  const mesmoVolume = codigos.length > 1 && primeiro[0] === ultimo[0];
  return mesmoVolume ? `${primeiro}–${ultimo}` : codigos.join(', ');
}

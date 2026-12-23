import type { Armazem } from '../progresso/progresso.ts';
import type { Origem } from '../treino/escolha.ts';

/**
 * Gostos deste aparelho: aspeto, som e o que treinaste por último.
 * Ficam à parte do progresso, para nunca o porem em risco.
 */

export const TEMAS = ['auto', 'claro', 'escuro'] as const;
export const TABULEIROS = ['castanho', 'verde', 'azul', 'cinzento'] as const;
export type Tema = (typeof TEMAS)[number];
export type CoresDoTabuleiro = (typeof TABULEIROS)[number];

interface Dados {
  tema: Tema;
  tabuleiro: CoresDoTabuleiro;
  som: boolean;
  /** A barra de vantagem ao lado do tabuleiro. */
  barra: boolean;
  ultimo: Origem | null;
  /** O último dia em que acabaste o treino de hoje, ou vazio. */
  hojeFeito: string;
}

const CHAVE = 'treino-de-aberturas.preferencias';

export class Preferencias {
  #armazem: Armazem;
  #dados: Dados;

  constructor(armazem: Armazem) {
    this.#armazem = armazem;
    this.#dados = ler(armazem);
  }

  get tema(): Tema {
    return this.#dados.tema;
  }
  set tema(tema: Tema) {
    this.#mudar({ tema });
  }

  get tabuleiro(): CoresDoTabuleiro {
    return this.#dados.tabuleiro;
  }
  set tabuleiro(tabuleiro: CoresDoTabuleiro) {
    this.#mudar({ tabuleiro });
  }

  get som(): boolean {
    return this.#dados.som;
  }
  set som(som: boolean) {
    this.#mudar({ som });
  }

  get barra(): boolean {
    return this.#dados.barra;
  }
  set barra(barra: boolean) {
    this.#mudar({ barra });
  }

  /** O último treino escolhido, ou null se ainda não houve nenhum. */
  get ultimo(): Origem | null {
    return this.#dados.ultimo;
  }
  set ultimo(ultimo: Origem | null) {
    this.#mudar({ ultimo });
  }

  get hojeFeito(): string {
    return this.#dados.hojeFeito;
  }
  set hojeFeito(hojeFeito: string) {
    this.#mudar({ hojeFeito });
  }

  #mudar(mudanca: Partial<Dados>): void {
    this.#dados = { ...this.#dados, ...mudanca };
    try {
      this.#armazem.gravar(CHAVE, JSON.stringify(this.#dados));
    } catch {
      // Sem espaço, a escolha vale até fechares a app. Não vale um aviso.
    }
  }
}

/** O que estiver em falta ou estragado volta ao valor de origem, sem incomodar ninguém. */
function ler(armazem: Armazem): Dados {
  let bruto: Record<string, unknown> = {};
  try {
    const lido: unknown = JSON.parse(armazem.ler(CHAVE) ?? '{}');
    if (typeof lido === 'object' && lido !== null) bruto = lido as Record<string, unknown>;
  } catch {
    // Texto estragado: fica tudo de origem.
  }
  return {
    tema: umDe(TEMAS, bruto['tema']),
    tabuleiro: umDe(TABULEIROS, bruto['tabuleiro']),
    som: bruto['som'] === true,
    barra: bruto['barra'] !== false,
    ultimo: lerOrigem(bruto['ultimo']),
    hojeFeito: typeof bruto['hojeFeito'] === 'string' ? bruto['hojeFeito'] : '',
  };
}

const umDe = <T extends string>(opcoes: readonly T[], valor: unknown): T =>
  opcoes.find((o) => o === valor) ?? opcoes[0]!;

function lerOrigem(bruto: unknown): Origem | null {
  if (typeof bruto !== 'object' || bruto === null) return null;
  const { abertura, variante, linha } = bruto as Record<string, unknown>;
  if (typeof abertura !== 'string') return {};
  if (typeof variante !== 'string') return { abertura };
  return { abertura, variante, ...(typeof linha === 'string' && { linha }) };
}

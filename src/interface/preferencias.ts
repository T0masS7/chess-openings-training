import type { Armazem } from '../progresso/progresso.ts';
import { lerNivel } from '../niveis/niveis.ts';
import type { Origem } from '../treino/escolha.ts';
import { DURACAO_DE_ORIGEM, DURACOES, type Duracao } from '../treino/hoje.ts';

/**
 * Gostos deste aparelho: aspeto, som e o que treinaste por último.
 * Ficam à parte do progresso, para nunca o porem em risco.
 */

export const TEMAS = ['auto', 'claro', 'escuro'] as const;
export const TABULEIROS = ['castanho', 'verde', 'azul', 'cinzento'] as const;
/** Os dois conjuntos de sons, em public/sons/. O primeiro é o de origem. */
export const CONJUNTOS = ['seca', 'cheia'] as const;
export type Tema = (typeof TEMAS)[number];
export type ConjuntoDeSons = (typeof CONJUNTOS)[number];
export type CoresDoTabuleiro = (typeof TABULEIROS)[number];

interface Dados {
  tema: Tema;
  tabuleiro: CoresDoTabuleiro;
  som: boolean;
  /** De 10 a 100. Para não ouvir nada, desligam-se os sons. */
  volume: number;
  conjunto: ConjuntoDeSons;
  /** A barra de vantagem ao lado do tabuleiro. */
  barra: boolean;
  ultimo: Origem | null;
  /** O último dia em que acabaste o treino de hoje, ou vazio. */
  hojeFeito: string;
  /** Quantos minutos dura o treino de hoje. */
  minutos: Duracao;
  /** Quando exportaste, em milissegundos desde 1970. Antes disso, quando começaste a usar a app. */
  exportado: number;
  /** "Agora não": só volta a lembrar depois deste dia. */
  lembrarDepois: number;
  /** "Agora não" à sugestão de subir de nível: só volta depois deste dia. */
  subirDepois: number;
  /** Quando viste ou fechaste o resumo da semana no início. Antes disso, quando começaste a usar esta versão. */
  semanaVista: number;
}

const VOLUME_DE_ORIGEM = 70;
export const VOLUME_MINIMO = 10;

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

  get volume(): number {
    return this.#dados.volume;
  }
  set volume(volume: number) {
    this.#mudar({ volume: acertarVolume(volume) });
  }

  get conjunto(): ConjuntoDeSons {
    return this.#dados.conjunto;
  }
  set conjunto(conjunto: ConjuntoDeSons) {
    this.#mudar({ conjunto });
  }

  get minutos(): Duracao {
    return this.#dados.minutos;
  }
  set minutos(minutos: Duracao) {
    this.#mudar({ minutos });
  }

  /** Zero se ainda não se sabe. */
  get exportado(): number {
    return this.#dados.exportado;
  }
  set exportado(exportado: number) {
    this.#mudar({ exportado, lembrarDepois: 0 });
  }

  get lembrarDepois(): number {
    return this.#dados.lembrarDepois;
  }
  set lembrarDepois(lembrarDepois: number) {
    this.#mudar({ lembrarDepois });
  }

  get subirDepois(): number {
    return this.#dados.subirDepois;
  }
  set subirDepois(subirDepois: number) {
    this.#mudar({ subirDepois });
  }

  /** Zero se ainda não se sabe. */
  get semanaVista(): number {
    return this.#dados.semanaVista;
  }
  set semanaVista(semanaVista: number) {
    this.#mudar({ semanaVista });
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
    volume: acertarVolume(bruto['volume']),
    barra: bruto['barra'] !== false,
    ultimo: lerOrigem(bruto['ultimo']),
    hojeFeito: typeof bruto['hojeFeito'] === 'string' ? bruto['hojeFeito'] : '',
    conjunto: umDe(CONJUNTOS, bruto['conjunto']),
    minutos: DURACOES.find((d) => d === bruto['minutos']) ?? DURACAO_DE_ORIGEM,
    exportado: acertarData(bruto['exportado']),
    lembrarDepois: acertarData(bruto['lembrarDepois']),
    subirDepois: acertarData(bruto['subirDepois']),
    semanaVista: acertarData(bruto['semanaVista']),
  };
}

const acertarVolume = (valor: unknown): number =>
  typeof valor === 'number' && Number.isFinite(valor)
    ? Math.round(Math.min(100, Math.max(VOLUME_MINIMO, valor)))
    : VOLUME_DE_ORIGEM;

const acertarData = (valor: unknown): number => (Number.isSafeInteger(valor) && (valor as number) > 0 ? (valor as number) : 0);

const umDe = <T extends string>(opcoes: readonly T[], valor: unknown): T =>
  opcoes.find((o) => o === valor) ?? opcoes[0]!;

function lerOrigem(bruto: unknown): Origem | null {
  if (typeof bruto !== 'object' || bruto === null) return null;
  const { abertura, variante, linha, nivel: lido } = bruto as Record<string, unknown>;
  if (typeof abertura !== 'string') return {};
  const nivel = lerNivel(lido);
  return {
    abertura,
    ...(typeof variante === 'string' && { variante, ...(typeof linha === 'string' && { linha }) }),
    ...(nivel && { nivel }),
  };
}

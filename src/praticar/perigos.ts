import type { Aleatorio } from '../bot/bot-repertorio.ts';
import { carregarPuzzles, type Puzzle } from '../puzzles/base.ts';
import { PERTO } from '../puzzles/escolha.ts';
import { Jogo, type Cor, type Peca } from '../regras/jogo.ts';
import { VALOR, vigiar, type PecaVigiada } from '../regras/perigo.ts';

/** "O que está em perigo?": encontrar as peças que se podem perder, antes que o tempo acabe. */

export const SEGUNDOS_DO_PERIGO = 60;
/** Quanto custa tocar numa peça que está bem. Sem isto, bastava tocar em todas. */
export const SEGUNDOS_POR_ENGANO = 3;
/** Com mais do que estas, já é só contar. */
const MAX_EM_PERIGO = 3;
/** Com menos peças do que isto, via-se logo a resposta. */
const MIN_PECAS = 4;
/** Quantas posições sem repetir. */
const SEM_REPETIR = 200;

export interface PosicaoComPerigo {
  fen: string;
  /** O lado que fica em baixo. */
  cor: Cor;
  pecas: PecaVigiada[];
}

/** Posições tiradas dos puzzles perto do teu nível, depois da primeira jogada do adversário. */
export class PosicoesComPerigo {
  #vistas: string[] = [];

  async proxima(nivel: number, aleatorio: Aleatorio = Math.random): Promise<PosicaoComPerigo> {
    const puzzles = await carregarPuzzles(nivel - PERTO, nivel + PERTO);
    for (;;) {
      const puzzle = puzzles[Math.floor(aleatorio() * puzzles.length)]!;
      if (this.#vistas.includes(puzzle.id)) continue;
      this.#vistas = [...this.#vistas, puzzle.id].slice(-Math.min(SEM_REPETIR, puzzles.length / 4));
      const posicao = posicaoDoPuzzle(puzzle);
      if (posicao) return posicao;
    }
  }
}

/** Null se a posição não servir para este jogo. */
export function posicaoDoPuzzle({ fen, lances, cor }: Puzzle): PosicaoComPerigo | null {
  const jogo = new Jogo(fen);
  jogo.jogarUci(lances[0]!);
  const pecas = vigiar(jogo.fen) ?? [];
  const quantas = pecas.filter((p) => p.emPerigo).length;
  if (pecas.length < MIN_PECAS || quantas < 1 || quantas > MAX_EM_PERIGO) return null;
  // Há exceções que só confundiam: comer e levar mate, ou uma peça "bem defendida" que a solução do puzzle come.
  const comida = pecas.find((p) => p.casa === lances[1]!.slice(2, 4));
  if (pecas.some((p) => p.armadilha) || (comida && !comida.emPerigo)) return null;
  return { fen: jogo.fen, cor, pecas };
}

export interface Toque {
  peca: PecaVigiada;
  resultado: 'achada' | 'engano';
}

/** Uma ronda: várias posições seguidas, a contar as peças que encontras. */
export class RondaDoPerigo {
  pontos = 0;
  enganos = 0;
  posicao: PosicaoComPerigo | null = null;
  #tocadas = new Set<string>();

  abrir(posicao: PosicaoComPerigo): void {
    this.posicao = posicao;
    this.#tocadas.clear();
  }

  /** As que estão em perigo e ainda não encontraste. */
  get faltam(): PecaVigiada[] {
    return (this.posicao?.pecas ?? []).filter((p) => p.emPerigo && !this.#tocadas.has(p.casa));
  }

  get achadas(): PecaVigiada[] {
    return (this.posicao?.pecas ?? []).filter((p) => p.emPerigo && this.#tocadas.has(p.casa));
  }

  /** Null se não há ali nada para julgar: uma casa vazia, um peão, um rei ou uma peça já tocada. */
  tocar(casa: string): Toque | null {
    const peca = this.posicao?.pecas.find((p) => p.casa === casa);
    if (!peca || this.#tocadas.has(casa)) return null;
    this.#tocadas.add(casa);
    if (peca.emPerigo) this.pontos++;
    else this.enganos++;
    return { peca, resultado: peca.emPerigo ? 'achada' : 'engano' };
  }
}

const NOMES: Record<Peca, [artigo: 'o' | 'a', nome: string]> = {
  p: ['o', 'peão'],
  n: ['o', 'cavalo'],
  b: ['o', 'bispo'],
  r: ['a', 'torre'],
  q: ['a', 'dama'],
  k: ['o', 'rei'],
};

const chamar = ([artigo, nome]: [string, string], casa: string) => `${artigo} ${nome} de ${casa}`;
const comMaiuscula = (texto: string) => texto[0]!.toUpperCase() + texto.slice(1);

/** Porque é que a peça está, ou não está, em perigo. Uma frase. */
export function explicarPerigo({ peca, casa, emPerigo, atacantes: [atacante], defesas }: PecaVigiada): string {
  const [artigo] = NOMES[peca];
  const esta = comMaiuscula(chamar(NOMES[peca], casa));
  if (!atacante) return `${esta} está bem: ninguém ${artigo} pode comer.`;
  if (!emPerigo) return `${esta} está defendid${artigo}: quem ${artigo} comer não ganha nada com isso.`;
  const quem = chamar(NOMES[atacante.peca], atacante.de);
  if (defesas.length === 0) return `${esta} não tem defesa: ${quem} pode comê-l${artigo}.`;
  if (VALOR[atacante.peca] < VALOR[peca]) return `${esta} vale mais do que ${quem}, que ${artigo} pode comer.`;
  return `${esta} tem defesa, mas não chega: depois das trocas, quem ${artigo} ataca sai a ganhar.`;
}

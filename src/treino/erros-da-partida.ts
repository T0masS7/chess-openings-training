import type { Progresso } from '../progresso/progresso.ts';
import type { Jogo } from '../regras/jogo.ts';
import type { JogadaAvaliada } from '../vantagem/efeito.ts';

/** A mesma jogada na mesma posição é o mesmo erro, mesmo que voltes atrás e a repitas. */
const qualE = (chaves: readonly string[], { n, lance }: Pick<JogadaAvaliada, 'n' | 'lance'>): string => `${chaves[n - 1]} ${lance.uci}`;

/** Guarda os teus erros de uma partida contra o bot, cada um uma só vez. */
export class ErrosDaPartida {
  #progresso: Pick<Progresso, 'guardarErro'>;
  /** As posições com as contas acabadas. Antes disso, o efeito ainda pode mudar. */
  #confirmadas = new Set<string>();
  #vistas = new Set<string>();
  #quantos = 0;

  constructor(progresso: Pick<Progresso, 'guardarErro'>) {
    this.#progresso = progresso;
  }

  get quantos(): number {
    return this.#quantos;
  }

  confirmar(chave: string): void {
    this.#confirmadas.add(chave);
  }

  /** Estas já foram ao resumo da partida, que escolheu o que guardar. */
  jaVistas(jogo: Jogo): void {
    const { chaves } = jogo;
    jogo.historico.forEach((lance, i) => this.#vistas.add(qualE(chaves, { n: i + 1, lance })));
  }

  /** Só os erros a sério: uma imprecisão ainda é difícil de ver nesta altura. */
  guardar(jogo: Jogo, minhas: readonly JogadaAvaliada[]): void {
    const aSerio = minhas.filter(({ efeito }) => efeito === 'erro' || efeito === 'erro-grave');
    if (aSerio.length === 0) return;
    const { chaves } = jogo;
    const novos = aSerio.filter((m) => !this.#vistas.has(qualE(chaves, m)));
    if (novos.length === 0) return;
    const { fim } = jogo;
    // Um afogado ou uma repetição não precisam de contas.
    const certa = (n: number) => this.#confirmadas.has(chaves[n]!) || (fim !== null && n === chaves.length - 1);
    for (const minha of novos) {
      const { n, lance } = minha;
      if (!certa(n - 1) || !certa(n)) continue;
      this.#vistas.add(qualE(chaves, minha));
      this.#quantos++;
      this.#progresso.guardarErro({ fen: jogo.vista(n - 1).fen, jogada: lance.uci });
    }
  }
}

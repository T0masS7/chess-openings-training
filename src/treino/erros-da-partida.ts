import type { Progresso } from '../progresso/progresso.ts';
import type { Jogo } from '../regras/jogo.ts';
import type { JogadaAvaliada } from '../vantagem/efeito.ts';

/** Guarda os teus erros de uma partida contra o bot, cada um uma só vez. */
export class ErrosDaPartida {
  #progresso: Pick<Progresso, 'guardarErro'>;
  /** As posições com as contas acabadas. Antes disso, o efeito ainda pode mudar. */
  #confirmadas = new Set<string>();
  #guardados = new Set<number>();

  constructor(progresso: Pick<Progresso, 'guardarErro'>) {
    this.#progresso = progresso;
  }

  get quantos(): number {
    return this.#guardados.size;
  }

  confirmar(chave: string): void {
    this.#confirmadas.add(chave);
  }

  /** Só os erros a sério: uma imprecisão ainda é difícil de ver nesta altura. */
  guardar(jogo: Jogo, minhas: readonly JogadaAvaliada[]): void {
    const novos = minhas.filter(
      ({ n, efeito }) => (efeito === 'erro' || efeito === 'erro-grave') && !this.#guardados.has(n),
    );
    if (novos.length === 0) return;
    const { chaves, fim } = jogo;
    // Um afogado ou uma repetição não precisam de contas.
    const certa = (n: number) => this.#confirmadas.has(chaves[n]!) || (fim !== null && n === chaves.length - 1);
    for (const { n, lance } of novos) {
      if (!certa(n - 1) || !certa(n)) continue;
      this.#guardados.add(n);
      this.#progresso.guardarErro({ fen: jogo.vista(n - 1).fen, jogada: lance.uci });
    }
  }
}

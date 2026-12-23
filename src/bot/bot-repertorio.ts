import type { JogadaDaLinha, Linha } from '../repertorio/tipos.ts';

export type Aleatorio = () => number;

/** Escolhe as linhas a treinar e as respostas do bot dentro do repertório. */
export class BotRepertorio {
  #linhas: readonly Linha[];
  #aleatorio: Aleatorio;
  #porJogar: Linha[] = [];
  #ultima?: Linha;

  constructor(linhas: readonly Linha[], aleatorio: Aleatorio = Math.random) {
    if (linhas.length === 0) throw new Error('O bot precisa de pelo menos uma linha.');
    this.#linhas = linhas;
    this.#aleatorio = aleatorio;
  }

  /** Baralha as linhas e só repete depois de saírem todas. */
  proximaLinha(): Linha {
    if (this.#porJogar.length === 0) this.#porJogar = [...this.#linhas];
    let candidatas = this.#porJogar.filter((l) => l !== this.#ultima);
    if (candidatas.length === 0) candidatas = this.#porJogar;
    const escolhida = this.#sortear(candidatas);
    this.#porJogar = this.#porJogar.filter((l) => l !== escolhida);
    this.#ultima = escolhida;
    return escolhida;
  }

  /** Segue a linha escolhida; se já não passar por esta posição, usa outra resposta conhecida. */
  responder(chave: string, alvo: Linha, opcoes: readonly JogadaDaLinha[]): JogadaDaLinha | null {
    const daLinha = alvo.jogadas.find((j) => j.chave === chave);
    if (daLinha) return daLinha;
    return opcoes.length > 0 ? this.#sortear(opcoes) : null;
  }

  #sortear<T>(lista: readonly T[]): T {
    return lista[Math.floor(this.#aleatorio() * lista.length)]!;
  }
}

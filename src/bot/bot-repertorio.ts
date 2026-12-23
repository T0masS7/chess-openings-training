import type { JogadaDaLinha, Linha } from '../repertorio/tipos.ts';

export type Aleatorio = () => number;

/** Escolhe as linhas a treinar e as respostas do bot dentro do repertório. */
export class BotRepertorio {
  #linhas: () => readonly Linha[];
  #aleatorio: Aleatorio;
  #frequencia: (linha: Linha) => number;
  #porJogar: Linha[] = [];
  #ultima?: Linha;

  /** `linhas` é perguntado no início de cada ronda. `frequencia` diz quantas vezes cada linha entra numa ronda (pelo menos uma). */
  constructor(
    linhas: () => readonly Linha[],
    aleatorio: Aleatorio = Math.random,
    frequencia: (linha: Linha) => number = () => 1,
  ) {
    if (linhas().length === 0) throw new Error('O bot precisa de pelo menos uma linha.');
    this.#linhas = linhas;
    this.#aleatorio = aleatorio;
    this.#frequencia = frequencia;
  }

  /** Em cada ronda saem todas as linhas; as mais frequentes saem mais do que uma vez. */
  proximaLinha(): Linha {
    const semRepetir = () => this.#porJogar.filter((l) => l !== this.#ultima);
    // Se só sobrar a que acabou de sair, começa outra ronda em vez de a repetir.
    if (semRepetir().length === 0) {
      this.#porJogar = this.#linhas().flatMap((l) =>
        Array<Linha>(Math.max(1, this.#frequencia(l))).fill(l),
      );
    }
    const candidatas = semRepetir();
    const escolhida = this.#sortear(candidatas.length > 0 ? candidatas : this.#porJogar);
    this.#porJogar.splice(this.#porJogar.indexOf(escolhida), 1);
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

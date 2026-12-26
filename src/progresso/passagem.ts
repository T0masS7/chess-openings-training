import { contaComoErro, type Juizo } from '../treino/juiz.ts';
import type { Passagem } from './progresso.ts';

/** Vai contando erros e pistas enquanto treinas uma linha. */
export class PassagemEmCurso {
  comAjuda = false;
  /** Fizeste uma jogada boa que não era a da linha: não é erro, mas também não te lembraste dela. */
  #foraDaLinha = false;
  #erros = 0;
  #porJulgar: Promise<void>[] = [];
  /** Quantas o motor ainda está a ver. */
  #aEspera = 0;
  #terminada = false;

  /** O motor pode demorar: a jogada só conta como erro quando ele o confirmar. */
  juntar(juizo: Promise<Juizo>): void {
    this.#aEspera++;
    this.#porJulgar.push(
      juizo
        .then(
          (feito) => {
            if (contaComoErro(feito)) this.#erros++;
            else this.sairDaLinha();
          },
          // Sem motor não há como saber: não conta como erro, mas também não era a jogada da linha.
          () => this.sairDaLinha(),
        )
        .then(() => void this.#aEspera--),
    );
  }

  /** Jogaste outra coisa que não é um erro, por exemplo a jogada de outra abertura tua. */
  sairDaLinha(): void {
    this.#foraDaLinha = true;
  }

  /**
   * Espera pelo motor e devolve o resultado. Só à primeira vez; depois devolve null. Se for preciso esperar, `aMeio`
   * recebe logo o que já se sabe, para o guardar: a app pode fechar antes de o motor acabar.
   */
  async terminar(completa: boolean, aMeio?: (passagem: Passagem) => void): Promise<Passagem | null> {
    if (this.#terminada) return null;
    this.#terminada = true;
    const agora = () => ({ erros: this.#erros, comAjuda: this.comAjuda, foraDaLinha: this.#foraDaLinha, completa });
    if (this.#aEspera > 0) {
      aMeio?.({ ...agora(), foraDaLinha: true });
      await Promise.all(this.#porJulgar);
    }
    return agora();
  }
}

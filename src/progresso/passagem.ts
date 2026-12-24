import { contaComoErro, type Juizo } from '../treino/juiz.ts';
import type { Passagem } from './progresso.ts';

/** Vai contando erros e pistas enquanto treinas uma linha. */
export class PassagemEmCurso {
  comAjuda = false;
  /** Fizeste uma jogada boa que não era a da linha: não é erro, mas também não te lembraste dela. */
  #foraDaLinha = false;
  #erros = 0;
  #porJulgar: Promise<void>[] = [];
  #terminada = false;

  /** O motor pode demorar: a jogada só conta como erro quando ele o confirmar. */
  juntar(juizo: Promise<Juizo>): void {
    this.#porJulgar.push(
      juizo.then(
        (feito) => {
          if (contaComoErro(feito)) this.#erros++;
          else this.#foraDaLinha = true;
        },
        () => {}, // Sem motor não há como saber: não conta contra ti.
      ),
    );
  }

  /** Espera pelo motor e devolve o resultado. Só à primeira vez; depois devolve null. */
  async terminar(completa: boolean): Promise<Passagem | null> {
    if (this.#terminada) return null;
    this.#terminada = true;
    await Promise.all(this.#porJulgar);
    return { erros: this.#erros, comAjuda: this.comAjuda, foraDaLinha: this.#foraDaLinha, completa };
  }
}

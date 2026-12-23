import type { Motor } from '../motor/motor.ts';
import type { Jogo } from '../regras/jogo.ts';
import type { Avaliacoes, Avaliada } from './avaliacoes.ts';
import { doLado } from './vantagem.ts';

/** Menos do que o bot espera antes de jogar, para a barra se mexer também com a tua jogada. */
const TEMPO_MS = 400;
const PROFUNDIDADE = 16;
/** Antes disto, a avaliação ainda salta muito e não vale a pena mostrá-la. */
const PRIMEIRA_A_MOSTRAR = 8;

/**
 * Avalia em direto as posições de uma partida livre. Usa um motor só para si, à parte do motor
 * do bot: assim o bot nunca fica à espera da barra.
 */
export class Avaliador {
  #motor: () => Motor;
  #avaliacoes: Avaliacoes;
  #pedidas = new Map<string, Promise<Avaliada>>();

  constructor(motor: () => Motor, avaliacoes: Avaliacoes) {
    this.#motor = motor;
    this.#avaliacoes = avaliacoes;
  }

  /** Avalia a posição em que o jogo está. `aoVer` é chamado uma vez, assim que houver contas para mostrar. */
  avaliar(jogo: Jogo, aoVer?: () => void): Promise<Avaliada> {
    const { chave } = jogo;
    const pedida = this.#pedidas.get(chave);
    if (pedida) return pedida;
    const nova = this.#perguntar(jogo, aoVer);
    this.#pedidas.set(chave, nova);
    // Se falhar, pode voltar a pedir-se.
    nova.catch(() => this.#pedidas.delete(chave));
    return nova;
  }

  async #perguntar({ chave, vez, percurso }: Jogo, aoVer?: () => void): Promise<Avaliada> {
    const guardar = (pontos: number, melhor: string) => {
      const avaliada = { pontos: doLado(pontos, vez), melhor };
      this.#avaliacoes.guardar(chave, avaliada);
      return avaliada;
    };
    let mostrada = false;
    const [melhor] = await this.#motor().analisar({
      ...percurso,
      profundidade: PROFUNDIDADE,
      tempoMs: TEMPO_MS,
      aoVer: ({ pontos, uci }, profundidade) => {
        // Só uma vez: com o número sempre a mudar, não se conseguia ler.
        if (mostrada || profundidade < PRIMEIRA_A_MOSTRAR) return;
        mostrada = true;
        guardar(pontos, uci);
        aoVer?.();
      },
    });
    if (!melhor) throw new Error('O motor não deu uma avaliação.');
    return guardar(melhor.pontos, melhor.uci);
  }
}

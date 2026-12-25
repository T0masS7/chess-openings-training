import type { Avaliacao } from '../motor/uci.ts';
import { cortar } from '../explicar/sequencia.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { Jogo, type Cor, type Lance } from '../regras/jogo.ts';
import { materialAMais, materialDepois } from '../regras/material.ts';
import { eErro, efeitoDe, levaMate, type Efeito } from '../vantagem/efeito.ts';

/** "10 jogadas seguras": depois de uma linha, jogar sem perder material. */
export const JOGADAS_SEGURAS = 10;
/** Em peões. Um peão pode ser de propósito; uma peça, uma torre por um bispo ou dois peões já não. */
const PERDER = 2;
/** Muito à frente, a probabilidade de ganhar quase não mexe. Por isso conta também o que se perdeu, em centésimos de peão. */
const CUSTOU = 150;

export type EstadoDaRonda = 'vez-do-utilizador' | 'vez-do-bot' | 'conseguiste' | 'falhaste';

export interface Falha {
  lance: Lance;
  /** A posição antes da jogada. */
  fen: string;
  efeito: Efeito;
  porque: 'material' | 'mate';
  /** O que ele joga a seguir, e o que era melhor. Em UCI. */
  castigo: string[];
  melhor: string[];
}

/** O que o motor acha de uma posição, do lado de quem joga nela. */
export type Contas = Pick<Avaliacao, 'pontos' | 'variante'>;

/** As linhas de onde se pode começar: as que já treinaste ou, se não houver, todas. As que acabam em mate não servem. */
export function comecosSeguros(linhas: readonly Linha[], progresso: Pick<Progresso, 'sabeAte'>): Linha[] {
  const abertas = linhas.filter((l) => !l.jogadas.at(-1)!.san.endsWith('#'));
  const treinadas = abertas.filter((l) => progresso.sabeAte(l.id) > 0);
  return treinadas.length > 0 ? treinadas : abertas;
}

/** Uma ronda, a partir de uma posição qualquer. Não sabe do motor nem do ecrã. */
export class RondaSegura {
  readonly jogo: Jogo;
  readonly cor: Cor;
  /** Voltaste atrás ou pediste uma pista: não conta para o recorde. */
  comAjuda = false;
  seguras = 0;
  falha: Falha | null = null;
  /** O material que era teu antes da jogada dele, já com as trocas feitas. */
  #tinhas: number;
  /** O material com que começaste a ronda. */
  #comeco: number | null = null;

  constructor(fen: string, cor: Cor) {
    this.jogo = new Jogo(fen);
    this.cor = cor;
    this.#tinhas = materialAMais(fen, cor);
  }

  get estado(): EstadoDaRonda {
    const { fim } = this.jogo;
    if (this.falha || (fim?.vencedor && fim.vencedor !== this.cor)) return 'falhaste';
    if (this.seguras >= JOGADAS_SEGURAS || fim) return 'conseguiste';
    return this.jogo.vez === this.cor ? 'vez-do-utilizador' : 'vez-do-bot';
  }

  /**
   * A tua última jogada foi segura? `antes` é a posição em que pensaste e `depois` a que deixaste.
   * - Deixar passar uma peça de graça não é perder material: só conta o que já era teu.
   * - A jogada também tem de ser má: dar uma peça para ganhar a dama não é perder material.
   */
  julgar(antes: Contas, depois: Contas | null): boolean {
    const { jogo, cor } = this;
    const lance = jogo.historico.at(-1)!;
    const { fen } = jogo.vista(jogo.historico.length - 1);
    const melhor = cortar(fen, antes.variante);
    const castigo = depois ? cortar(jogo.fen, depois.variante) : [];
    // Ainda agora, com a melhor jogada, ficavas com isto; e com a tua, com isto.
    const [comAMelhor, comATua] = [materialDepois(fen, melhor, cor), materialDepois(jogo.fen, castigo, cor)];
    // O que ele te deu agora ainda não é teu, e o que já não podias salvar também não.
    const teu = Math.min(comAMelhor, Math.max(this.#tinhas, materialAMais(fen, cor)));
    this.#comeco ??= teu;
    const efeito = depois ? efeitoDe(antes.pontos, -depois.pontos) : 'otima';
    const custou = depois ? antes.pontos + depois.pontos : 0;
    const perdeste = teu - comATua;
    const material = perdeste >= PERDER || (perdeste >= 1 && comATua <= this.#comeco - PERDER);
    const mate = depois !== null && levaMate(-depois.pontos) && !levaMate(antes.pontos);
    if ((eErro(efeito) || custou >= CUSTOU) && (material || mate)) {
      this.falha = { lance, fen, efeito, porque: mate ? 'mate' : 'material', castigo, melhor };
      return false;
    }
    this.#tinhas = Math.min(comATua, Math.max(teu, materialAMais(jogo.fen, cor)));
    this.seguras++;
    return true;
  }

  /** Desfaz a jogada que falhou, para tentares outra. */
  voltarAtras(): void {
    if (!this.falha) return;
    this.falha = null;
    this.comAjuda = true;
    this.jogo.desfazer();
  }
}

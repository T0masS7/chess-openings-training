import { motivoDe } from '../explicar/motivo.ts';
import { completar, jogaveis, jogoDaSequencia } from '../explicar/sequencia.ts';
import type { Motor } from '../motor/motor.ts';
import { Jogo, type Vista } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Classe } from '../vantagem/classe.ts';
import { el } from './dom.ts';
import { icone } from './icones.ts';
import { destino, type Passo } from './lista-jogadas.ts';
import type { Sinais } from './tabuleiro.ts';

/** Uma jogada má, e o que é preciso para a explicar. As jogadas vêm em UCI. */
export interface Caso {
  /** A posição antes da jogada. */
  fen: string;
  jogada: string;
  classe?: Classe | undefined;
  /** O que o motor responde à jogada, já com a continuação se a houver. */
  castigo?: readonly string[] | undefined;
  /** O que era melhor. Sem isto, não se diz: nas linhas, revelava a jogada seguinte. */
  melhor?: readonly string[] | undefined;
  /** Mais uma frase, no fim. */
  nota?: string | undefined;
}

export interface Sequencias {
  castigo: string[];
  melhor: string[];
}

export interface PedidoDoPorque {
  motor(): Motor;
  /** Mostra outra posição no tabuleiro, sem mexer no jogo. */
  demonstrar(demonstracao: { vista: Vista; sinais: Sinais }): void;
  /** As contas ficaram feitas: serve para as guardar. */
  aoCalcular?(caso: Caso, sequencias: Sequencias): void;
}

export interface PainelPorque {
  elemento: HTMLElement;
  /** Explica uma jogada. Se as sequências estiverem curtas, pede ao motor o que falta. */
  abrir(caso: Caso, sinal?: AbortSignal): Promise<void>;
  fechar(): void;
  /** O tabuleiro vai mostrar outra coisa: para a sequência, mas a explicação fica à vista. */
  largar(): void;
  /** As setas do teclado. Devolve falso se não houver nenhuma sequência a ser mostrada. */
  andar(passo: Passo): boolean;
}

type Qual = keyof Sequencias;
const NOMES: Readonly<Record<Qual, string>> = { castigo: 'O que podia acontecer', melhor: 'O que era melhor' };

/** "Porquê?": o que estava mal numa jogada, com as duas sequências para ver no tabuleiro. */
export function painelPorque({ motor, demonstrar, aoCalcular }: PedidoDoPorque): PainelPorque {
  const frases = el('div', { className: 'frases' });
  const botoes = el('div', { className: 'escolhas' });
  const onde = el('p', { className: 'nota' });
  onde.setAttribute('role', 'status');
  const setas = (['anterior', 'seguinte'] as const).map((passo) => {
    const nome = passo === 'anterior' ? 'Jogada anterior' : 'Jogada seguinte';
    const seta = el('button', { type: 'button', title: nome, onclick: () => void andar(passo) }, icone(passo));
    seta.setAttribute('aria-label', nome);
    return seta;
  });
  const voltar = el('button', { type: 'button', onclick: parar }, 'Voltar');
  const comandos = el('div', { className: 'escolhas comandos', hidden: true }, ...setas, voltar);
  const titulo = el('p', { hidden: true });
  const elemento = el('div', { className: 'pista porque', hidden: true }, frases, botoes, titulo, onde, comandos);

  let caso: Caso | null = null;
  let sequencias: Sequencias = { castigo: [], melhor: [] };
  /** A sequência que está no tabuleiro, numa cópia do jogo: o jogo a sério não mexe. */
  let aMostrar: { qual: Qual; copia: Jogo; n: number } | null = null;

  /** Onde começa cada sequência: a dele, depois da tua jogada; a melhor, antes dela. */
  const fenDe = ({ fen, jogada }: Caso, qual: Qual): string => (qual === 'castigo' ? jogoDaSequencia(fen, [jogada]).fen : fen);

  /** As duas setas, na posição onde ainda dava para escolher. */
  function mostrarSetas({ fen, jogada, classe }: Caso): void {
    const depois = jogoDaSequencia(fen, [jogada]);
    demonstrar({
      vista: depois.vista(),
      sinais: {
        castigo: sequencias.castigo[0],
        melhor: sequencias.melhor[0],
        icone: classe && { casa: jogada.slice(2, 4), classe },
      },
    });
  }

  function escrever(aberto: Caso): void {
    const { fen, jogada, nota } = aberto;
    const minha = new Jogo(fen).possiveis.find((l) => l.uci === jogada)!;
    const { castigo, melhor } = sequencias;
    const doCastigo = castigo.length > 0 && motivoDe(fenDe(aberto, 'castigo'), castigo, { trocada: minha.captura });
    const daMelhor = melhor.length > 0 && motivoDe(fen, melhor, { tua: true });
    const nome = (qual: Qual) => notacaoPortuguesa(jogoDaSequencia(fenDe(aberto, qual), sequencias[qual]).historico[0]!.san);
    frases.replaceChildren(el('p', {}, el('strong', {}, `Porque é que ${notacaoPortuguesa(minha.san)} não era boa?`)));
    if (castigo.length > 0) {
      frases.append(el('p', { className: 'castigo' }, doCastigo ? doCastigo.frase : `Ele podia responder ${nome('castigo')}.`));
    }
    if (melhor.length > 0) {
      frases.append(el('p', { className: 'melhor' }, `Melhor era ${nome('melhor')}.${daMelhor ? ` ${daMelhor.frase}` : ''}`));
    }
    if (nota) frases.append(el('p', { className: 'nota' }, nota));
    botoes.replaceChildren(
      ...(['castigo', 'melhor'] as const)
        .filter((qual) => sequencias[qual].length > 1)
        .map((qual) => el('button', { type: 'button', onclick: () => tocar(qual) }, NOMES[qual])),
    );
  }

  /** Começa a mostrar uma sequência, já com a primeira jogada feita. */
  function tocar(qual: Qual): void {
    aMostrar = { qual, copia: jogoDaSequencia(fenDe(caso!, qual), sequencias[qual]), n: 1 };
    mostrarPasso();
  }

  function mostrarPasso(): void {
    const { qual, copia, n } = aMostrar!;
    const { historico } = copia;
    const vista = copia.vista(n);
    // A seta mostra a jogada seguinte de quem começou a sequência, com a cor dela.
    demonstrar({ vista, sinais: n % 2 === 0 ? { [qual]: historico[n]?.uci } : {} });
    // Durante a sequência, o texto sai: num telemóvel, as setas ficavam escondidas por baixo.
    titulo.replaceChildren(el('strong', {}, NOMES[qual]));
    frases.hidden = botoes.hidden = true;
    titulo.hidden = false;
    const jogada = vista.ultimo ? notacaoPortuguesa(vista.ultimo.san) : '';
    onde.textContent = n === 0 ? 'Antes da primeira jogada.' : `Jogada ${n} de ${historico.length}: ${jogada}`;
    comandos.hidden = false;
    setas[0]!.disabled = n === 0;
    setas[1]!.disabled = n === historico.length;
  }

  function andar(passo: Passo): boolean {
    if (!aMostrar) return false;
    aMostrar.n = destino(passo, aMostrar.n, aMostrar.copia.historico.length);
    mostrarPasso();
    return true;
  }

  function largar(): void {
    aMostrar = null;
    comandos.hidden = true;
    onde.textContent = '';
    frases.hidden = botoes.hidden = false;
    titulo.hidden = true;
  }

  /** Volta à posição do erro, com as setas. */
  function parar(): void {
    largar();
    if (caso) mostrarSetas(caso);
  }

  return {
    elemento,
    andar,
    largar,

    async abrir(novo, sinal) {
      caso = novo;
      sequencias = {
        castigo: jogaveis(fenDe(novo, 'castigo'), novo.castigo ?? []),
        melhor: jogaveis(novo.fen, novo.melhor ?? []),
      };
      escrever(novo);
      elemento.hidden = false;
      parar();
      onde.textContent = 'A ver o que vinha a seguir…';
      try {
        const depois = jogoDaSequencia(novo.fen, [novo.jogada]);
        const castigo = depois.fim ? [] : await completar(motor(), depois.fen, sequencias.castigo, sinal);
        const melhor = novo.melhor ? await completar(motor(), novo.fen, sequencias.melhor, sinal) : [];
        if (sinal?.aborted || caso !== novo) return;
        sequencias = { castigo, melhor };
        aoCalcular?.(novo, sequencias);
        escrever(novo);
        parar();
      } catch {
        if (sinal?.aborted || caso !== novo) return;
        onde.textContent = 'Não consegui ver o que vinha a seguir.';
      }
    },

    fechar() {
      caso = null;
      largar();
      elemento.hidden = true;
    },
  };
}

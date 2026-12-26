import { Chessground } from '@lichess-org/chessground';
import { cancel as largarDesenho, start as comecarDesenho, type DrawBrushes, type DrawShape } from '@lichess-org/chessground/draw';
import type { Key, MouchEvent } from '@lichess-org/chessground/types';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css'; // As cores das casas estão no estilo.css.
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import type { Cor, Jogo, Peca, Vista } from '../regras/jogo.ts';
import { corDoEvento, type CorDoDesenho, type Desenhavel } from './barra-desenho.ts';
import type { Classe } from '../vantagem/classe.ts';
import { el } from './dom.ts';
import { poucoMovimento } from './movimento.ts';
import { pontaDaSeta, sinalNaCasa } from './sinais.ts';

const PROMOCOES: [Peca, string, string][] = [
  ['q', 'Dama', 'queen'],
  ['r', 'Torre', 'rook'],
  ['b', 'Bispo', 'bishop'],
  ['n', 'Cavalo', 'knight'],
];

/** As setas da app não se confundem com os teus desenhos: são mais largas e têm um sinal na ponta. */
const PINCEIS = {
  pista: { key: 'pista', color: '#7b3fe4', opacity: 1, lineWidth: 15 },
  melhor: { key: 'melhor', color: '#0f9d58', opacity: 0.95, lineWidth: 17 },
  castigo: { key: 'castigo', color: '#d0312d', opacity: 0.95, lineWidth: 17 },
};

/** O que a app desenha por cima do tabuleiro. As jogadas vêm em UCI. */
export interface Sinais {
  /** A jogada da pista. */
  pista?: string | null | undefined;
  /** A verde, a melhor jogada. */
  melhor?: string | null | undefined;
  /** A vermelho, a resposta que castiga a tua. */
  castigo?: string | null | undefined;
  /** O que valeu a jogada que acabou nesta casa. */
  icone?: { casa: string; classe: Classe } | null | undefined;
}

/** Mais do que a animação do sinal, no estilo.css. */
const SINAL_NOVO_MS = 300;

const corDoTabuleiro = (cor: Cor) => (cor === 'brancas' ? 'white' : 'black');

/** Como pintar uma casa: achada (bem), errada, ou a que faltava. */
export type Marca = 'achada' | 'errada' | 'falta';

export interface TabuleiroParaTocar {
  /** Sem letras nem números à volta. */
  semCoordenadas?: boolean;
  aoTocar(casa: string): void;
}

export interface AvisosDoTabuleiro {
  aoMover(de: string, para: string): void;
  /** Recebe quantas setas e casas marcadas há agora. */
  aoDesenhar(quantos: number): void;
}

/** Liga o chessground às nossas regras. Só mostra e avisa quando o utilizador move ou desenha. */
export class Tabuleiro implements Desenhavel {
  #cg: ReturnType<typeof Chessground>;
  #cor: Cor;
  #elemento: HTMLElement;
  #aoDesenhar: ((quantos: number) => void) | undefined;
  #cancelarPromocao: (() => void) | null = null;
  #modoDesenhar = false;
  #fen = '';
  /** O último sinal, e a posição e a casa onde está: só salta quando aparece, e não se mudar de tipo. */
  #comSinal: { onde: string; classe?: Classe } = { onde: '' };
  #sinalNovo: ReturnType<typeof setTimeout> | undefined;
  /** Os sinais por pôr, enquanto o tabuleiro está escondido. */
  #guardados: Sinais | null = null;
  #ultimos: Sinais = {};
  corDoDesenho: CorDoDesenho = 'green';

  /** Sem `avisos`, o tabuleiro é só para ver: não mexe, não desenha e deixa deslizar a página. */
  constructor(elemento: HTMLElement, cor: Cor, avisos?: AvisosDoTabuleiro, tocar?: TabuleiroParaTocar) {
    this.#cor = cor;
    this.#elemento = elemento;
    this.#aoDesenhar = avisos?.aoDesenhar;
    this.#cg = Chessground(elemento, {
      orientation: corDoTabuleiro(cor),
      coordinates: !tocar?.semCoordenadas,
      viewOnly: !avisos,
      animation: { enabled: !poucoMovimento(), duration: 200 },
      highlight: { lastMove: true, check: true },
      movable: { free: false, showDests: true, events: { after: avisos?.aoMover } },
      premovable: { enabled: false },
      drawable: {
        enabled: true,
        visible: true,
        brushes: PINCEIS as unknown as DrawBrushes, // Junta-se às cores que já lá estão.
        onChange: (desenhos) => avisos?.aoDesenhar(desenhos.length),
      },
    });
    // O chessground só volta a medir quando a página desliza. Se a mensagem crescer e empurrar o tabuleiro,
    // o toque acertava na casa errada.
    elemento.addEventListener('pointerdown', () => this.#cg.state.dom.bounds.clear(), { capture: true });
    if (tocar) elemento.addEventListener('pointerdown', (e) => this.#tocou(e, tocar));
    if (!avisos) return;
    // Antes do chessground, para um dedo poder desenhar em vez de mexer as peças.
    for (const tipo of ['touchstart', 'mousedown'] as const) {
      elemento.addEventListener(tipo, (e) => this.#talvezDesenhar(e), { capture: true, passive: false });
    }
    elemento.addEventListener('touchcancel', () => largarDesenho(this.#cg.state));
  }

  get modoDesenhar(): boolean {
    return this.#modoDesenhar;
  }

  /** Ligado: tocar e arrastar desenha, e as peças não mexem. */
  set modoDesenhar(ligado: boolean) {
    this.#modoDesenhar = ligado;
    this.#cg.cancelMove();
    this.#elemento.classList.toggle('a-desenhar', ligado);
  }

  limparDesenhos(): void {
    this.#cg.setShapes([]);
    this.#aoDesenhar?.(0);
  }

  #talvezDesenhar(e: MouchEvent): void {
    const botaoDireito = e.button === 2;
    if (!this.#modoDesenhar && !botaoDireito) return;
    if ((e.target as Element).closest('.promocao')) return;
    e.stopPropagation();
    const { state } = this.#cg;
    if (state.drawable.current) return largarDesenho(state); // Segundo dedo ou segundo botão.
    comecarDesenho(state, e);
    const novo = this.#cg.state.drawable.current;
    // Com o botão direito e o modo desligado, a cor de base é o verde, como no Lichess.
    if (novo) novo.brush = corDoEvento(e, this.#modoDesenhar ? this.corDoDesenho : 'green');
  }

  #tocou(e: PointerEvent, { aoTocar }: TabuleiroParaTocar): void {
    const casa = e.isPrimary && e.button === 0 && this.#cg.getKeyAtDomPos([e.clientX, e.clientY]);
    if (casa) aoTocar(casa);
  }

  /** Pinta estas casas, e só estas. */
  marcar(casas: ReadonlyMap<string, Marca>): void {
    this.#cg.set({ highlight: { custom: new Map(casas) as Map<Key, string> } });
  }

  /** Muda o lado do utilizador (por exemplo, com tudo misturado). */
  virar(cor: Cor): void {
    this.#cor = cor;
    this.#cg.set({ orientation: corDoTabuleiro(cor) });
  }

  /** Sem `destinos`, as peças não mexem. */
  mostrar({ fen, vez, emXeque, ultimo }: Vista, destinos?: Jogo['destinos']): void {
    this.#cancelarPromocao?.();
    // Os desenhos são desta posição: saem quando ela muda.
    const { shapes } = this.#cg.state.drawable;
    const desenhos = fen === this.#fen ? shapes : [];
    this.#fen = fen;
    this.#cg.set({
      fen,
      animation: { enabled: !poucoMovimento() },
      drawable: { shapes: desenhos },
      turnColor: corDoTabuleiro(vez),
      check: emXeque,
      lastMove: ultimo ? [ultimo.de, ultimo.para] : undefined,
      movable: destinos
        ? { color: corDoTabuleiro(this.#cor), dests: destinos as Map<Key, Key[]> }
        : { color: undefined, dests: new Map() },
    });
    this.#aoDesenhar?.(desenhos.length);
  }

  /** Mostra as quatro peças por cima do tabuleiro. Devolve null se o utilizador desistir. */
  escolherPromocao(): Promise<Peca | null> {
    return new Promise((resolve) => {
      const responder = (peca: Peca | null) => {
        this.#cancelarPromocao = null;
        fundo.remove();
        resolve(peca);
      };
      const cor = corDoTabuleiro(this.#cor);
      const fundo = el(
        'div',
        { className: 'promocao', onclick: (e) => e.target === fundo && responder(null) },
        ...PROMOCOES.map(([peca, nome, classe]) => {
          const botao = el('button', { type: 'button', title: nome, onclick: () => responder(peca) });
          botao.setAttribute('aria-label', nome);
          // O chessground desenha as peças a partir destas classes.
          const imagem = document.createElement('piece');
          imagem.className = `${classe} ${cor}`;
          botao.append(imagem);
          return botao;
        }),
      );
      this.#cancelarPromocao = () => responder(null);
      this.#elemento.append(fundo);
      fundo.querySelector('button')!.focus();
    });
  }

  /**
   * Põe estes sinais, e tira os que lá estavam. Vivem à parte dos desenhos do utilizador: "Limpar" não lhes
   * mexe, e eles não apagam os teus.
   */
  sinais(sinais: Sinais): void {
    if (this.#guardados) return void (this.#guardados = sinais);
    const { pista, melhor, castigo, icone } = (this.#ultimos = sinais);
    const seta = (uci: string, brush: keyof typeof PINCEIS): DrawShape => ({
      orig: uci.slice(0, 2) as Key,
      dest: uci.slice(2, 4) as Key,
      brush,
    });
    const comPonta = (uci: string, qual: 'melhor' | 'castigo'): DrawShape => ({
      ...seta(uci, qual),
      customSvg: { html: pontaDaSeta(qual, PINCEIS[qual].color), center: 'label' },
    });
    this.#cg.setAutoShapes([
      ...(melhor ? [comPonta(melhor, 'melhor')] : []),
      ...(castigo ? [comPonta(castigo, 'castigo')] : []),
      ...(pista ? [{ ...seta(pista, 'pista'), label: { text: '?' } }] : []),
      ...(icone ? [{ orig: icone.casa as Key, customSvg: { html: this.#desenharSinal(icone) } }] : []),
    ]);
  }

  /** Com outro ecrã por cima, o tabuleiro não tem tamanho, e os sinais não se podem desenhar. Voltam com ele. */
  esconder(escondido: boolean): void {
    if (escondido === (this.#guardados !== null)) return;
    const sinais = this.#guardados ?? this.#ultimos;
    if (escondido) this.sinais({});
    this.#guardados = escondido ? sinais : null;
    if (escondido) return;
    this.#cg.redrawAll();
    this.sinais(sinais);
  }

  #desenharSinal({ casa, classe }: NonNullable<Sinais['icone']>): string {
    const onde = `${this.#fen} ${casa}`;
    // É o tabuleiro que diz que o sinal é novo, e não o desenho: ao mudar de tamanho, os desenhos são refeitos.
    if (onde !== this.#comSinal.onde || classe !== this.#comSinal.classe) {
      clearTimeout(this.#sinalNovo);
      this.#elemento.classList.toggle('com-sinal-novo', onde !== this.#comSinal.onde);
      this.#sinalNovo = setTimeout(() => this.#elemento.classList.remove('com-sinal-novo'), SINAL_NOVO_MS);
      this.#comSinal = { onde, classe };
    }
    const [ponta, cima] = this.#cor === 'brancas' ? ['h', '8'] : ['a', '1'];
    return sinalNaCasa(classe, casa[0] === ponta, casa[1] === cima);
  }

  mostrarPista(uci: string | null): void {
    this.sinais({ pista: uci });
  }

  destruir(): void {
    this.#cg.destroy();
  }
}

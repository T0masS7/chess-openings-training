import { motivoDe } from '../explicar/motivo.ts';
import { completar, jogaveis, jogoDaSequencia } from '../explicar/sequencia.ts';
import type { Motor } from '../motor/motor.ts';
import { Jogo, type FimDeJogo, type Peca, type Vista } from '../regras/jogo.ts';
import { jogadaComNumero, notacaoPortuguesa } from '../regras/notacao.ts';
import { A_MELHORAR, type Classe } from '../vantagem/classe.ts';
import { escreverComLado } from '../vantagem/vantagem.ts';
import { el, revelar } from './dom.ts';
import { icone } from './icones.ts';
import { destino, type Passo } from './lista-jogadas.ts';
import type { Sinais } from './tabuleiro.ts';

/** Uma jogada, e o que é preciso para a explicar. As jogadas vêm em UCI. */
export interface Caso {
  /** A posição antes da jogada. */
  fen: string;
  jogada: string;
  classe?: Classe | undefined;
  /** O que o motor responde à jogada, já com a continuação se a houver. */
  castigo?: readonly string[] | undefined;
  /** O que era melhor. Sem isto, não se diz: nas linhas, revelava a jogada seguinte. */
  melhor?: readonly string[] | undefined;
  /**
   * A peça que ele comeu na jogada anterior, ou null se não comeu nada: retomá-la não é ganhar uma peça. Sem isto,
   * não se sabe, e não se diz que a melhor jogada ganha material.
   */
  trocada?: Peca | null | undefined;
  /** A jogada foi dele: o castigo é teu. */
  dele?: boolean | undefined;
  /** Dá para fechar a explicação? Serve quando ficas a andar pela partida. O texto é o do botão. */
  fecha?: string | undefined;
  /** Mais uma frase, no fim. */
  nota?: string | undefined;
  /** O que valia a posição antes e depois, do lado de quem jogou. */
  valores?: { antes: number; depois: number } | undefined;
  /** Tira de uma sequência o que ainda não se pode mostrar. Sem isto, mostra-se tudo. */
  semRespostas?(fen: string, sequencia: readonly string[]): string[];
}


export interface Sequencias {
  castigo: string[];
  melhor: string[];
}

export interface PedidoDoPorque {
  motor: { obter(): Motor; reiniciar(): void };
  /** Mostra outra posição no tabuleiro, sem mexer no jogo. */
  demonstrar(demonstracao: { vista: Vista; sinais: Sinais }): void;
  /** As contas ficaram feitas: serve para as guardar. */
  aoCalcular?(caso: Caso, sequencias: Sequencias): void;
  /** Carregaste em "Fechar". */
  aoFechar?(): void;
}

export interface PainelPorque {
  elemento: HTMLElement;
  /** Explica uma jogada. Se as sequências estiverem curtas, pede ao motor o que falta. */
  abrir(caso: Caso, sinal?: AbortSignal): Promise<void>;
  /** Pergunta antes de explicar, com até dois botões. Não mexe no tabuleiro. */
  perguntar(texto: string, ...botoes: { nome: string; aoTocar(): void }[]): void;
  /** Há uma pergunta à vista, por responder? */
  readonly aPerguntar: boolean;
  fechar(): void;
  /** O tabuleiro vai mostrar outra coisa: para a sequência, mas a explicação fica à vista. */
  largar(): void;
  /** As setas do teclado. Devolve falso se não houver nenhuma sequência a ser mostrada. */
  andar(passo: Passo): boolean;
}

type Qual = keyof Sequencias;
const NOMES: Readonly<Record<Qual, string>> = { castigo: 'O que podia acontecer', melhor: 'O que era melhor' };
/** Sem se saber a classe, é porque se está a explicar um erro. */
const foiMa = ({ classe }: Pick<Caso, 'classe'>): boolean => classe === undefined || A_MELHORAR.includes(classe);
/** A melhor do motor, ou uma da tua linha: não há outra para mostrar. */
const semMelhor = ({ classe }: Pick<Caso, 'classe'>): boolean => classe === 'melhor' || classe === 'teoria';
const nomeDa = (qual: Qual, caso: Pick<Caso, 'dele' | 'classe'>): string =>
  qual === 'melhor' ? NOMES.melhor : !foiMa(caso) ? 'O que vinha a seguir' : caso.dele ? 'Como se castiga' : NOMES.castigo;

/** A tua jogada acabou a partida empatada. A repetição não se vê a partir de uma só posição. */
const EMPATOU: Partial<Record<FimDeJogo['motivo'], string>> = {
  afogado: 'O rei dele não está em xeque, mas fica sem jogadas: a partida acaba empatada.',
  material: 'Já não há peças que cheguem para dar mate: a partida acaba empatada.',
};

/** O que se pergunta num erro teu por resolver, em vez de mostrar logo a resposta. */
export const tentaTuPrimeiro = (pedido: {
  jogada: { n: number; lance: { san: string } };
  tentar(): void;
  mostrar(): void;
}): Parameters<PainelPorque['perguntar']> => [
  `Tenta tu primeiro: havia melhor do que ${jogadaComNumero(pedido.jogada.n, pedido.jogada.lance.san)}.`,
  { nome: 'Tentar', aoTocar: pedido.tentar },
  { nome: 'Mostrar', aoTocar: pedido.mostrar },
];

/** "Porquê?": o que estava mal numa jogada, com as duas sequências para ver no tabuleiro. */
export function painelPorque({ motor, demonstrar: porNoTabuleiro, aoCalcular, aoFechar }: PedidoDoPorque): PainelPorque {
  let aPerguntar = false;
  const frases = el('div', { className: 'frases' });
  const botoes = el('div', { className: 'escolhas' });
  /** Por baixo dos botões: num telemóvel, por cima, tapava-os. */
  const aviso = el('p', { className: 'nota' });
  const onde = el('p', { className: 'nota' });
  onde.setAttribute('role', 'status');
  const setas = (['anterior', 'seguinte'] as const).map((passo) => {
    // A lista de jogadas tem botões parecidos: o nome diz quais são estes.
    const nome = `Sequência: jogada ${passo}`;
    const seta = el('button', { type: 'button', title: nome, onclick: () => void andar(passo) }, icone(passo));
    seta.setAttribute('aria-label', nome);
    return seta;
  });
  const voltar = el('button', { type: 'button', onclick: parar }, 'Voltar');
  const comandos = el('div', { className: 'escolhas comandos', hidden: true }, ...setas, voltar);
  const titulo = el('p', { hidden: true });
  const botaoFechar = el('button', { type: 'button', className: 'discreto', onclick: () => (fechar(), aoFechar?.()) }, 'Fechar');
  const elemento = el('div', { className: 'pista porque', hidden: true }, frases, botoes, aviso, titulo, onde, comandos, botaoFechar);

  let caso: Caso | null = null;
  let sequencias: Sequencias = { castigo: [], melhor: [] };
  /** A sequência que está no tabuleiro, numa cópia do jogo: o jogo a sério não mexe. */
  let aMostrar: { qual: Qual; copia: Jogo; n: number } | null = null;
  /** O que está no tabuleiro é deste painel, e não uma jogada que foste ver entretanto? */
  let noTabuleiro = false;

  const demonstrar: PedidoDoPorque['demonstrar'] = (nova) => {
    noTabuleiro = true;
    porNoTabuleiro(nova);
  };

  /** O que se pode mostrar de uma sequência. */
  const aVista = ({ semRespostas }: Caso, fen: string, sequencia: readonly string[]): string[] =>
    semRespostas ? semRespostas(fen, sequencia) : [...sequencia];

  /** Com mais tempo, o motor pode mudar de ideias. */
  const afinalEraBoa = ({ jogada }: Caso): boolean => sequencias.melhor[0] === jogada;

  /** Onde começa cada sequência: a dele, depois da tua jogada; a melhor, antes dela. */
  const fenDe = ({ fen, jogada }: Caso, qual: Qual): string => (qual === 'castigo' ? jogoDaSequencia(fen, [jogada]).fen : fen);

  /** As duas setas, na posição onde ainda dava para escolher. */
  function mostrarSetas(aberto: Caso): void {
    const { fen, jogada, classe } = aberto;
    const depois = jogoDaSequencia(fen, [jogada]);
    const icone = classe && { casa: jogada.slice(2, 4), classe };
    if (semMelhor(aberto)) return demonstrar({ vista: depois.vista(), sinais: { icone } });
    if (afinalEraBoa(aberto)) return demonstrar({ vista: depois.vista(), sinais: {} });
    // O vermelho é só para castigos: a uma jogada boa responde-se, não se castiga.
    const castigo = foiMa(aberto) ? sequencias.castigo[0] : undefined;
    demonstrar({ vista: depois.vista(), sinais: { castigo, melhor: sequencias.melhor[0], icone } });
  }

  function escrever(aberto: Caso): void {
    const { fen, jogada, trocada, valores, dele, classe, nota = '' } = aberto;
    const minha = new Jogo(fen).possiveis.find((l) => l.uci === jogada)!;
    const san = notacaoPortuguesa(minha.san);
    const { castigo, melhor } = sequencias;
    aviso.textContent = nota;
    const motivo = melhor.length > 0 ? motivoDe(fen, melhor, { tua: !dele, trocada: trocada ?? undefined }) : null;
    const daMelhor = motivo?.tipo === 'material' && trocada === undefined ? null : motivo;
    if (semMelhor(aberto)) {
      const daLinha = classe === 'teoria';
      frases.replaceChildren(
        el('p', {}, el('strong', {}, daLinha ? `${san} é a jogada da ${dele ? 'linha' : 'tua linha'}.` : `${san} era a melhor jogada.`)),
        ...(!daLinha && daMelhor && melhor[0] === jogada ? [el('p', { className: 'melhor' }, daMelhor.frase)] : []),
      );
      return botoes.replaceChildren(...botoesDas(aberto, ['castigo']));
    }
    if (afinalEraBoa(aberto)) {
      aviso.textContent = '';
      frases.replaceChildren(el('p', {}, `Vendo com mais calma, ${san} era uma boa jogada.`));
      return botoes.replaceChildren();
    }
    if (valores) {
      const [antes, depois] = [valores.antes, valores.depois].map((pontos) => escreverComLado(pontos, dele));
      aviso.textContent = antes === depois ? 'A diferença é quase nenhuma.' : `A ${dele ? 'vantagem dele' : 'tua vantagem'} passava de ${antes} para ${depois}.`;
    }
    const nome = (qual: Qual) => notacaoPortuguesa(jogoDaSequencia(fenDe(aberto, qual), sequencias[qual]).historico[0]!.san);
    const ma = foiMa(aberto);
    const titulo = ma
      ? `Porque é que ${san} não era boa?`
      : classe === 'neutra'
        ? `${san} perdeu muito, mas a partida já estava decidida.`
        : `${san} foi boa, mas havia melhor.`;
    frases.replaceChildren(el('p', {}, el('strong', {}, titulo)));
    if (ma && castigo.length > 0) {
      const doCastigo = motivoDe(fenDe(aberto, 'castigo'), castigo, { trocada: minha.captura, tua: dele === true });
      const resposta = `${dele ? 'Podias' : 'Ele podia'} responder ${nome('castigo')}.`;
      // As outras frases já dizem que jogada é.
      const frase = doCastigo?.tipo === 'material' ? `${resposta} ${doCastigo.frase}` : (doCastigo?.frase ?? resposta);
      frases.append(el('p', { className: 'castigo' }, frase));
    }
    const empate = EMPATOU[jogoDaSequencia(fen, [jogada]).fim?.motivo ?? 'mate'];
    if (empate) frases.append(el('p', { className: 'castigo' }, empate));
    if (melhor.length > 0) {
      frases.append(el('p', { className: 'melhor' }, `Melhor era ${nome('melhor')}.${daMelhor ? ` ${daMelhor.frase}` : ''}`));
    }
    botoes.replaceChildren(...botoesDas(aberto, ['castigo', 'melhor']));
  }

  const botoesDas = (aberto: Caso, quais: readonly Qual[]): HTMLElement[] =>
    quais
      .filter((qual) => sequencias[qual].length > 1)
      .map((qual) => el('button', { type: 'button', onclick: () => tocar(qual) }, nomeDa(qual, aberto)));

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
    const cor = qual === 'castigo' && !foiMa(caso!) ? 'pista' : qual;
    demonstrar({ vista, sinais: n % 2 === 0 ? { [cor]: historico[n]?.uci } : {} });
    // Durante a sequência, o texto sai: num telemóvel, as setas ficavam escondidas por baixo.
    titulo.replaceChildren(el('strong', {}, nomeDa(qual, caso!)));
    frases.hidden = botoes.hidden = aviso.hidden = true;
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
    frases.hidden = botoes.hidden = aviso.hidden = false;
    titulo.hidden = true;
  }

  function fechar(): void {
    aPerguntar = false;
    caso = null;
    noTabuleiro = false;
    largar();
    elemento.hidden = true;
  }

  /** Volta à posição do erro, com as setas. */
  function parar(): void {
    largar();
    if (caso) mostrarSetas(caso);
  }

  return {
    elemento,
    andar,
    largar() {
      noTabuleiro = false;
      largar();
    },
    fechar,

    get aPerguntar() {
      return aPerguntar;
    },

    perguntar(texto, ...escolhas) {
      fechar();
      aPerguntar = true;
      frases.replaceChildren(el('p', {}, el('strong', {}, texto)));
      botoes.replaceChildren(...escolhas.map(({ nome, aoTocar }) => el('button', { type: 'button', onclick: aoTocar }, nome)));
      aviso.textContent = '';
      botaoFechar.hidden = false;
      botaoFechar.textContent = 'Fechar';
      // Num telemóvel, aparecia por baixo dos botões e não se via.
      revelar(elemento);
    },

    async abrir(novo, sinal) {
      aPerguntar = false;
      caso = novo;
      botaoFechar.hidden = !novo.fecha;
      botaoFechar.textContent = novo.fecha ?? '';
      const [fenDoCastigo, fenDaMelhor] = [fenDe(novo, 'castigo'), novo.fen];
      sequencias = {
        castigo: aVista(novo, fenDoCastigo, jogaveis(fenDoCastigo, novo.castigo ?? [])),
        melhor: aVista(novo, fenDaMelhor, jogaveis(fenDaMelhor, novo.melhor ?? [])),
      };
      escrever(novo);
      elemento.hidden = false;
      parar();
      onde.textContent = 'A ver o que vinha a seguir…';
      try {
        const depois = jogoDaSequencia(novo.fen, [novo.jogada]);
        // As contas são sobre as sequências inteiras. Só depois se tira o que ainda não se pode mostrar.
        const castigo = depois.fim ? [] : await completar(motor.obter(), depois.fen, jogaveis(depois.fen, novo.castigo ?? []), sinal);
        const melhor = novo.melhor ? await completar(motor.obter(), novo.fen, jogaveis(novo.fen, novo.melhor), sinal) : [];
        if (sinal?.aborted || caso !== novo) return;
        aoCalcular?.(novo, { castigo, melhor });
        sequencias = { castigo: aVista(novo, depois.fen, castigo), melhor: aVista(novo, novo.fen, melhor) };
        escrever(novo);
        // Se entretanto foste ver outra jogada, ou já vais a meio da sequência, o tabuleiro fica como está.
        if (noTabuleiro && !aMostrar) parar();
        else if (!aMostrar) onde.textContent = '';
      } catch {
        if (sinal?.aborted || caso !== novo) return;
        motor.reiniciar();
        onde.textContent = 'Não consegui ver o que vinha a seguir.';
      }
    },
  };
}

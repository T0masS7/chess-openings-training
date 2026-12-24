import { JOGADAS_TUAS, NIVEIS, type Nivel } from '../niveis/niveis.ts';
import { noNivel, type AberturaNoNivel } from '../niveis/vista.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { plural } from './cartoes.ts';
import { el } from './dom.ts';
import { interruptor } from './interruptor.ts';
import type { Ecra } from './navegacao.ts';

/** O que muda em cada nível, em poucas palavras. */
const PARA_QUEM: Record<Nivel, string> = {
  400: 'Só o que mais te aparece.',
  700: 'Mais respostas do adversário.',
  1000: 'Quase todas as respostas comuns.',
  1500: 'Linhas longas e respostas raras.',
  2000: 'Tudo, com a teoria até ao fim.',
};

export interface PedidoDoNivel {
  /** Todas, sem estarem cortadas por nenhum nível. */
  aberturas: readonly Abertura[];
  /** As que entram no treino de hoje. */
  ligadas: ReadonlySet<string>;
  progresso: Progresso;
  /** O que vem marcado. */
  nivel: Nivel;
  aoEscolher(nivel: Nivel, manter: boolean): void;
  /** Da primeira vez não há para onde voltar. */
  aoVoltar?: (() => void) | undefined;
}

/** Escolher o nível de Elo das aberturas. */
export function ecraNivel({ aberturas, ligadas, progresso, nivel, aoEscolher, aoVoltar }: PedidoDoNivel): Ecra {
  let escolhido = nivel;
  let manter = progresso.manterTreinadas;
  const minhas = aberturas.filter((a) => ligadas.has(a.nome));
  const vistas = new Map<Nivel, AberturaNoNivel[]>(NIVEIS.map((n) => [n, noNivel(minhas, progresso, { nivel: n })]));
  const quantas = (n: Nivel) => vistas.get(n)!.reduce((soma, a) => soma + a.linhas.length, 0);

  const opcoes = NIVEIS.map((n) => {
    const jogadas = JOGADAS_TUAS[n];
    const tamanho = Number.isFinite(jogadas) ? `Linhas até ${jogadas} jogadas tuas` : 'Linhas inteiras';
    const botao = el(
      'button',
      { type: 'button', className: 'item opcao', onclick: () => escolher(n) },
      el('strong', { className: 'elo' }, String(n)),
      el('span', { className: 'texto' }, el('span', {}, PARA_QUEM[n]), el('small', {}, `${tamanho}. ${plural(quantas(n))}.`)),
    );
    botao.setAttribute('role', 'radio');
    return botao;
  });
  const grupo = el('div', { className: 'itens niveis' }, ...opcoes);
  grupo.setAttribute('role', 'radiogroup');
  grupo.setAttribute('aria-label', 'O teu nível');
  const pausa = el('div', {});
  const confirmar = el('button', { type: 'button', className: 'principal largura', onclick: () => aoEscolher(escolhido, manter) });

  function escolher(n: Nivel): void {
    escolhido = n;
    opcoes.forEach((b, i) => b.setAttribute('aria-checked', String(NIVEIS[i] === n)));
    const emPausa = vistas.get(n)!.reduce((soma, a) => soma + a.emPausa.length, 0);
    pausa.replaceChildren(...(emPausa > 0 ? [avisoDePausa(emPausa)] : []));
    confirmar.textContent = `Treinar nos ${n}`;
  }

  /** O que acontece às linhas que já treinaste e são de um nível acima. */
  const avisoDePausa = (n: number) =>
    el(
      'section',
      { className: 'cartao baixo' },
      el('p', {}, el('strong', {}, n === 1 ? '1 linha que já treinaste é de um nível acima.' : `${n} linhas que já treinaste são de um nível acima.`)),
      el('p', { className: 'lado' }, 'Ficam em pausa: não entram no treino de hoje. O progresso delas não se perde, e voltam quando subires.'),
      interruptor({
        nome: 'Mantê-las ativas',
        nota: 'Continuas a revê-las, mesmo neste nível.',
        ligado: manter,
        aoMudar: (sim) => (manter = sim),
      }),
    );

  escolher(nivel);
  return {
    elemento: el(
      'main',
      { className: 'inicio' },
      el('header', {}, aoVoltar && botaoVoltar(aoVoltar), el('h1', {}, 'O teu nível')),
      el(
        'p',
        { className: 'lado' },
        'Escolhe o mais parecido com o teu Elo no Chess.com. As linhas crescem contigo, e podes mudar quando quiseres.',
      ),
      grupo,
      pausa,
      confirmar,
      el('p', { className: 'nota' }, 'As contas são para as aberturas que tens ligadas.'),
    ),
  };
}

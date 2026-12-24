import { recordeDe, type PosicaoGanha } from '../praticar/ganhos.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import { icone } from './icones.ts';
import type { Ecra, Pagina } from './navegacao.ts';

export interface PedidoDosGanhos {
  posicoes: readonly PosicaoGanha[];
  progresso: Pick<Progresso, 'recorde'>;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

/** "Ganha o que estava ganho": a lista das posições em que estavas a ganhar por muito, e não ganhaste. */
export function ecraGanhos({ posicoes, progresso, aoAbrir, aoVoltar }: PedidoDosGanhos): Ecra {
  const opcao = ({ id, quando, resultado, n, material }: PosicaoGanha) => {
    const vezes = progresso.recorde(recordeDe(id));
    const dia = quando > 0 ? new Date(quando).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' }) : 'Sem data';
    const tinhas = material > 0 ? `Tinhas ${material === 1 ? '1 ponto' : `${material} pontos`} a mais em peças.` : 'Tinhas uma jogada muito forte.';
    const feito = vezes > 0 ? `Já a ganhaste ${vezes === 1 ? '1 vez' : `${vezes} vezes`}.` : 'Ainda não a ganhaste.';
    return el(
      'button',
      { type: 'button', className: 'item opcao', onclick: () => aoAbrir({ tipo: 'ganho', id }) },
      icone(vezes > 0 ? 'certo' : 'final'),
      el(
        'span',
        { className: 'texto' },
        el('strong', {}, `${dia}: ${resultado === 'perdi' ? 'perdeste' : 'empataste'}`),
        el('small', {}, `Jogada ${Math.floor(n / 2) + 1}. ${tinhas} ${feito}`),
      ),
    );
  };
  return {
    elemento: el(
      'main',
      { className: 'inicio' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'Ganha o que estava ganho')),
      el(
        'p',
        { className: 'lado' },
        posicoes.length > 0
          ? 'Nestas partidas tuas estavas a ganhar por muito, mas não ganhaste. Joga daí para a frente, contra alguém do teu nível.'
          : 'Aparecem aqui as partidas em que estavas a ganhar por muito e não ganhaste. Ainda não há nenhuma: analisa as tuas partidas.',
      ),
      el('div', { className: 'itens' }, ...posicoes.map(opcao)),
    ),
  };
}

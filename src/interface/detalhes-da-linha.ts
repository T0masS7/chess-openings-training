import { JOGADAS_SEGURAS } from '../praticar/seguras.ts';
import type { Confianca, Linha } from '../repertorio/tipos.ts';
import { jogadaDaQueda, quantosCaem } from '../treino/queda.ts';
import { jogadasDaLinha } from './cartoes.ts';
import { el, ligacaoSegura } from './dom.ts';

export const EM_TROCA = 'O que tens em troca';

const nivelDeConfianca = ({ texto, classe }: { texto: string; classe: string }) =>
  el('p', { className: `confianca ${classe}` }, texto);

export const linhaDaFonte = (fonte: string, url: string | undefined) =>
  el('p', { className: 'nota' }, 'Fonte: ', comLigacao(fonte, url));

const CONFIANCA: Record<Confianca, { texto: string; classe: string }> = {
  'fonte lida': { texto: 'Teoria confirmada na fonte.', classe: 'certo' },
  'por confirmar': {
    texto: 'Por confirmar: só foi visto um excerto da fonte, ou ela não cobre a linha toda.',
    classe: 'fora',
  },
  'só Stockfish': { texto: 'Só Stockfish: as jogadas são boas, mas não é teoria de livro.', classe: '' },
};

/** O nome completo, as jogadas e de onde vem a teoria. */
export function detalhesDaLinha(linha: Linha): HTMLElement {
  const { variante, nome, confianca, fonte, fonteUrl } = linha;
  return el(
    'div',
    { className: 'pista' },
    el('p', {}, el('strong', {}, `${variante}: ${nome}`)),
    el('p', { className: 'nota' }, jogadasDaLinha(linha)),
    confianca && nivelDeConfianca(CONFIANCA[confianca]),
    fonte && linhaDaFonte(fonte, fonteUrl),
  );
}

/** O que mostrar quando a linha acaba: o que ganhaste em troca, o plano a seguir e de onde vem a teoria. */
export const detalhesDoFim = (linha: Linha, aoSeguras?: () => void): HTMLElement[] =>
  [
    emTroca(linha),
    aQueda(linha),
    eAgora(linha),
    aoSeguras ? convite(aoSeguras) : null,
    linha.continua ? el('p', { className: 'nota' }, 'Esta linha continua. As jogadas seguintes aprendes mais tarde.') : null,
    detalhesDaLinha(linha),
  ].filter((caixa) => caixa !== null);

/** Pôr em prática o que se acabou de ler: jogar daqui sem perder material. */
const convite = (aoTocar: () => void): HTMLElement =>
  el(
    'div',
    { className: 'pista' },
    el('p', {}, el('strong', {}, 'Joga a partir daqui')),
    el('p', {}, `Faz ${JOGADAS_SEGURAS} jogadas sem perder material.`),
    el('div', { className: 'escolhas' }, el('button', { type: 'button', onclick: aoTocar }, `${JOGADAS_SEGURAS} jogadas seguras`)),
  );

/** Só nos gambitos: deste material de propósito, e isto é o que tens em troca. */
export function emTroca({ emTroca: texto }: Linha): HTMLElement | null {
  if (!texto) return null;
  return el('div', { className: 'pista troca' }, el('p', {}, el('strong', {}, EM_TROCA)), el('p', {}, texto));
}

/** Só nas armadilhas: quantos caem, e o que fazer se ele não cair. */
export function aQueda({ jogadas, queda, seNaoCair }: Linha): HTMLElement | null {
  if (!queda) return null;
  return el(
    'div',
    { className: 'pista' },
    el('p', {}, el('strong', {}, 'E se ele não cair?')),
    el('p', {}, `A armadilha é ${jogadaDaQueda({ jogadas, queda })}. ${quantosCaem(queda)}`),
    seNaoCair && el('p', {}, seNaoCair),
  );
}

/** O que fazer a seguir, para quando a linha acaba. Sem um bom plano, não há caixa. */
export function eAgora({ plano }: Linha): HTMLElement | null {
  if (!plano) return null;
  const { texto, fonte, fonteUrl } = plano;
  return el(
    'div',
    { className: 'pista agora' },
    el('p', {}, el('strong', {}, 'E agora?')),
    el('p', {}, texto),
    fonte
      ? linhaDaFonte(fonte, fonteUrl)
      : nivelDeConfianca({
          texto: 'Por confirmar: o Stockfish aprova estas jogadas, mas nenhum livro foi lido sobre este plano.',
          classe: 'fora',
        }),
  );
}

function comLigacao(texto: string, endereco: string | undefined): HTMLElement | string {
  const url = ligacaoSegura(endereco);
  return url ? el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, texto) : texto;
}

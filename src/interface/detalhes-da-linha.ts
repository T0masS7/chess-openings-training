import type { Confianca, Linha } from '../repertorio/tipos.ts';
import { jogadasDaLinha } from './cartoes.ts';
import { el, ligacaoSegura } from './dom.ts';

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
    confianca && el('p', { className: `confianca ${CONFIANCA[confianca].classe}` }, CONFIANCA[confianca].texto),
    fonte && el('p', { className: 'nota' }, 'Fonte: ', comLigacao(fonte, fonteUrl)),
  );
}

function comLigacao(texto: string, endereco: string | undefined): HTMLElement | string {
  const url = ligacaoSegura(endereco);
  return url ? el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, texto) : texto;
}

import type { Progresso } from '../progresso/progresso.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { avisoBom, plural } from './cartoes.ts';
import { el } from './dom.ts';
import { icone, type NomeDoIcone } from './icones.ts';
import type { Pagina } from './navegacao.ts';

const CODIGO_FONTE = 'https://github.com/T0masS7/chess-openings-training';

export interface PedidoDoInicio {
  /** As que entram no treino de hoje. */
  ativas: readonly Abertura[];
  aberturas: readonly Abertura[];
  progresso: Progresso;
  /** O que diz o botão do treino de hoje. */
  hoje: { titulo: string; nota: string };
  aviso?: string | undefined;
  /** Já passaram duas semanas sem exportar. */
  lembrete?: { exportar(): void; agoraNao(): void } | undefined;
  aoAbrir(pagina: Pagina): void;
}

/** Uma decisão só: fazer o treino de hoje. O resto está a um toque, em quatro botões. */
export function ecraInicial({
  ativas,
  aberturas,
  progresso,
  hoje,
  aviso,
  lembrete,
  aoAbrir,
}: PedidoDoInicio): HTMLElement {
  const definicoes = el(
    'button',
    { type: 'button', className: 'redondo', title: 'Definições', onclick: () => aoAbrir({ tipo: 'definicoes' }) },
    icone('definicoes'),
  );
  definicoes.setAttribute('aria-label', 'Definições');

  const pequeno = (desenho: NomeDoIcone, titulo: string, nota: string, tipo: Pagina['tipo']) =>
    el(
      'button',
      { type: 'button', className: 'mosaico', onclick: () => aoAbrir({ tipo }) },
      icone(desenho),
      el('strong', {}, titulo),
      el('small', {}, nota),
    );

  const sabidas = aberturas.flatMap((a) => a.linhas).filter((l) => progresso.estado(l.id) === 'sabida').length;
  const errosPorRever = progresso.errosPorRever().length;
  const offline = el('p', {});
  // Só fica pronto depois de tudo estar guardado no aparelho.
  void navigator.serviceWorker?.ready.then(() => (offline.textContent = 'Pronta a funcionar sem internet.'));

  return el(
    'main',
    { className: 'inicio' },
    el('header', {}, el('h1', {}, 'Treino de Aberturas'), definicoes),
    aviso && avisoBom(aviso),
    progresso.aviso && el('p', { className: 'aviso' }, progresso.aviso),
    el(
      'button',
      { type: 'button', className: 'continuar principal', onclick: () => aoAbrir({ tipo: 'hoje' }) },
      icone('hoje'),
      el('span', {}, el('strong', {}, hoje.titulo), el('small', {}, hoje.nota)),
    ),
    el(
      'div',
      { className: 'mosaicos' },
      pequeno('aberturas', 'Aberturas', ativas.length === 1 ? '1 ligada' : `${ativas.length} ligadas`, 'aberturas'),
      pequeno('puzzle', 'Puzzles', `Nível ${progresso.puzzles.nivel}`, 'puzzles'),
      pequeno(
        'praticar',
        'Praticar',
        errosPorRever > 0 ? `${errosPorRever} ${errosPorRever === 1 ? 'erro' : 'erros'} para rever` : 'Os teus erros e treino livre',
        'praticar',
      ),
      pequeno('progresso', 'Progresso', sabidas > 0 ? `Sabes ${plural(sabidas)}` : 'Como estás', 'progresso'),
    ),
    lembrete && lembreteDeExportar(lembrete),
    el(
      'footer',
      {},
      el('a', { href: CODIGO_FONTE, target: '_blank', rel: 'noopener noreferrer' }, 'Código-fonte'),
      ' (licença GPL-3.0). Nomes e ECO: ',
      el(
        'a',
        { href: 'https://github.com/lichess-org/chess-openings', target: '_blank', rel: 'noopener noreferrer' },
        'Lichess',
      ),
      '.',
      offline,
    ),
  );
}

function lembreteDeExportar({ exportar, agoraNao }: NonNullable<PedidoDoInicio['lembrete']>): HTMLElement {
  const botao = (texto: string, onclick: () => void) => el('button', { type: 'button', onclick }, texto);
  return el(
    'section',
    { className: 'cartao baixo' },
    el('p', {}, el('strong', {}, 'Guarda uma cópia do teu progresso')),
    el('p', { className: 'lado' }, 'Já passaram duas semanas. Se perderes o telemóvel ou limpares o navegador, tens por onde voltar.'),
    el('div', { className: 'botoes' }, botao('Agora não', agoraNao), botao('Exportar', exportar)),
  );
}

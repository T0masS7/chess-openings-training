import type { Nivel } from '../niveis/niveis.ts';
import type { EstadoDaLinha, Progresso } from '../progresso/progresso.ts';
import { estadoDaLinha } from '../progresso/resumo.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { avisoBom } from './cartoes.ts';
import { el } from './dom.ts';
import { icone, type NomeDoIcone } from './icones.ts';
import type { Pagina } from './navegacao.ts';

const CODIGO_FONTE = 'https://github.com/T0masS7/chess-openings-training';

export interface PedidoDoInicio {
  /** As que entram no treino de hoje. */
  ativas: readonly Abertura[];
  aberturas: readonly Abertura[];
  progresso: Progresso;
  /** O teu nível nas aberturas. */
  nivel: Nivel;
  /** O que diz o botão do treino de hoje. */
  hoje: { titulo: string; nota: string };
  aviso?: string | undefined;
  /** Já passaram duas semanas sem exportar. */
  lembrete?: { exportar(): void; agoraNao(): void } | undefined;
  /** Já sabes quase tudo do teu nível. */
  subir?: { para: Nivel; agoraNao(): void } | undefined;
  /** Uma vez por semana: o resumo dela está em "Progresso". */
  semana?: { ver(): void; fechar(): void } | undefined;
  aoAbrir(pagina: Pagina): void;
}

/** Uma decisão só: fazer o treino de hoje. O resto está a um toque, em quatro botões. */
export function ecraInicial({
  ativas,
  aberturas,
  progresso,
  nivel,
  hoje,
  aviso,
  lembrete,
  subir,
  semana,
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

  const comEstado = (estado: EstadoDaLinha) =>
    aberturas.flatMap((a) => a.linhas).filter((l) => estadoDaLinha(l, progresso) === estado).length;
  const [sabidas, aAprender] = [comEstado('sabida'), comEstado('a-treinar')];
  const comoEstas = [
    sabidas > 0 && `${sabidas} ${sabidas === 1 ? 'sabida' : 'sabidas'}`,
    aAprender > 0 && `${aAprender} a aprender`,
  ].filter(Boolean);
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
      pequeno('aberturas', 'Aberturas', `Nível ${nivel}, ${ativas.length === 1 ? '1 ligada' : `${ativas.length} ligadas`}`, 'aberturas'),
      pequeno('puzzle', 'Puzzles', `Nível ${progresso.puzzles.nivel}`, 'puzzles'),
      pequeno(
        'praticar',
        'Praticar',
        errosPorRever > 0 ? `${errosPorRever} ${errosPorRever === 1 ? 'erro' : 'erros'} para rever` : 'Os teus erros e treino livre',
        'praticar',
      ),
      pequeno('progresso', 'Progresso', comoEstas.join(', ') || 'Como estás', 'progresso'),
    ),
    // Um convite de cada vez: guardar o progresso é o mais importante.
    lembrete
      ? lembreteDeExportar(lembrete)
      : subir
        ? convite(
            `Já sabes quase tudo dos ${nivel}`,
            `Queres passar para os ${subir.para}? As linhas ficam mais compridas e aparecem novas. Podes voltar atrás.`,
            ['Agora não', subir.agoraNao],
            ['Ver os níveis', () => aoAbrir({ tipo: 'nivel', origem: { nivel: subir.para } })],
          )
        : semana &&
          convite(
            'A tua semana em três frases',
            'O que melhorou, onde falhas mais e o que treinar.',
            ['Fechar', semana.fechar],
            ['Ver', semana.ver],
          ),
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

const lembreteDeExportar = ({ exportar, agoraNao }: NonNullable<PedidoDoInicio['lembrete']>): HTMLElement =>
  convite(
    'Guarda uma cópia do teu progresso',
    'Já passaram duas semanas. Se perderes o telemóvel ou limpares o navegador, tens por onde voltar.',
    ['Agora não', agoraNao],
    ['Exportar', exportar],
  );

const convite = (titulo: string, texto: string, ...botoes: [nome: string, onclick: () => void][]): HTMLElement =>
  el(
    'section',
    { className: 'cartao baixo' },
    el('p', {}, el('strong', {}, titulo)),
    el('p', { className: 'lado' }, texto),
    el('div', { className: 'botoes' }, ...botoes.map(([nome, onclick]) => el('button', { type: 'button', onclick }, nome))),
  );

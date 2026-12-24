import { agenda } from '../progresso/agenda.ts';
import { nivelDeAntes, ultimosDias } from '../progresso/diario.ts';
import type { AberturaNoNivel } from '../niveis/vista.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { estadoDaLinha } from '../progresso/resumo.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { COMO_SE_SABE, plural } from './cartoes.ts';
import { pontoFraco } from '../puzzles/ponto-fraco.ts';
import { EXPLICACOES } from '../puzzles/temas.ts';
import { el } from './dom.ts';
import { barrasDosDias, lerDia, quadroDosDias } from './graficos-progresso.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { painelDeCopias, type PedidoDeCopias } from './painel-copias.ts';
import { frasesDaSemana } from './painel-semana.ts';
import type { Semana } from '../progresso/semana.ts';

const DIAS_DA_AGENDA = 14;
const DIAS_DO_QUADRO = 35;
const DIAS_DO_NIVEL = 28;

export interface PedidoDoProgresso extends PedidoDeCopias {
  aberturas: readonly AberturaNoNivel[];
  /** As que entram no treino de hoje: só essas têm agenda. */
  ativas: readonly AberturaNoNivel[];
  /** As contas da semana demoram um pouco: a página não espera por elas. */
  semana: Promise<Semana>;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

/** Como estás: linhas por abertura, o que aí vem, o que fizeste e os puzzles. */
export function ecraProgresso({ aberturas, ativas, semana, aoAbrir, aoVoltar, ...copias }: PedidoDoProgresso): Ecra {
  const { progresso } = copias;
  const cartao = (titulo: string, ...dentro: (Node | string | false)[]) =>
    el('section', { className: 'cartao' }, el('h2', {}, titulo), ...dentro);

  const contas = el('div', { className: 'semana' }, el('p', { className: 'lado' }, 'A fazer as contas…'));
  const aTuaSemana = cartao('A tua semana', contas);
  semana.then(
    (frases) => contas.replaceChildren(...frasesDaSemana(frases, aoAbrir)),
    () => aTuaSemana.remove(), // É um extra: sem ele, o resto da página continua a servir.
  );

  return {
    elemento: el(
      'main',
      { className: 'inicio progresso-geral' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'Progresso')),
      aTuaSemana,
      cartao('As tuas linhas', ...asLinhas(aberturas, ativas, progresso)),
      cartao('Próximos 14 dias', ...oQueVem(ativas, progresso)),
      cartao('Últimas 5 semanas', ...quadroDosDias(ultimosDias(progresso.diario, DIAS_DO_QUADRO))),
      cartao('Puzzles', ...osPuzzles(progresso)),
      painelDeCopias(copias),
    ),
  };
}

function asLinhas(aberturas: readonly AberturaNoNivel[], ativas: readonly AberturaNoNivel[], progresso: Progresso): HTMLElement[] {
  const contas = aberturas.map((abertura) => {
    const estados = abertura.linhas.map((l) => estadoDaLinha(l, progresso));
    const quantas = (estado: string) => estados.filter((e) => e === estado).length;
    return { abertura, total: estados.length, sabidas: quantas('sabida'), aAprender: quantas('a-treinar') };
  });
  // As desligadas só aparecem se já lá treinaste alguma coisa.
  const aMostrar = contas.filter((c) => ativas.includes(c.abertura) || c.sabidas + c.aAprender > 0);
  const soma = (qual: 'sabidas' | 'aAprender') => contas.reduce((n, c) => n + c[qual], 0);

  const linha = ({ abertura: { nome }, total, sabidas, aAprender }: (typeof contas)[number]) => {
    const parte = (classe: string, quantas: number) => {
      const p = el('span', { className: classe });
      p.style.flexGrow = String(quantas);
      return quantas > 0 && p;
    };
    const barra = el(
      'span',
      { className: 'partes' },
      parte('sabida', sabidas),
      parte('aprender', aAprender),
      parte('nova', total - sabidas - aAprender),
    );
    barra.setAttribute('aria-hidden', 'true');
    return el(
      'li',
      {},
      el('strong', {}, nome),
      el('small', {}, `${sabidas} de ${total}`),
      barra,
      el('small', { className: 'so-leitor' }, `Sabidas ${sabidas}, a aprender ${aAprender}, de ${total}.`),
    );
  };
  const emPausa = aberturas.reduce((n, a) => n + a.emPausa.length, 0);
  return [
    el('p', { className: 'lado' }, `Sabes ${soma('sabidas')} e estás a aprender ${soma('aAprender')}.`),
    el(
      'p',
      { className: 'chave' },
      el('span', { className: 'sabida' }, 'Sabidas'),
      el('span', { className: 'aprender' }, 'A aprender'),
      el('span', { className: 'nova' }, 'Novas'),
    ),
    el('ul', { className: 'por-abertura' }, ...aMostrar.map(linha)),
    el('p', { className: 'nota' }, COMO_SE_SABE),
    ...(emPausa > 0 ? [el('p', { className: 'nota' }, `Tens mais ${plural(emPausa)} em pausa, de um nível acima do teu.`)] : []),
  ];
}

function oQueVem(ativas: readonly AberturaNoNivel[], progresso: Progresso): HTMLElement[] {
  const quantas = agenda(ativas.flatMap((a) => a.linhas), progresso, DIAS_DA_AGENDA);
  if (quantas.every((n) => n === 0)) {
    return [el('p', { className: 'lado' }, 'Ainda não há linhas marcadas. Aprende a primeira no treino de hoje.')];
  }
  return [el('p', { className: 'lado' }, 'Quantas linhas voltam em cada dia.'), ...barrasDosDias(quantas)];
}

function osPuzzles({ puzzles, diario }: Progresso): HTMLElement[] {
  const { nivel, feitos, certos } = puzzles;
  if (feitos === 0) return [el('p', { className: 'lado' }, 'Ainda não fizeste nenhum.')];
  const antes = nivelDeAntes(diario, DIAS_DO_NIVEL);
  const diferenca = nivel - (antes?.nivel ?? nivel);
  const desde = antes && lerDia(antes.dia).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });
  return [
    el(
      'p',
      { className: 'numero' },
      el('small', {}, 'O teu nível'),
      el('strong', {}, String(nivel)),
      desde && el('small', {}, `${diferenca < 0 ? '−' : '+'}${Math.abs(diferenca)} desde ${desde}`),
    ),
    el('p', { className: 'lado' }, `Fizeste ${feitos} e acertaste ${certos} à primeira.`),
    ...oPontoFraco(puzzles.temas),
  ];
}

function oPontoFraco(temas: ReadonlyMap<string, string>): HTMLElement[] {
  const fraco = pontoFraco(temas);
  if (!fraco) return [];
  const { nome, texto } = EXPLICACOES[fraco.tema];
  return [
    el(
      'p',
      {},
      el('strong', {}, `O teu ponto fraco: ${nome.toLowerCase()}. `),
      `Acertaste ${fraco.certos} dos últimos ${fraco.feitos}. Por isso, aparecem mais vezes.`,
    ),
    el('p', { className: 'nota' }, texto),
  ];
}

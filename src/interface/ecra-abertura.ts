import { NIVEIS, type Nivel } from '../niveis/niveis.ts';
import { nivelDeEntrada, type AberturaNoNivel } from '../niveis/vista.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { resumir } from '../progresso/resumo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { escolherRevisao } from '../treino/escolha.ts';
import { agruparVariantes } from '../treino/grupos.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { avisoBom, plural, resumoDaVariante } from './cartoes.ts';
import { el } from './dom.ts';
import { interruptor } from './interruptor.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { barraDeProgresso, contaDasLinhas } from './passos.ts';
import { perguntar } from './pergunta.ts';

export interface PedidoDaAbertura {
  /** No nível que estás a ver, que pode não ser o teu. */
  abertura: AberturaNoNivel;
  /** As linhas dela em todos os níveis. */
  todas: readonly Linha[];
  /** O teu. */
  nivel: Nivel;
  aoVerNivel(nivel: Nivel): void;
  /** Deixa de haver linhas treinadas em pausa. */
  aoManter(): void;
  progresso: Progresso;
  ligada: boolean;
  /** É a única ligada: tem de ficar assim. */
  aUltima: boolean;
  aoLigar(ligada: boolean): void;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
  /** Apagaste a abertura: volta ao início com este aviso. */
  aoApagar(aviso: string): void;
  /** Quantas jogadas naturais perdem nesta abertura. */
  perigos: number;
  aviso?: string | undefined;
}

/** Uma abertura: como estás, o que treinar e as variantes dela. */
export function ecraAbertura({
  abertura,
  todas,
  nivel: teu,
  aoVerNivel,
  aoManter,
  progresso,
  ligada,
  aUltima,
  aoLigar,
  aoAbrir,
  aoVoltar,
  aoApagar,
  perigos,
  aviso,
}: PedidoDaAbertura): Ecra {
  const { nome, linhas, variantes, importada, nivel, emPausa } = abertura;
  const conta = resumir(linhas, progresso);
  const revisao = escolherRevisao(abertura, progresso);
  const grupos = agruparVariantes(variantes);

  const treinar = (texto: string, className: string, rever: boolean) =>
    el(
      'button',
      { type: 'button', className, onclick: () => aoAbrir({ tipo: 'treino', origem: { abertura: nome }, rever }) },
      texto,
    );

  async function apagar(): Promise<void> {
    if (importada === undefined || !(await perguntar(`Apagar "${importada}" deste aparelho?`, 'Apagar'))) return;
    progresso.apagarImportada(importada);
    aoApagar(`Apaguei "${importada}".`);
  }

  const entrada = nivelDeEntrada({ linhas: todas as Linha[] });
  const botaoDoNivel = (n: Nivel) => {
    const botao = el('button', { type: 'button', onclick: () => aoVerNivel(n) }, String(n));
    botao.setAttribute('aria-pressed', String(n === nivel));
    return botao;
  };
  /** Uma abertura importada não tem níveis. */
  const niveis = importada === undefined && [
    el('div', { className: 'opcoes de-niveis' }, ...NIVEIS.filter((n) => n >= entrada).map(botaoDoNivel)),
    el(
      'p',
      { className: 'nota' },
      nivel === teu
        ? 'Este é o teu nível. Podes espreitar os outros.'
        : entrada > teu && nivel === entrada
          ? `Esta abertura só começa no nível ${entrada}: as linhas são mais compridas do que as do teu.`
          : `Estás a ver o nível ${nivel}. O teu é o ${teu}, e o treino de hoje segue esse.`,
    ),
  ];

  return {
    elemento: el(
      'main',
      { className: 'inicio largo' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, nome)),
      aviso && avisoBom(aviso),
      ...(niveis || []),
      el(
        'section',
        { className: 'cartao baixo' },
        el('p', { className: 'lado' }, `Jogas com as ${linhas[0]!.cor}.`),
        el('div', { className: 'progresso' }, barraDeProgresso(conta), el('small', {}, contaDasLinhas(conta))),
        el(
          'div',
          { className: 'botoes' },
          treinar('Treinar tudo', 'principal', false),
          revisao && treinar(`Rever ${revisao.linhas().length}`, '', true),
        ),
        interruptor({
          nome: 'Entra no treino de hoje',
          nota: aUltima
            ? 'É a única ligada: tem de ficar pelo menos uma.'
            : ligada
              ? 'E também em "tudo misturado".'
              : 'Está desligada. Podes treiná-la na mesma, a partir daqui.',
          ligado: ligada,
          preso: aUltima,
          aoMudar: aoLigar,
        }),
      ),
      emPausa.length > 0 &&
        el(
          'section',
          { className: 'cartao baixo' },
          el('p', {}, `${plural(emPausa.length)} que já treinaste ${emPausa.length === 1 ? 'está' : 'estão'} em pausa, por ${emPausa.length === 1 ? 'ser' : 'serem'} de um nível acima.`),
          el('div', { className: 'botoes' }, el('button', { type: 'button', onclick: aoManter }, 'Manter ativas')),
        ),
      ...grupos.flatMap(({ titulo, nota, variantes: doGrupo }) => [
        // Uma abertura importada não tem grupos: é só uma lista.
        grupos.length > 1 && el('h2', { className: 'grupo' }, titulo, nota && el('small', {}, nota)),
        el(
          'div',
          { className: 'itens' },
          ...doGrupo.map((v) =>
            el(
              'button',
              {
                type: 'button',
                className: 'item',
                onclick: () => aoAbrir({ tipo: 'variante', origem: { abertura: nome, variante: v.nome } }),
              },
              ...resumoDaVariante(v, progresso, v.nome),
            ),
          ),
        ),
      ]),
      ...(perigos > 0
        ? [
            el('h2', { className: 'grupo' }, 'Perigos para ti', el('small', {}, 'Jogadas que parecem naturais e perdem.')),
            el(
              'button',
              { type: 'button', className: 'item', onclick: () => aoAbrir({ tipo: 'perigos', origem: { abertura: nome } }) },
              el(
                'span',
                { className: 'texto' },
                el('strong', {}, perigos === 1 ? 'Ver 1 perigo' : `Ver ${perigos} perigos`),
                el('small', {}, 'Vês o que acontece e depois encontras a jogada certa.'),
              ),
            ),
          ]
        : []),
      importada !== undefined &&
        el(
          'button',
          { type: 'button', className: 'discreto', onclick: () => void apagar() },
          'Apagar esta abertura',
        ),
    ),
  };
}

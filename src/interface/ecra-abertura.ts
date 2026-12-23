import type { Progresso } from '../progresso/progresso.ts';
import { resumir } from '../progresso/resumo.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { escolherRevisao } from '../treino/escolha.ts';
import { agruparVariantes } from '../treino/grupos.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { barraDeProgresso, resumoDaVariante } from './cartoes.ts';
import { el } from './dom.ts';
import { interruptor } from './interruptor.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { perguntar } from './pergunta.ts';

export interface PedidoDaAbertura {
  abertura: Abertura;
  progresso: Progresso;
  ligada: boolean;
  /** É a única ligada: tem de ficar assim. */
  aUltima: boolean;
  aoLigar(ligada: boolean): void;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
  /** Apagaste a abertura: volta ao início com este aviso. */
  aoApagar(aviso: string): void;
}

/** Uma abertura: como estás, o que treinar e as variantes dela. */
export function ecraAbertura({
  abertura,
  progresso,
  ligada,
  aUltima,
  aoLigar,
  aoAbrir,
  aoVoltar,
  aoApagar,
}: PedidoDaAbertura): Ecra {
  const { nome, linhas, variantes, importada } = abertura;
  const { total, sabidas } = resumir(linhas, progresso);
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

  return {
    elemento: el(
      'main',
      { className: 'inicio largo' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, nome)),
      el(
        'section',
        { className: 'cartao baixo' },
        el('p', { className: 'lado' }, `Jogas com as ${linhas[0]!.cor}. Sabes ${sabidas} de ${total}.`),
        barraDeProgresso(sabidas, total),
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
      importada !== undefined &&
        el(
          'button',
          { type: 'button', className: 'discreto', onclick: () => void apagar() },
          'Apagar esta abertura',
        ),
    ),
  };
}

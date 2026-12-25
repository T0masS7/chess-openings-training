import type { PartidaGuardada } from '../partidas/partida-guardada.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Recorde } from '../progresso/recordes.ts';
import type { Escolha } from '../treino/escolha.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { avisoBom } from './cartoes.ts';
import { el } from './dom.ts';
import { icone, type NomeDoIcone } from './icones.ts';
import type { Ecra, Pagina } from './navegacao.ts';

export interface PedidoDePraticar {
  progresso: Progresso;
  partidas: readonly PartidaGuardada[];
  /** O último treino que escolheste, para continuares. Null se não houver. */
  ultimo: Escolha | null;
  aviso?: string | undefined;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

/** O que podes treinar fora do treino de hoje. */
export function ecraPraticar({ progresso, partidas, ultimo, aviso, aoAbrir, aoVoltar }: PedidoDePraticar): Ecra {
  const opcao = (desenho: NomeDoIcone, titulo: string, nota: string, pagina: Pagina, disabled = false) =>
    el(
      'button',
      { type: 'button', className: 'item opcao', disabled, onclick: () => aoAbrir(pagina) },
      icone(desenho),
      el('span', { className: 'texto' }, el('strong', {}, titulo), el('small', {}, nota)),
    );

  const { total, aprendidos } = progresso.errosGuardados;
  const porRever = progresso.errosPorRever().length;
  const notaDosErros =
    total === 0
      ? 'Aparecem aqui os das tuas partidas.'
      : `${porRever > 0 ? `${porRever} para rever.` : 'Nada para rever hoje.'} Aprendeste ${aprendidos} de ${total}.`;
  const porVer = partidas.filter((p) => !p.analise || (p.vistos ?? 0) < (p.erros ?? 0)).length;
  const notaDasPartidas =
    partidas.length === 0 ? 'Traz as do Chess.com e vê onde erraste.' : `${porVer} por rever, de ${partidas.length}.`;
  const continuar = ultimo?.origem.abertura !== undefined ? ultimo : null;
  const comRecorde = (nota: string, ...quais: Recorde[]) => {
    const recorde = Math.max(...quais.map((qual) => progresso.recorde(qual)));
    return recorde > 0 ? `${nota} Recorde: ${recorde}.` : nota;
  };
  const comVezes = (nota: string, qual: Recorde) => {
    const vezes = progresso.recorde(qual);
    return vezes > 0 ? `${nota} Já conseguiste ${vezes === 1 ? '1 vez' : `${vezes} vezes`}.` : nota;
  };
  const grupo = (titulo: string, ...opcoes: (HTMLElement | null)[]) => [
    el('h2', { className: 'grupo' }, titulo),
    el('div', { className: 'itens' }, ...opcoes),
  ];

  return {
    elemento: el(
      'main',
      { className: 'inicio' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'Praticar')),
      aviso && avisoBom(aviso),
      ...grupo(
        'As tuas partidas',
        opcao('partidas', 'As minhas partidas', notaDasPartidas, { tipo: 'partidas' }),
        opcao('erro', 'Os meus erros', notaDosErros, { tipo: 'erros' }, porRever === 0),
        opcao('castigar', 'Castiga o erro', 'Ele acabou de errar. Descobre como o aproveitas.', { tipo: 'castigar' }),
        opcao('ganhos', 'Ganha o que estava ganho', 'As tuas partidas em que estavas a ganhar, e não ganhaste.', {
          tipo: 'ganhos',
        }),
      ),
      ...grupo(
        'Jogar',
        opcao('treinador', 'Jogar com treinador', 'Uma partida contra o bot, com aviso antes das asneiras.', {
          tipo: 'jogar',
        }),
        opcao('realista', 'Adversário realista', 'Abre e erra como as pessoas do teu nível.', { tipo: 'jogar', id: 'realista' }),
        opcao('aberturas', 'Treinar contra uma abertura', 'O bot joga a abertura que escolheres, e tu ficas do outro lado.', {
          tipo: 'contra',
        }),
        opcao('seguras', '10 jogadas seguras', comVezes('Joga depois de uma linha, sem perder peças.', 'seguras'), {
          tipo: 'seguras',
        }),
      ),
      ...grupo(
        'Jogos rápidos',
        opcao('perigo', 'O que está em perigo?', comRecorde('Encontra as peças que se podem perder.', 'perigo'), {
          tipo: 'perigo',
        }),
        opcao('comer', 'Posso comer?', comRecorde('Vê se a troca compensa, antes de comeres.', 'comer'), { tipo: 'comer' }),
        opcao('sequencia', 'Sequência', comRecorde('Puzzles cada vez mais difíceis, até falhares.', 'sequencia'), {
          tipo: 'sequencia',
        }),
        opcao(
          'coordenadas',
          'Coordenadas',
          comRecorde('Encontra a casa pedida.', 'coordenadas-brancas', 'coordenadas-pretas'),
          { tipo: 'coordenadas' },
        ),
      ),
      ...grupo('Finais', opcao('final', 'Mates e finais', 'Ganhar o que já está ganho, contra o motor.', { tipo: 'finais' })),
      ...grupo(
        'Aberturas',
        continuar && opcao('jogar', 'Continuar treino', continuar.titulo, { tipo: 'treino', origem: continuar.origem }),
        opcao('misturar', 'Tudo misturado', 'Linhas das tuas aberturas, sem parar.', { tipo: 'treino', origem: {} }),
      ),
    ),
  };
}

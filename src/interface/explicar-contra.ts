import type { Nivel } from '../niveis/niveis.ts';
import { armadilhasVistas, linhaParaTreinar, linhaSeguida, outroLado, percursoContra } from '../praticar/contra-abertura.ts';
import { Jogo } from '../regras/jogo.ts';
import { jogadaComNumero } from '../regras/notacao.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { quantosCaem } from '../treino/queda.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { eBoa, efeitoDe } from '../vantagem/efeito.ts';
import { doLado } from '../vantagem/vantagem.ts';
import { el } from './dom.ts';

export interface PedidoDoContra {
  jogo: Jogo;
  abertura: Abertura;
  /** A que o bot levava preparada. */
  linha: Linha;
  /** Quantas jogadas já vinham feitas. */
  desde: number;
  /** O do bot, para quando a abertura acaba. */
  nivel: Nivel;
  /** As das tuas aberturas ligadas, no teu nível. */
  minhas: readonly Linha[];
  avaliacoes: Avaliacoes;
}

export interface ContraExplicado {
  titulo: string;
  frases: string[];
  /** Uma linha tua que ensina o que jogar na posição em que ficaste sozinho. */
  minha: Linha | null;
}

/** Até onde seguiram a abertura do bot, quem saiu dela, o que era melhor e as armadilhas por onde passaste. */
export function explicarContra(pedido: PedidoDoContra): ContraExplicado {
  const { jogo, abertura, linha, desde, nivel, minhas } = pedido;
  const { historico, chaves } = jogo;
  const percurso = percursoContra(jogo, abertura);
  if (!percurso) {
    const [primeira] = historico;
    const frases = primeira ? [`Com ${jogadaComNumero(1, primeira.san)}, "${abertura.nome}" já não podia aparecer.`] : [];
    return { titulo: 'A abertura não chegou a aparecer.', frases, minha: null };
  }
  const { n, saiu, ateAoFim, momento } = percurso;
  const seguida = linhaSeguida(chaves[n]!, abertura, linha);
  const quemSaiu = saiu
    ? `Saíste tu, com ${jogadaComNumero(n + 1, saiu.san)}.`
    : ateAoFim
      ? 'A linha acabou aí, e ninguém saiu dela.'
      : 'A partida acabou antes de a linha chegar ao fim.';
  const semLinha = historico.slice(n).some(({ cor }) => cor === linha.cor);
  return {
    titulo: `Seguiram a abertura até à jogada ${Math.ceil(n / 2)}.`,
    frases: [
      `O bot seguia "${abertura.nome}: ${seguida.variante}", na linha "${seguida.nome}".`,
      semLinha ? `${quemSaiu} A partir daí o bot jogou como alguém de cerca de ${nivel}.` : quemSaiu,
      ...(momento === null ? [] : aMelhorResposta(pedido, momento, saiu !== null)),
      ...armadilhasVistas(jogo, abertura, desde).map(({ linha: { jogadas, queda }, n: onde, caiste }) => {
        const jogada = jogadaComNumero(onde + 1, jogadas[queda!.n]!.san);
        return `${caiste ? `Caíste numa armadilha, com ${jogada}.` : `Escapaste a uma armadilha: ${jogada} perdia.`} ${quantosCaem(queda!)}`;
      }),
    ],
    minha: (momento !== null && linhaParaTreinar(chaves[momento]!, outroLado(linha.cor), minhas)) || null,
  };
}

/** O que o motor jogava quando ficaste sem a abertura. Vazio enquanto não houver contas. */
function aMelhorResposta({ jogo, avaliacoes }: PedidoDoContra, momento: number, jaDita: boolean): string[] {
  const { chaves, historico } = jogo;
  const tua = historico[momento]!;
  const [antes, depois] = [momento, momento + 1].map((i) => avaliacoes.ler(chaves[i]!));
  const melhor = antes?.melhor && new Jogo(jogo.vista(momento).fen).jogarUci(antes.melhor);
  if (!melhor) return [];
  const [aTua, aMelhor] = [tua, melhor].map(({ san }) => jogadaComNumero(momento + 1, san));
  if (melhor.uci === tua.uci) return [jaDita ? 'E era a melhor jogada.' : `A seguir jogaste ${aTua}, e era a melhor jogada.`];
  const eraBoa = depois && eBoa(efeitoDe(doLado(antes!.pontos, tua.cor), doLado(depois.pontos, tua.cor)));
  const inicio = jaDita ? '' : `A seguir jogaste ${aTua}. `;
  return [`${inicio}${eraBoa ? `É uma boa jogada, mas a melhor resposta era ${aMelhor}.` : `A melhor resposta era ${aMelhor}.`}`];
}

/** O mesmo, para pôr no ecrã. */
export function falarDoContra(pedido: PedidoDoContra, aoTreinar: (linha: Linha) => void): HTMLElement[] {
  const { titulo, frases, minha } = explicarContra(pedido);
  return [
    el('p', {}, el('strong', {}, titulo)),
    ...frases.map((frase) => el('p', {}, frase)),
    ...(minha
      ? [
          el('p', { className: 'nota' }, `Tens uma linha para esta posição: "${minha.abertura}: ${minha.variante}".`),
          el('button', { type: 'button', className: 'largura', onclick: () => aoTreinar(minha) }, 'Treinar a minha linha'),
        ]
      : []),
  ];
}

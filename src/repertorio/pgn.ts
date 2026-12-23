import { parseComment, parsePgn, type ChildNode, type Node, type PgnNodeData } from 'chessops/pgn';
import { Jogo, type Cor } from '../regras/jogo.ts';
import type { JogadaDaLinha, Linha } from './tipos.ts';

/**
 * Lê um ficheiro PGN de abertura. Cada partida do ficheiro é uma linha,
 * e cada variante entre parênteses dá origem a mais uma linha.
 * Lança um erro se houver alguma jogada ilegal.
 */
export function lerAbertura(pgn: string, ficheiro: string): Linha[] {
  const linhas: Linha[] = [];

  parsePgn(pgn).forEach((partida, i) => {
    const tag = (nome: string): string | undefined => {
      const valor = partida.headers.get(nome)?.trim();
      return valor && valor !== '?' ? valor : undefined;
    };
    const onde = `${ficheiro}, partida ${i + 1}`;
    if (tag('FEN')) throw new Error(`${onde}: só são aceites linhas a partir da posição inicial.`);

    const abertura = tag('Event') ?? ficheiro;
    const variante = tag('Variante') ?? 'Geral';
    const nome = tag('Linha') ?? `Linha ${i + 1}`;

    caminhos(partida.moves).forEach((caminho, n) => {
      if (caminho.length === 0) return;
      const jogadas = validar(caminho, onde);
      linhas.push({
        id: `${abertura}/${jogadas.map((j) => j.uci).join(' ')}`,
        abertura,
        variante,
        nome: n === 0 ? nome : `${nome}, alternativa ${n}`,
        cor: lerCor(tag('Orientation'), onde),
        fonte: tag('Fonte'),
        fonteUrl: tag('FonteUrl'),
        jogadas,
      });
    });
  });

  if (linhas.length === 0) throw new Error(`${ficheiro}: não tem nenhuma linha.`);
  return linhas;
}

function lerCor(orientacao: string | undefined, onde: string): Cor {
  if (orientacao === 'white') return 'brancas';
  if (orientacao === 'black') return 'pretas';
  throw new Error(`${onde}: falta a etiqueta [Orientation "white"] ou [Orientation "black"].`);
}

/** Todos os caminhos da raiz até ao fim de cada ramo; o principal vem primeiro. */
function caminhos(no: Node<PgnNodeData>): ChildNode<PgnNodeData>[][] {
  if (no.children.length === 0) return [[]];
  return no.children.flatMap((filho) => caminhos(filho).map((resto) => [filho, ...resto]));
}

function validar(caminho: ChildNode<PgnNodeData>[], onde: string): JogadaDaLinha[] {
  const jogo = new Jogo();
  return caminho.map(({ data }, i) => {
    const chave = jogo.chave;
    const lance = jogo.jogarSan(data.san);
    if (!lance) {
      const numero = `${Math.floor(i / 2) + 1}${i % 2 === 0 ? '.' : '...'}`;
      throw new Error(`${onde}: a jogada ${numero}${data.san} é ilegal.`);
    }
    const dica = (data.comments ?? [])
      .map((c) => parseComment(c).text.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(' ');
    return { san: lance.san, uci: lance.uci, cor: lance.cor, chave, ...(dica && { dica }) };
  });
}

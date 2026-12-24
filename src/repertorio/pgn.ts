import {
  parseComment,
  parsePgn,
  type ChildNode,
  type Game,
  type Node,
  type PgnNodeData,
} from 'chessops/pgn';
import { lerNivel, NIVEIS, type Nivel } from '../niveis/niveis.ts';
import { Jogo, type Cor } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { ultimoNome } from './nomes.ts';
import {
  posicoes,
  type Confianca,
  type Frequencia,
  type JogadaDaLinha,
  type Linha,
  type Plano,
  type Queda,
} from './tipos.ts';

type PartidaPgn = Game<PgnNodeData>;

const etiqueta = (partida: PartidaPgn, nome: string): string | undefined => {
  const valor = partida.headers.get(nome)?.trim();
  return valor && valor !== '?' ? valor : undefined;
};

/**
 * Lê um ficheiro PGN de abertura. Cada partida do ficheiro é uma linha,
 * e cada variante entre parênteses dá origem a mais uma linha.
 * Lança um erro se houver alguma jogada ilegal.
 */
export function lerAbertura(pgn: string, ficheiro: string): Linha[] {
  const linhas = parsePgn(pgn).flatMap((partida, i) => {
    const onde = `${ficheiro}, partida ${i + 1}`;
    const nivel = lerNivelDaLinha(etiqueta(partida, 'Nivel'), onde);
    return lerPartida(partida, onde, {
      abertura: etiqueta(partida, 'Event') ?? ficheiro,
      variante: etiqueta(partida, 'Variante') ?? 'Geral',
      nome: etiqueta(partida, 'Linha') ?? `Linha ${i + 1}`,
      cor: lerCor(etiqueta(partida, 'Orientation'), onde),
      fonte: etiqueta(partida, 'Fonte'),
      fonteUrl: etiqueta(partida, 'FonteUrl'),
      confianca: lerConfianca(etiqueta(partida, 'Confianca'), onde),
      frequencia: lerFrequencia(etiqueta(partida, 'Frequencia'), onde),
      ...(nivel && { nivel }),
      ...(lerSim(etiqueta(partida, 'SemCorte'), 'SemCorte', onde) && { semCorte: true as const }),
    }).map((l, n) => {
      // O plano e o que ganhas em troca são da posição final da linha principal. As alternativas acabam noutro sítio.
      const plano = n === 0 ? lerPlano(partida, onde) : undefined;
      const emTroca = n === 0 ? etiqueta(partida, 'EmTroca') : undefined;
      const queda = n === 0 ? lerQueda(etiqueta(partida, 'Queda'), l, onde) : undefined;
      const seNaoCair = n === 0 ? etiqueta(partida, 'SeNaoCair') : undefined;
      const id = idDeOrigem(l, etiqueta(partida, 'Origem'), onde);
      return { ...l, id, oficial: ultimoNome(posicoes(l)), ...(plano && { plano }), ...(emTroca && { emTroca }), ...(queda && { queda }), ...(seNaoCair && { seNaoCair }) };
    });
  });
  if (linhas.length === 0) throw new Error(`${ficheiro}: não tem nenhuma linha.`);
  return linhas;
}

export const MAX_PGN = 1_000_000;
const MAX_LINHAS = 500;

export interface PgnImportado {
  linhas: Linha[];
  /** Capítulos que ficaram de fora, com o motivo. */
  ignorados: string[];
}

/**
 * Lê um PGN de fora, por exemplo um estudo do Lichess. É mais tolerante: aceita as etiquetas
 * do Lichess e deixa de fora só os capítulos que não dá para treinar.
 */
export function lerImportado(pgn: string, nome: string, cor?: Cor): PgnImportado {
  if (pgn.length > MAX_PGN) throw new Error('O PGN é grande demais (o máximo é 1 MB).');
  const linhas: Linha[] = [];
  const ignorados: string[] = [];

  parsePgn(pgn).forEach((partida, i) => {
    const ler = (n: string) => etiqueta(partida, n);
    const capitulo = ler('Variante') ?? ler('ChapterName') ?? `Capítulo ${i + 1}`;
    try {
      const orientacao = ler('Orientation')?.toLowerCase();
      linhas.push(
        ...lerPartida(partida, capitulo, {
          abertura: nome,
          variante: capitulo,
          nome: ler('Linha') ?? 'Linha principal',
          cor: cor ?? lerCor(orientacao, capitulo),
          fonte: ler('Fonte') ?? ler('StudyName') ?? 'PGN importado',
          fonteUrl: ler('FonteUrl') ?? ler('ChapterURL') ?? ler('Site'),
        }),
      );
    } catch (erro) {
      if (erro instanceof FaltaOLado) throw erro;
      ignorados.push(erro instanceof Error ? erro.message : capitulo);
    }
  });

  // Um estudo pode ter capítulos dos dois lados: cada lado é uma abertura à parte.
  if (new Set(linhas.map((l) => l.cor)).size > 1) {
    for (const l of linhas) {
      l.abertura = `${nome} (${l.cor})`;
      l.id = idDaLinha(l.abertura, l.jogadas);
    }
  }
  // Capítulos repetidos dariam a mesma linha duas vezes.
  const unicas = [...new Map(linhas.map((l) => [l.id, l])).values()];
  if (unicas.length > MAX_LINHAS) throw new Error(`O PGN tem linhas a mais (o máximo é ${MAX_LINHAS}).`);
  if (unicas.length === 0) {
    throw new Error(['Não encontrei nenhuma linha para treinar.', ...ignorados.slice(0, 3)].join(' '));
  }
  return { linhas: unicas, ignorados };
}

/** O nome do estudo, se o PGN o disser. */
export function nomeDoPgn(pgn: string): string | undefined {
  const partida = parsePgn(pgn.slice(0, MAX_PGN))[0];
  if (!partida) return undefined;
  // Os estudos do Lichess põem "Estudo: Capítulo" em Event.
  return etiqueta(partida, 'StudyName') ?? etiqueta(partida, 'Event')?.split(': ')[0];
}

function lerPartida(
  partida: PartidaPgn,
  onde: string,
  dados: Omit<Linha, 'id' | 'jogadas' | 'final'>,
): Linha[] {
  const variante = etiqueta(partida, 'Variant');
  if (etiqueta(partida, 'FEN') || (variante && variante !== 'Standard')) {
    throw new Error(`${onde}: só são aceites linhas a partir da posição inicial.`);
  }
  return caminhos(partida.moves, dados.cor)
    .filter((caminho) => caminho.length > 0)
    .map((caminho, n) => {
      const { jogadas, final } = validar(caminho, onde);
      return {
        ...dados,
        id: idDaLinha(dados.abertura, jogadas),
        nome: n === 0 ? dados.nome : `${dados.nome}, alternativa ${n}`,
        jogadas,
        final,
      };
    });
}

const idDaLinha = (abertura: string, jogadas: readonly JogadaDaLinha[]): string =>
  `${abertura}/${jogadas.map((j) => j.uci).join(' ')}`;

/**
 * Uma linha que ficou mais comprida guarda o id de quando era curta, para não perder o progresso.
 * [Origem "14"] quer dizer: o id vem só das primeiras 14 jogadas (as tuas e as dele).
 */
function idDeOrigem({ id, abertura, jogadas }: Linha, origem: string | undefined, onde: string): string {
  if (origem === undefined) return id;
  const quantas = Number(origem);
  if (!Number.isInteger(quantas) || quantas < 1 || quantas >= jogadas.length) {
    throw new Error(`${onde}: [Origem "${origem}"] tem de ser menor do que as jogadas da linha.`);
  }
  return idDaLinha(abertura, jogadas.slice(0, quantas));
}

/** O PGN não diz se treinas com brancas ou com pretas. */
export class FaltaOLado extends Error {}

function lerCor(orientacao: string | undefined, onde: string): Cor {
  if (orientacao === 'white') return 'brancas';
  if (orientacao === 'black') return 'pretas';
  throw new FaltaOLado(`${onde}: falta a etiqueta [Orientation "white"] ou [Orientation "black"].`);
}

const CONFIANCAS: readonly Confianca[] = ['fonte lida', 'por confirmar', 'só Stockfish'];

function lerConfianca(texto: string | undefined, onde: string): Confianca | undefined {
  if (texto === undefined) return undefined;
  const confianca = CONFIANCAS.find((c) => c === texto);
  if (!confianca) throw new Error(`${onde}: [Confianca "${texto}"] tem de ser ${CONFIANCAS.join(', ')}.`);
  return confianca;
}

function lerNivelDaLinha(texto: string | undefined, onde: string): Nivel | undefined {
  const nivel = lerNivel(texto);
  if (texto !== undefined && !nivel) throw new Error(`${onde}: [Nivel "${texto}"] tem de ser ${NIVEIS.join(', ')}.`);
  return nivel;
}

function lerPlano(partida: PartidaPgn, onde: string): Plano | undefined {
  const texto = etiqueta(partida, 'Agora');
  const fonte = etiqueta(partida, 'AgoraFonte');
  const fonteUrl = etiqueta(partida, 'AgoraFonteUrl');
  if (!texto && (fonte || fonteUrl)) throw new Error(`${onde}: tem [AgoraFonte], mas falta o texto em [Agora].`);
  return texto ? { texto, ...(fonte && { fonte }), ...(fonteUrl && { fonteUrl }) } : undefined;
}

function lerSim(texto: string | undefined, nome: string, onde: string): boolean {
  if (texto !== undefined && texto !== 'sim') throw new Error(`${onde}: [${nome} "${texto}"] só pode ser "sim".`);
  return texto === 'sim';
}

/**
 * Aceita "69% 4...Dxb2 em 1234": a percentagem, a jogada em que ele cai e em quantas partidas se mediu.
 * Se o número for da fonte, diz em que partidas ela o contou: "92% 8.Cxd4 em 10610 da fonte, em todos os níveis".
 * Se ela não disser quantas foram: "69% 4...Dxb2 na fonte, abaixo de 1200".
 */
function lerQueda(texto: string | undefined, { jogadas, cor }: Pick<Linha, 'jogadas' | 'cor'>, onde: string): Queda | undefined {
  if (texto === undefined) return undefined;
  const partes = /^(\d+)% (\d+)(\.{1,3})(\S+) (?:em (\d+)(?: da fonte, (.+))?|na fonte, (.+))$/.exec(texto);
  if (!partes) throw new Error(`${onde}: [Queda "${texto}"] tem de ser como "69% 4...Dxb2 em 1234".`);
  const n = (Number(partes[2]) - 1) * 2 + (partes[3] === '.' ? 0 : 1);
  const jogada = jogadas[n];
  if (!jogada || jogada.cor === cor || notacaoPortuguesa(jogada.san) !== partes[4]) {
    throw new Error(`${onde}: em [Queda "${texto}"], a jogada não é uma das do adversário nesta linha.`);
  }
  const naFonte = partes[6] ?? partes[7];
  return { n, percentagem: Number(partes[1]), ...(partes[5] && { partidas: Number(partes[5]) }), ...(naFonte && { naFonte }) };
}

/** Aceita "33% 2.Cf3" ou "por medir". */
function lerFrequencia(texto: string | undefined, onde: string): Frequencia | undefined {
  if (texto === undefined) return undefined;
  if (texto === 'por medir') return { percentagem: 0, jogada: '' };
  const partes = /^(\d+)% (\S+)$/.exec(texto);
  if (!partes) throw new Error(`${onde}: [Frequencia "${texto}"] tem de ser como "33% 2.Cf3" ou "por medir".`);
  return { percentagem: Number(partes[1]), jogada: partes[2]! };
}

/** Códigos do PGN para "?" e "??". */
const ERROS_ASSINALADOS = [2, 4];

/**
 * Todos os caminhos da raiz até ao fim de cada ramo; o principal vem primeiro.
 * Corta as jogadas tuas marcadas como erro, para não as treinares.
 */
function caminhos(
  no: Node<PgnNodeData>,
  cor: Cor,
  vez: Cor = 'brancas',
): ChildNode<PgnNodeData>[][] {
  const filhos = no.children.filter(
    ({ data }) => vez !== cor || !data.nags?.some((nag) => ERROS_ASSINALADOS.includes(nag)),
  );
  if (filhos.length === 0) return [[]];
  const seguinte = vez === 'brancas' ? 'pretas' : 'brancas';
  return filhos.flatMap((f) => caminhos(f, cor, seguinte).map((resto) => [f, ...resto]));
}

function validar(caminho: ChildNode<PgnNodeData>[], onde: string): Pick<Linha, 'jogadas' | 'final'> {
  const jogo = new Jogo();
  const jogadas = caminho.map(({ data }, i) => {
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
  return { jogadas, final: jogo.chave };
}

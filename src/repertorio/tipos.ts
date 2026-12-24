import type { Cor } from '../regras/jogo.ts';
import type { Nivel } from '../niveis/niveis.ts';
import type { Nome } from './nomes.ts';

export interface JogadaDaLinha {
  san: string;
  uci: string;
  cor: Cor;
  /** Posição antes da jogada. */
  chave: string;
  /** Comentário do PGN nesta jogada. */
  dica?: string;
}

/** Até que ponto a teoria da linha foi confirmada. */
export type Confianca = 'fonte lida' | 'por confirmar' | 'só Stockfish';

/** Quantas vezes aparece, em cada 100 partidas, a jogada do adversário que leva a esta linha. */
export interface Frequencia {
  /** 0 quando não foi possível medir. */
  percentagem: number;
  /** A jogada medida, ex.: "2.Cf3". Vazia quando não foi possível medir. */
  jogada: string;
}

/** Numa armadilha: quantos caem, em cada 100 que chegam à posição. */
export interface Queda {
  /** A jogada dele que é o erro, em meias-jogadas feitas antes dela. */
  n: number;
  percentagem: number;
  /** Em quantas partidas se mediu. Só falta se o número for da fonte e ela não o disser. */
  partidas?: number;
  /** Só quando o número é da fonte da linha: em que partidas ela o contou. */
  naFonte?: string;
}

/** O que fazer quando a linha acaba. Sem fonte, está por confirmar. */
export interface Plano {
  texto: string;
  fonte?: string;
  fonteUrl?: string;
}

export interface Linha {
  /** Abertura + jogadas: não muda se só mudares o nome da linha, nem se a linha crescer. */
  id: string;
  abertura: string;
  /** Nome técnico em inglês ou, se não tiver um só dela, uma descrição. O mesmo vale para `nome`. */
  variante: string;
  nome: string;
  /** Lado que o utilizador joga. */
  cor: Cor;
  fonte?: string;
  fonteUrl?: string;
  confianca?: Confianca;
  /** Só nas linhas que entram aos poucos (ver treino/entrada.ts). */
  frequencia?: Frequencia;
  /** O primeiro nível em que se treina. As importadas não têm. */
  nivel?: Nivel;
  /** Escolhida à mão para o nível dela: treina-se sempre inteira. */
  semCorte?: true;
  /** Está cortada para o teu nível: nos níveis acima tem mais jogadas. */
  continua?: boolean;
  jogadas: JogadaDaLinha[];
  /** Posição depois da última jogada. */
  final: string;
  /** O último nome técnico da linha. As aberturas importadas não têm. */
  oficial?: Nome;
  /** Só nos gambitos: o que ganhas em troca do que deste. */
  emTroca?: string;
  /** Só nas armadilhas: quantos caem, e o que fazer quando ele não cai. */
  queda?: Queda;
  seNaoCair?: string;
  /** O "E agora?" da posição final. Só existe quando há um bom plano. */
  plano?: Plano;
}

/** As posições por que a linha passa, depois de cada jogada. */
export const posicoes = ({ jogadas, final }: Pick<Linha, 'jogadas' | 'final'>): string[] => [
  ...jogadas.slice(1).map((j) => j.chave),
  final,
];

/** Quantas jogadas estão escritas num id. Numa linha que cresceu, são menos do que as que ela tem. */
export const jogadasNoId = (id: string): number => id.slice(id.lastIndexOf('/') + 1).split(' ').length;

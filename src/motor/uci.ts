/** Leitura das mensagens do Stockfish (protocolo UCI). Só texto: não sabe de onde ele vem. */

/** Pontos de um xeque-mate, em centésimos de peão. Mates mais rápidos valem um pouco mais. */
export const MATE = 10000;

export interface Avaliacao {
  /** Primeira jogada da variante. Vazio quando não há jogadas legais. */
  uci: string;
  /** Em centésimos de peão, do ponto de vista de quem joga. */
  pontos: number;
  /** Continuação esperada, a começar em `uci`. */
  variante: string[];
}

export interface Info {
  /** 1 = melhor jogada, 2 = segunda melhor... */
  ordem: number;
  /** Quantas jogadas à frente já tinha visto. */
  profundidade: number;
  avaliacao: Avaliacao;
}

/** Lê uma linha "info ... score ... pv ...". Devolve null se não trouxer uma avaliação exata. */
export function lerInfo(linha: string): Info | null {
  if (!linha.startsWith('info ') || /\b(lower|upper)bound\b/.test(linha)) return null;
  const pontuacao = /\bscore (cp|mate) (-?\d+)/.exec(linha);
  if (!pontuacao) return null;
  const valor = Number(pontuacao[2]);
  // "mate 0" quer dizer que quem joga já levou mate.
  const pontos = pontuacao[1] === 'cp' ? valor : valor > 0 ? MATE - valor : -MATE - valor;
  const variante = / pv (.+)$/.exec(linha)?.[1]?.trim().split(/\s+/) ?? [];
  return {
    ordem: Number(/\bmultipv (\d+)/.exec(linha)?.[1] ?? 1),
    profundidade: Number(/\bdepth (\d+)/.exec(linha)?.[1] ?? 0),
    avaliacao: { uci: variante[0] ?? '', pontos, variante },
  };
}

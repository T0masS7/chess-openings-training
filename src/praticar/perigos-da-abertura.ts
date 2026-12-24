import { Jogo } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';

/** Uma jogada que parece natural e perde a partida. É preciso conhecê-la antes de aparecer. */
export interface PerigoDaAbertura {
  abertura: string;
  /** Até à posição em que é a tua vez, em SAN. */
  lances: string;
  /** A jogada natural que perde. */
  errada: string;
  /** Como é que se castiga. */
  castigo: string;
  /** As jogadas certas. A primeira é a que se mostra. */
  certas: readonly string[];
  /** O que se perde, em poucas palavras. */
  perde: string;
}

/** Vistos com o Stockfish 19, profundidade 18. Ver docs/LINHAS-V7.md. */
export const PERIGOS_DA_ABERTURA: readonly PerigoDaAbertura[] = [
  {
    abertura: 'Caro-Kann',
    lances: 'e4 c6 d4 d5 e5 Bf5 h4',
    errada: 'e6',
    castigo: 'g4 Be4 f3 Bg6 h5',
    certas: ['h5'],
    perde: 'O peão tapa o caminho de volta ao teu bispo. As brancas atacam-no com os peões, e ele fica preso.',
  },
  {
    abertura: 'Caro-Kann',
    lances: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Qe2',
    errada: 'Nd7',
    castigo: 'Nd6',
    certas: ['Qxd4', 'e6'],
    perde: 'É mate numa jogada. O peão de e7 podia tomar o cavalo, mas está preso: a dama branca aponta ao teu rei.',
  },
  {
    abertura: "King's Gambit",
    lances: 'e4 e5 f4 Bc5',
    errada: 'fxe5',
    castigo: 'Qh4+ g3 Qxe4+ Qe2 Qxh1',
    certas: ['Nf3'],
    perde: 'O teu rei ficou destapado. A dama preta dá xeque, e no caminho apanha a tua torre.',
  },
];

export interface PerigoAberto {
  perigo: PerigoDaAbertura;
  /** A posição em que é a tua vez. */
  jogo: Jogo;
  errada: { san: string; uci: string };
  /** Em UCI. */
  castigo: string[];
  certas: string[];
}

/** Passa as jogadas escritas para a posição. Dá erro se alguma não existir: há um teste que as vê todas. */
export function abrirPerigo(perigo: PerigoDaAbertura): PerigoAberto {
  const jogo = new Jogo();
  const jogar = (em: Jogo, san: string) => {
    const lance = em.jogarSan(san);
    if (!lance) throw new Error(`${perigo.abertura}: ${san} não existe nesta posição.`);
    return lance;
  };
  for (const san of perigo.lances.split(' ')) jogar(jogo, san);
  const copia = new Jogo(jogo.fen);
  const errada = jogar(copia, perigo.errada);
  return {
    perigo,
    jogo,
    errada: { san: notacaoPortuguesa(errada.san), uci: errada.uci },
    castigo: perigo.castigo.split(' ').map((san) => jogar(copia, san).uci),
    certas: perigo.certas.map((san) => jogar(new Jogo(jogo.fen), san).uci),
  };
}

export const perigosDa = (abertura: string): PerigoDaAbertura[] => PERIGOS_DA_ABERTURA.filter((p) => p.abertura === abertura);

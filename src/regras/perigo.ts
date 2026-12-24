import { Jogo, type Cor, type LancePossivel, type Peca } from './jogo.ts';

/** Quanto vale cada peça, em peões. */
export const VALOR: Readonly<Record<Peca, number>> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Uma peça no tabuleiro e o que se passa com ela. */
export interface PecaVigiada {
  casa: string;
  peca: Peca;
  cor: Cor;
  /** Se o adversário a comer, ganha material, mesmo que lhe comam a peça de volta. */
  emPerigo: boolean;
  /** Quem a pode comer, a começar pelo que vale menos. */
  atacantes: Pick<LancePossivel, 'peca' | 'de'>[];
  /** Quem come de volta a seguir, a começar pelo que vale menos. */
  defesas: Pick<LancePossivel, 'peca' | 'de'>[];
  /** Parece de graça, mas quem a comer, seja como for, leva mate a seguir. */
  armadilha: boolean;
}

/** As capturas nesta casa, a começar pela peça que vale menos. Na promoção só conta a dama. */
export const capturasEm = (possiveis: readonly LancePossivel[], casa: string): LancePossivel[] =>
  possiveis
    .filter((l) => l.para === casa && l.captura && (l.promocao ?? 'q') === 'q')
    .sort((a, b) => VALOR[a.peca] - VALOR[b.peca]);

/** Quanto se ganha ao comer nesta casa, com os dois lados a comer enquanto lhes convém. Deixa o jogo como estava. */
export function ganhoEm(jogo: Jogo, casa: string, capturas = capturasEm(jogo.possiveis, casa)): number {
  const [captura] = capturas;
  if (!captura) return 0;
  jogo.jogarUci(captura.uci);
  const resposta = Math.max(0, ganhoEm(jogo, casa));
  jogo.desfazer();
  // Um peão que chega ao fim a comer passa a dama.
  const promocao = captura.promocao ? VALOR.q - VALOR.p : 0;
  return VALOR[captura.captura!] + promocao - resposta;
}

/** Quanto ganha, em peões, quem está a jogar se comer nesta casa. */
export const ganhoAoComer = (fen: string, casa: string): number => ganhoEm(new Jogo(fen), casa);

function levaMateSeComer(jogo: Jogo, { uci }: LancePossivel): boolean {
  jogo.jogarUci(uci);
  const mate = jogo.possiveis.some(({ san }) => san.endsWith('#'));
  jogo.desfazer();
  return mate;
}

/** A mesma posição, mas a jogar o outro lado. */
const trocarAVez = (fen: string): string => {
  const [pecas, vez, roques] = fen.split(' ');
  return `${pecas} ${vez === 'w' ? 'b' : 'w'} ${roques} - 0 1`;
};

/** As peças dos dois lados que se podem perder, sem contar peões e reis. Numa posição em xeque, null. */
export function vigiar(fen: string): PecaVigiada[] | null {
  const jogo = new Jogo(fen);
  if (jogo.emXeque) return null;
  const contrario = new Jogo(trocarAVez(fen));
  if (contrario.emXeque) return null;
  // Uma vez só para cada lado: é a conta mais pesada.
  const [doJogo, doContrario] = [jogo.possiveis, contrario.possiveis];
  return pecasDe(fen)
    .filter(({ peca }) => peca !== 'p' && peca !== 'k')
    .map((p) => (jogo.vez === p.cor ? ver(p, contrario, doContrario) : ver(p, jogo, doJogo)));
}

/** O mesmo, só para a peça desta casa, com o adversário dela a jogar. Aqui pode haver um xeque. */
export function vigiarCasa(fen: string, casa: string): PecaVigiada | undefined {
  const peca = pecasDe(fen).find((p) => p.casa === casa);
  const jogo = new Jogo(fen);
  return peca && ver(peca, jogo, jogo.possiveis);
}

function ver(peca: NoTabuleiro, adversario: Jogo, possiveis: readonly LancePossivel[]): PecaVigiada {
  const { casa } = peca;
  const atacantes = capturasEm(possiveis, casa);
  if (!atacantes[0]) return { ...peca, emPerigo: false, atacantes, defesas: [], armadilha: false };
  adversario.jogarUci(atacantes[0].uci);
  const defesas = capturasEm(adversario.possiveis, casa);
  adversario.desfazer();
  const emPerigo = ganhoEm(adversario, casa, atacantes) > 0;
  const armadilha = emPerigo && atacantes.every((a) => levaMateSeComer(adversario, a));
  return { ...peca, emPerigo, atacantes, defesas, armadilha };
}

export type NoTabuleiro = Pick<PecaVigiada, 'casa' | 'peca' | 'cor'>;

/** As peças escritas num FEN, com a casa de cada uma. */
export function pecasDe(fen: string): NoTabuleiro[] {
  return fen
    .split(' ')[0]!
    .split('/')
    .flatMap((fila, y) => {
      let x = 0;
      return [...fila].flatMap((letra) => {
        if (/\d/.test(letra)) {
          x += Number(letra);
          return [];
        }
        const casa = `${'abcdefgh'[x++]}${8 - y}`;
        const peca = letra.toLowerCase() as Peca;
        return [{ casa, peca, cor: letra === peca ? ('pretas' as const) : ('brancas' as const) }];
      });
    });
}

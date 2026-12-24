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
}

/** As capturas nesta casa, a começar pela peça que vale menos. Na promoção só conta a dama. */
const capturasEm = (jogo: Jogo, casa: string): LancePossivel[] =>
  jogo.possiveis
    .filter((l) => l.para === casa && l.captura && (l.promocao ?? 'q') === 'q')
    .sort((a, b) => VALOR[a.peca] - VALOR[b.peca]);

/** Quanto se ganha ao comer nesta casa, com os dois lados a comer enquanto lhes convém. */
function ganhoEm(jogo: Jogo, casa: string): number {
  const [captura] = capturasEm(jogo, casa);
  if (!captura) return 0;
  jogo.jogarUci(captura.uci);
  const resposta = Math.max(0, ganhoEm(jogo, casa));
  jogo.desfazer();
  return VALOR[captura.captura!] - resposta;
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
  return pecasDe(fen)
    .filter(({ peca }) => peca !== 'p' && peca !== 'k')
    .map(({ casa, peca, cor }) => {
      const adversario = jogo.vez === cor ? contrario : jogo;
      const atacantes = capturasEm(adversario, casa);
      let defesas: LancePossivel[] = [];
      if (atacantes[0]) {
        adversario.jogarUci(atacantes[0].uci);
        defesas = capturasEm(adversario, casa);
        adversario.desfazer();
      }
      return { casa, peca, cor, emPerigo: ganhoEm(adversario, casa) > 0, atacantes, defesas };
    });
}

/** As peças escritas num FEN, com a casa de cada uma. */
function pecasDe(fen: string): { casa: string; peca: Peca; cor: Cor }[] {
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

import type { Repertorio } from '../repertorio/repertorio.ts';
import type { Linha } from '../repertorio/tipos.ts';

/**
 * Com 1.e4 e5 tanto podes treinar o Danish como o King's Gambit. Estas contas servem para dizeres
 * qual é, e para não levares um erro por jogares a jogada certa da abertura errada.
 */
type Repertorios = ReadonlyMap<string, Repertorio>;
type DaLinha = Pick<Linha, 'abertura' | 'cor'>;

const outras = (repertorios: Repertorios, { abertura, cor }: DaLinha): [string, Repertorio][] =>
  [...repertorios].filter(([nome, r]) => nome !== abertura && r.linhas[0]?.cor === cor);

/** Há outra abertura tua, do mesmo lado, que também passa por esta posição? */
export const partilhaAPosicao = (repertorios: Repertorios, linha: DaLinha, chave: string): boolean =>
  outras(repertorios, linha).some(([, r]) => r.jogadasEm(chave).length > 0);

/** A outra abertura tua em que esta jogada é a certa. */
export const aberturaDaJogada = (
  repertorios: Repertorios,
  linha: DaLinha,
  chave: string,
  uci: string,
): string | undefined => outras(repertorios, linha).find(([, r]) => r.julgar(chave, uci) === 'na-linha')?.[0];

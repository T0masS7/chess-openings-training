import { TEMAS, type Tema } from './base.ts';

/** Com menos tentativas do que isto, podia ser só azar. */
const MIN_FEITOS = 8;
/** Só é um ponto fraco se falhares bem mais nele do que nos outros. */
const DIFERENCA = 0.15;
/** Quem acerta mais do que isto já o domina. */
const JA_DOMINAS = 0.8;

export interface PontoFraco {
  tema: Tema;
  certos: number;
  feitos: number;
}

/** O tema onde mais falhas, a contar com os últimos 20 de cada um. Null se não houver um que se destaque. */
export function pontoFraco(temas: ReadonlyMap<string, string>): PontoFraco | null {
  const contas = TEMAS.map((tema) => {
    const ultimos = temas.get(tema) ?? '';
    return { tema, certos: ultimos.replaceAll('0', '').length, feitos: ultimos.length };
  });
  const parte = ({ certos, feitos }: Pick<PontoFraco, 'certos' | 'feitos'>) => certos / feitos;
  const pior = contas.filter((c) => c.feitos >= MIN_FEITOS).sort((a, b) => parte(a) - parte(b))[0];
  if (!pior) return null;
  const outros = contas.filter((c) => c !== pior);
  const [certos, feitos] = [outros.reduce((n, c) => n + c.certos, 0), outros.reduce((n, c) => n + c.feitos, 0)];
  const destacaSe = feitos >= MIN_FEITOS && parte({ certos, feitos }) - parte(pior) >= DIFERENCA;
  return destacaSe && parte(pior) < JA_DOMINAS ? pior : null;
}

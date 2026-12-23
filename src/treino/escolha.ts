import type { Progresso } from '../progresso/progresso.ts';
import { resumir } from '../progresso/resumo.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import type { Linha } from '../repertorio/tipos.ts';

/** De onde vêm as linhas a treinar. Vazio quer dizer "tudo". */
export interface Origem {
  abertura?: string;
  variante?: string;
}

/** O que o utilizador escolheu treinar. */
export interface Escolha {
  titulo: string;
  linhas: readonly Linha[];
  origem: Origem;
}

/** Encontra as linhas de uma origem. Devolve null se já não existirem (abertura apagada). */
export function escolher(origem: Origem, aberturas: readonly Abertura[]): Escolha | null {
  if (origem.abertura === undefined) {
    const linhas = aberturas.flatMap((a) => a.linhas);
    return linhas.length > 0 ? { titulo: 'Tudo misturado', linhas, origem: {} } : null;
  }
  const abertura = aberturas.find((a) => a.nome === origem.abertura);
  if (!abertura) return null;
  const { nome } = abertura;
  if (origem.variante === undefined) return { titulo: nome, linhas: abertura.linhas, origem: { abertura: nome } };
  const variante = abertura.variantes.find((v) => v.nome === origem.variante);
  if (!variante) return null;
  return {
    titulo: `${nome}: ${variante.nome}`,
    linhas: variante.linhas,
    origem: { abertura: nome, variante: variante.nome },
  };
}

/** As linhas de uma abertura que já treinaste e ainda não sabes. Null se não houver. */
export function escolherRevisao(abertura: Abertura, progresso: Pick<Progresso, 'estado'>): Escolha | null {
  const { aRever } = resumir(abertura.linhas, progresso);
  if (aRever.length === 0) return null;
  return { titulo: `${abertura.nome}: rever`, linhas: aRever, origem: { abertura: abertura.nome } };
}

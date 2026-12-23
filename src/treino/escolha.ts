import type { Progresso } from '../progresso/progresso.ts';
import { resumir } from '../progresso/resumo.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { VARIANTES_ANTIGAS } from '../repertorio/nomes-antigos.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { emTreino } from './entrada.ts';

/** De onde vêm as linhas a treinar. Vazio quer dizer "tudo". */
export interface Origem {
  abertura?: string;
  variante?: string;
}

/** O que o utilizador escolheu treinar. */
export interface Escolha {
  titulo: string;
  /** Pergunta-se no início de cada ronda, porque vão entrando linhas novas. */
  linhas(): readonly Linha[];
  origem: Origem;
}

/** Encontra as linhas de uma origem. Devolve null se já não existirem (abertura apagada). */
export function escolher(
  origem: Origem,
  aberturas: readonly Abertura[],
  progresso: Pick<Progresso, 'estado'>,
): Escolha | null {
  if (origem.abertura === undefined) {
    if (aberturas.length === 0) return null;
    const linhas = () => aberturas.flatMap((a) => emTreino(a.linhas, progresso));
    return { titulo: 'Tudo misturado', linhas, origem: {} };
  }
  const abertura = aberturas.find((a) => a.nome === origem.abertura);
  if (!abertura) return null;
  const { nome } = abertura;
  if (origem.variante === undefined) {
    return { titulo: nome, linhas: () => emTreino(abertura.linhas, progresso), origem: { abertura: nome } };
  }
  const comNome = (procurado: string | undefined) => abertura.variantes.find((v) => v.nome === procurado);
  // O aparelho pode ter guardado o nome que a variante tinha na versão 2.
  const variante = comNome(origem.variante) ?? comNome(VARIANTES_ANTIGAS[nome]?.[origem.variante]);
  if (!variante) return null;
  return {
    titulo: `${nome}: ${variante.nome}`,
    // Escolhida à mão, treina-se logo toda, mesmo que seja rara.
    linhas: () => variante.linhas,
    origem: { abertura: nome, variante: variante.nome },
  };
}

/** As linhas de uma abertura que já treinaste e ainda não sabes. Null se não houver. */
export function escolherRevisao(abertura: Abertura, progresso: Pick<Progresso, 'estado'>): Escolha | null {
  const { aRever } = resumir(abertura.linhas, progresso);
  if (aRever.length === 0) return null;
  return { titulo: `${abertura.nome}: rever`, linhas: () => aRever, origem: { abertura: abertura.nome } };
}

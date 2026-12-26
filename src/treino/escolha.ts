import type { Nivel } from '../niveis/niveis.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { resumir } from '../progresso/resumo.ts';
import { nomeDaTua, type Abertura, type Variante } from '../repertorio/catalogo.ts';
import { VARIANTES_ANTIGAS } from '../repertorio/nomes-antigos.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { emTreino } from './entrada.ts';

/** De onde vêm as linhas a treinar. Vazio quer dizer "tudo". */
export interface Origem {
  abertura?: string;
  variante?: string;
  /** O id de uma linha, para treinar só essa. */
  linha?: string;
  /** Só quando estás a ver outro nível que não o teu. */
  nivel?: Nivel;
}

/** O que o utilizador escolheu treinar. */
export interface Escolha {
  titulo: string;
  /** Pergunta-se no início de cada ronda, porque vão entrando linhas novas. */
  linhas(): readonly Linha[];
  origem: Origem;
}

/** A variante com este nome, mesmo que seja o que ela tinha na versão 2 e ficou guardado no aparelho. */
export function encontrarVariante({ abertura, variante }: Origem, aberturas: readonly Abertura[]): Variante | undefined {
  const variantes = aberturas.find((a) => a.nome === abertura)?.variantes;
  const comNome = (nome: string | undefined) => variantes?.find((v) => v.nome === nome);
  return comNome(variante) ?? comNome(VARIANTES_ANTIGAS[abertura ?? '']?.[variante ?? '']);
}

/**
 * Encontra as linhas de uma origem. Devolve null se já não existirem (abertura apagada).
 * "Tudo misturado" só junta as aberturas ativas; as outras treinam-se à mão.
 */
export function escolher(
  origem: Origem,
  aberturas: readonly Abertura[],
  progresso: Pick<Progresso, 'sabeAte'>,
  ativas: readonly Abertura[] = aberturas,
): Escolha | null {
  if (origem.abertura === undefined) {
    if (ativas.length === 0) return null;
    const linhas = () => ativas.flatMap((a) => emTreino(a.linhas, progresso));
    return { titulo: 'Tudo misturado', linhas, origem: {} };
  }
  // O que ficou guardado pode ser de uma abertura tua que mudou de nome (ver distinguirDasDaApp).
  const tua = { ...origem, abertura: nomeDaTua(origem.abertura) };
  return daAbertura(origem, aberturas, progresso) ?? daAbertura(tua, aberturas, progresso);
}

function daAbertura(
  origem: Origem,
  aberturas: readonly Abertura[],
  progresso: Pick<Progresso, 'sabeAte'>,
): Escolha | null {
  const abertura = aberturas.find((a) => a.nome === origem.abertura);
  if (!abertura) return null;
  const { nome } = abertura;
  if (origem.variante === undefined) {
    return { titulo: nome, linhas: () => emTreino(abertura.linhas, progresso), origem: { abertura: nome } };
  }
  const variante = encontrarVariante(origem, aberturas);
  if (origem.linha !== undefined) {
    // O que ficou guardado pode ser de uma linha que mudou de variante: o id é que não muda.
    const linha = [...(variante?.linhas ?? []), ...abertura.linhas].find((l) => l.id === origem.linha);
    return linha ? soEsta(linha) : null;
  }
  if (!variante) return null;
  return {
    titulo: `${nome}: ${variante.nome}`,
    // Escolhida à mão, treina-se logo toda, mesmo que seja rara.
    linhas: () => variante.linhas,
    origem: { abertura: nome, variante: variante.nome },
  };
}

export const origemDaLinha = ({ abertura, variante, id }: Linha): Required<Omit<Origem, 'nivel'>> => ({
  abertura,
  variante,
  linha: id,
});

/** Treinar só uma linha. */
export const soEsta = (linha: Linha): Escolha => ({
  titulo: `${linha.variante}: ${linha.nome}`,
  linhas: () => [linha],
  origem: origemDaLinha(linha),
});

/** As linhas de uma abertura que estão na altura de rever. Null se não houver. */
export function escolherRevisao(abertura: Abertura, progresso: Pick<Progresso, 'estado' | 'sabeAte' | 'marcacao' | 'vence'>): Escolha | null {
  // Fica a mesma lista até ao fim: ao acertares numa, ela deixa logo de estar por rever.
  const { aRever } = resumir(abertura.linhas, progresso);
  if (aRever.length === 0) return null;
  return { titulo: `${abertura.nome}: rever`, linhas: () => aRever, origem: { abertura: abertura.nome } };
}

import { notacaoPortuguesa } from '../regras/notacao.ts';
import { LINHAS_ANTIGAS, VARIANTES_ANTIGAS } from './nomes-antigos.ts';
import type { Linha } from './tipos.ts';

/** Sem acentos nem maiúsculas, para se poder escrever à pressa. */
const simplificar = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replaceAll('…', '...')
    .replaceAll('0-0', 'o-o')
    .replace(/(\d\.+)\s+/g, '$1'); // "2. Cf3" é o mesmo que "2.Cf3".

const palavras = (texto: string): string[] => simplificar(texto).split(/[\s,:;()"]+/).filter(Boolean);

/** Uma jogada pode procurar-se com ou sem número, e em português ou em inglês. */
const formasDaJogada = (san: string, i: number): string[] =>
  [san, notacaoPortuguesa(san)].flatMap((s) => {
    const numero = Math.floor(i / 2) + 1;
    return i % 2 === 0 ? [s, `${numero}.${s}`] : [s, `...${s}`, `${numero}...${s}`];
  });

/** Por que palavras se encontra cada linha. Só se faz uma vez para cada uma. */
const indice = new WeakMap<Linha, string[]>();

function palavrasDaLinha(linha: Linha): string[] {
  const feitas = indice.get(linha);
  if (feitas) return feitas;
  const { abertura, variante, nome, oficial, jogadas } = linha;
  const antiga = Object.entries(VARIANTES_ANTIGAS[abertura] ?? {}).find(([, nova]) => nova === variante)?.[0];
  const novas = [
    ...new Set([
      ...palavras(
        [abertura, variante, nome, oficial?.eco, oficial?.nome, antiga, oficial && LINHAS_ANTIGAS[nome]]
          .filter(Boolean)
          .join(' '),
      ),
      ...jogadas.flatMap((j, i) => formasDaJogada(j.san, i)).map(simplificar),
    ]),
  ];
  indice.set(linha, novas);
  return novas;
}

/** O nome tem todas as palavras escritas, ou o começo delas: "caro adv" encontra "Caro-Kann: Advance Variation". */
export function nomeTem(nome: string, texto: string): boolean {
  const procuradas = palavras(texto);
  const doNome = palavras(nome);
  return procuradas.length > 0 && procuradas.every((p) => doNome.some((d) => d.startsWith(p)));
}

/**
 * Procura por nome (novo ou antigo), código ECO ou jogada. Todas as palavras escritas têm de ser o
 * começo de alguma palavra da linha: "adv tal", "B12" e "1.e4 c6 2.Cf3" encontram o que se espera.
 */
export function pesquisar(linhas: readonly Linha[], texto: string): Linha[] {
  const procuradas = palavras(texto);
  if (procuradas.length === 0) return [];
  return linhas.filter((l) => {
    const daLinha = palavrasDaLinha(l);
    return procuradas.every((p) => daLinha.some((d) => d.startsWith(p)));
  });
}

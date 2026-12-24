import { lerMarcacao } from './calendario.ts';
import { temNovidades, type Dados } from './dados.ts';
import { escreverDiario, lerDiario } from './diario.ts';
import { lerTemas } from './puzzles.ts';

/**
 * Uma cópia do que só a versão 6 conhece, guardada à parte. Se ainda tiveres a versão 5 aberta
 * noutro separador e ela gravar por cima, as datas das linhas desaparecem: é daqui que voltam.
 */

const MARCA = 'espelho-6';

export function escreverEspelho(dados: Dados): string {
  if (!temNovidades(dados)) return '';
  return JSON.stringify({
    marca: MARCA,
    linhas: Object.fromEntries(
      [...dados.linhas].flatMap(([id, { degrau, volta }]) => (volta === undefined ? [] : [[id, [degrau, volta]]])),
    ),
    dias: escreverDiario(dados.diario),
    temas: Object.fromEntries(dados.puzzles.temas),
  });
}

/** Põe de volta o que a versão 5 deitou fora. Um espelho estragado não faz nada. */
export function juntarEspelho(dados: Dados, texto: string | null): void {
  let bruto: Record<string, unknown>;
  try {
    bruto = JSON.parse(texto || '{}') as Record<string, unknown>;
    if (bruto?.['marca'] !== MARCA) return;
  } catch {
    return;
  }
  for (const [id, marcacao] of Object.entries(bruto['linhas'] ?? {})) {
    const registo = dados.linhas.get(id);
    if (!registo || registo.volta !== undefined || !Array.isArray(marcacao)) continue;
    dados.linhas.set(id, { ...registo, ...lerMarcacao(marcacao[0], marcacao[1]) });
  }
  if (dados.diario.size === 0) dados.diario = lerDiario(bruto['dias']);
  if (dados.puzzles.temas.size === 0) dados.puzzles = { ...dados.puzzles, temas: lerTemas(bruto['temas']) };
}

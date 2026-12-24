import { lerMarcacao } from './calendario.ts';
import { lerAte, lerNivelDasLinhas, temNovidades, type Dados } from './dados.ts';
import { escreverDiario, lerDiario } from './diario.ts';
import { lerTemas } from './puzzles.ts';
import { juntarRecordes, lerRecordes } from './recordes.ts';

/**
 * Uma cópia do que as versões antigas não conhecem, guardada à parte. Se ainda tiveres uma delas
 * aberta noutro separador e ela gravar por cima, as datas das linhas desaparecem: é daqui que voltam.
 */

const MARCA = 'espelho-6';

export function escreverEspelho(dados: Dados): string {
  if (!temNovidades(dados)) return '';
  return JSON.stringify({
    marca: MARCA,
    linhas: Object.fromEntries(
      [...dados.linhas].flatMap(([id, { degrau, volta, ate }]) =>
        volta === undefined ? [] : [[id, ate === undefined ? [degrau, volta] : [degrau, volta, ate]]],
      ),
    ),
    dias: escreverDiario(dados.diario),
    temas: Object.fromEntries(dados.puzzles.temas),
    nivelDasLinhas: dados.nivelDasLinhas,
    manterTreinadas: dados.manterTreinadas,
    recordes: Object.fromEntries(dados.recordes),
    oportunidades: dados.erros.filter((e) => e.oportunidade).map(({ fen }) => fen),
  });
}

/**
 * Põe de volta o que uma versão antiga deitou fora. Um espelho estragado não faz nada. `comNiveis`: quem
 * gravou os dados já sabia até que jogada vai cada linha, e por isso o que lá está é que conta.
 */
export function juntarEspelho(dados: Dados, texto: string | null, comNiveis = false): void {
  let bruto: Record<string, unknown>;
  try {
    bruto = JSON.parse(texto || '{}') as Record<string, unknown>;
    if (bruto?.['marca'] !== MARCA) return;
  } catch {
    return;
  }
  for (const [id, marcacao] of Object.entries(bruto['linhas'] ?? {})) {
    const registo = dados.linhas.get(id);
    if (!registo || !Array.isArray(marcacao)) continue;
    const [degrau, volta, ate] = marcacao as unknown[];
    // O que lá estiver é mais recente do que a cópia.
    dados.linhas.set(id, { ...lerMarcacao(degrau, volta), ...(comNiveis ? {} : lerAte(ate)), ...registo });
  }
  if (!dados.nivelDasLinhas) Object.assign(dados, lerNivelDasLinhas(bruto));
  const dias = lerDiario(bruto['dias']);
  if (dados.diario.size === 0) dados.diario = dias;
  // A 6.2 conhece os dias, mas não as falhas de cada um.
  for (const [dia, { falhas }] of dias) {
    const deCa = dados.diario.get(dia);
    if (falhas && deCa && !deCa.falhas) dados.diario.set(dia, { ...deCa, falhas });
  }
  const oportunidades = new Set(Array.isArray(bruto['oportunidades']) ? bruto['oportunidades'] : []);
  dados.erros = dados.erros.map((e) => (oportunidades.has(e.fen) ? { ...e, oportunidade: true } : e));
  if (dados.puzzles.temas.size === 0) dados.puzzles = { ...dados.puzzles, temas: lerTemas(bruto['temas']) };
  dados.recordes = juntarRecordes(dados.recordes, lerRecordes(bruto['recordes']));
}

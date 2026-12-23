import { lerDados } from '../progresso/dados.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { el } from './dom.ts';
import { guardarFicheiro, pedirFicheiro } from './ficheiros.ts';
import { perguntar } from './pergunta.ts';

/** Resumo do progresso, com exportar e importar. */
export function painelProgresso(
  progresso: Progresso,
  linhas: readonly Linha[],
  aoImportar: (aviso: string) => void,
): HTMLElement {
  const treinadas = linhas.filter((l) => progresso.estado(l.id) !== 'nova').length;
  const sabidas = linhas.filter((l) => progresso.estado(l.id) === 'sabida').length;
  const erro = el('p', { className: 'aviso', hidden: true });
  erro.setAttribute('role', 'alert');

  function exportar(): void {
    const dia = new Date().toLocaleDateString('sv-SE');
    guardarFicheiro(`treino-de-aberturas-${dia}.json`, progresso.exportar(), 'application/json');
  }

  async function importar(texto: string): Promise<void> {
    erro.hidden = true;
    try {
      const novas = lerDados(texto).linhas.size;
      const sim = await perguntar(
        `Importar apaga o progresso e as aberturas importadas deste aparelho, e põe o que está no ficheiro no lugar.\n\n` +
          `Agora: ${progresso.linhasTreinadas} linhas com registo. No ficheiro: ${novas}.`,
        'Substituir',
      );
      if (!sim) return;
      progresso.importar(texto);
      aoImportar('Progresso importado.');
    } catch (e) {
      erro.textContent = `Não importei nada. ${e instanceof Error ? e.message : ''}`;
      erro.hidden = false;
    }
  }

  return el(
    'section',
    { className: 'abertura' },
    el('h2', {}, 'Progresso'),
    el('p', { className: 'lado' }, `Treinaste ${treinadas} de ${linhas.length} linhas. Sabes ${sabidas}.`),
    el(
      'p',
      { className: 'nota' },
      'Uma linha fica sabida à segunda vez seguida sem erros nem pistas. Isto só fica guardado neste aparelho.',
    ),
    el(
      'div',
      { className: 'botoes' },
      el('button', { type: 'button', onclick: exportar }, 'Exportar'),
      el(
        'button',
        { type: 'button', onclick: () => pedirFicheiro('.json,application/json', (t) => void importar(t)) },
        'Importar',
      ),
    ),
    erro,
  );
}

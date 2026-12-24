import { lerDados } from '../progresso/dados.ts';
import { nomeDoDia } from '../progresso/diario.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { linhasPorDia } from '../treino/hoje.ts';
import { el } from './dom.ts';
import { partilharFicheiro, pedirFicheiro } from './ficheiros.ts';
import { perguntar } from './pergunta.ts';
import type { Preferencias } from './preferencias.ts';

export interface PedidoDeCopias {
  progresso: Progresso;
  preferencias: Preferencias;
  /** O progresso mudou todo: volta ao início com este aviso. */
  aoImportar(aviso: string): void;
}

/** Guarda o progresso num ficheiro. Devolve falso se desististe a meio. */
export async function exportarProgresso({
  progresso,
  preferencias,
}: Pick<PedidoDeCopias, 'progresso' | 'preferencias'>): Promise<boolean> {
  const feito = await partilharFicheiro(`treino-de-aberturas-${nomeDoDia()}.json`, progresso.exportar(), 'application/json');
  if (feito) preferencias.exportado = Date.now();
  return feito;
}

/** Exportar, importar e voltar ao progresso de antes da versão 6. */
export function painelDeCopias({ progresso, preferencias, aoImportar }: PedidoDeCopias): HTMLElement {
  const erro = el('p', { className: 'aviso', hidden: true });
  erro.setAttribute('role', 'alert');

  async function substituir(texto: string, pergunta: string, aviso: string): Promise<void> {
    erro.hidden = true;
    try {
      const novas = lerDados(texto).linhas.size;
      const contas = `Agora: ${progresso.linhasTreinadas} linhas com registo. Depois: ${novas}.`;
      if (!(await perguntar(`${pergunta}\n\n${contas}`, 'Substituir'))) return;
      progresso.importar(texto);
      progresso.espalhar(linhasPorDia(preferencias.minutos));
      aoImportar(aviso);
    } catch (e) {
      erro.textContent = `Não mudei nada. ${e instanceof Error ? e.message : ''}`;
      erro.hidden = false;
    }
  }

  const importar = (texto: string) =>
    void substituir(
      texto,
      'Importar apaga o progresso e as aberturas importadas deste aparelho, e põe o que está no ficheiro no lugar.',
      'Progresso importado.',
    );
  const { copiaDaVersao5 } = progresso;
  const botao = (texto: string, onclick: () => void, className = '') =>
    el('button', { type: 'button', className, onclick }, texto);

  return el(
    'section',
    { className: 'cartao' },
    el('h2', {}, 'Cópia do progresso'),
    el('p', { className: 'lado' }, 'O progresso só está neste aparelho. Exporta de vez em quando, para teres uma cópia.'),
    el(
      'div',
      { className: 'botoes' },
      botao('Exportar', () => void exportarProgresso({ progresso, preferencias })),
      botao('Importar', () => pedirFicheiro('.json,application/json', importar)),
    ),
    copiaDaVersao5 !== null &&
      botao(
        'Voltar ao progresso de antes da versão 6',
        () =>
          void substituir(
            copiaDaVersao5,
            'Isto apaga tudo o que treinaste desde que a app passou para a versão 6, e volta ao que tinhas nesse dia.',
            'Voltaste ao progresso de antes da versão 6.',
          ),
        'discreto',
      ),
    erro,
  );
}

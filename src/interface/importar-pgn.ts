import type { Importada } from '../progresso/dados.ts';
import type { Cor } from '../regras/jogo.ts';
import { FaltaOLado, lerImportado, nomeDoPgn } from '../repertorio/pgn.ts';
import { el } from './dom.ts';
import { pedirFicheiro } from './ficheiros.ts';
import { perguntar } from './pergunta.ts';

export interface PedidoDeImportacao {
  /** Nomes das aberturas da app, que não podem ser trocadas. */
  reservados: ReadonlySet<string>;
  existe(nome: string): boolean;
  /** Devolve false se não houver espaço. */
  guardar(nova: Importada): boolean;
}

const MAX_NOME = 60;

/** Abre o formulário. Devolve o aviso a mostrar no fim, ou null se o utilizador desistir. */
export function importarPgn(pedido: PedidoDeImportacao): Promise<string | null> {
  const texto = el('textarea', { spellcheck: false, placeholder: '1. e4 c6 2. d4 d5 …' });
  const nome = el('input', { type: 'text', maxLength: MAX_NOME, placeholder: 'O nome que está no PGN' });
  const lado = el(
    'select',
    {},
    el('option', { value: '' }, 'O que o PGN disser'),
    el('option', { value: 'brancas' }, 'Brancas'),
    el('option', { value: 'pretas' }, 'Pretas'),
  );
  const erro = el('p', { className: 'aviso', hidden: true });
  erro.setAttribute('role', 'alert');
  const botao = (rotulo: string, className: string, onclick: () => void) =>
    el('button', { type: 'button', className, onclick }, rotulo);

  const caixa = el('dialog', { className: 'formulario' });
  caixa.append(
    el('h2', {}, 'Importar PGN'),
    botao('Escolher ficheiro', '', () =>
      pedirFicheiro('.pgn,.txt,text/plain,application/x-chess-pgn', (conteudo, ficheiro) => {
        texto.value = conteudo;
        nome.placeholder = nomeDoPgn(conteudo) ?? ficheiro.replace(/\.\w+$/, '');
        erro.hidden = true;
      }),
    ),
    el('label', {}, 'Ou cola aqui o texto', texto),
    el('label', {}, 'Lado que treinas', lado),
    el('label', {}, 'Nome (opcional)', nome),
    erro,
    el(
      'div',
      { className: 'botoes' },
      botao('Cancelar', '', () => caixa.close()),
      botao('Importar', 'principal', () => void importar()),
    ),
  );

  let aviso: string | null = null;

  async function importar(): Promise<void> {
    erro.hidden = true;
    try {
      const pgn = texto.value.trim();
      if (!pgn) throw new Error('Escolhe um ficheiro ou cola o texto do PGN.');
      const doFicheiro = nome.placeholder.startsWith('O nome') ? undefined : nome.placeholder;
      let escolhido = (nome.value.trim() || nomeDoPgn(pgn) || doFicheiro || 'PGN importado').slice(0, MAX_NOME);
      if (pedido.reservados.has(escolhido)) escolhido += ' (importada)';
      const cor = (lado.value || undefined) as Cor | undefined;

      const { linhas, ignorados } = lerImportado(pgn, escolhido, cor);
      if (
        pedido.existe(escolhido) &&
        !(await perguntar(`Já tens "${escolhido}". Queres trocá-la por esta?`, 'Trocar'))
      ) {
        return;
      }
      if (!pedido.guardar({ nome: escolhido, pgn, ...(cor && { cor }) })) {
        throw new Error('Não há espaço neste navegador para guardar este PGN.');
      }
      aviso = `Importei "${escolhido}": ${linhas.length === 1 ? '1 linha' : `${linhas.length} linhas`}.`;
      if (ignorados.length > 0) aviso += ` Ficou de fora: ${ignorados.slice(0, 5).join(' ')}`;
      caixa.close();
    } catch (e) {
      erro.textContent =
        e instanceof FaltaOLado
          ? 'Este PGN não diz de que lado treinas. Escolhe brancas ou pretas.'
          : e instanceof Error
            ? e.message
            : String(e);
      erro.hidden = false;
      erro.scrollIntoView({ block: 'nearest' });
    }
  }

  document.body.append(caixa);
  caixa.showModal();
  return new Promise((resolve) =>
    caixa.addEventListener('close', () => {
      caixa.remove();
      resolve(aviso);
    }),
  );
}

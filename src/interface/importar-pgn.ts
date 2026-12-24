import type { Importada } from '../progresso/dados.ts';
import type { Cor } from '../regras/jogo.ts';
import { FaltaOLado, lerImportado, nomeDoPgn } from '../repertorio/pgn.ts';
import { el } from './dom.ts';
import { pedirFicheiro } from './ficheiros.ts';
import { formulario } from './formulario.ts';
import { perguntar } from './pergunta.ts';

export interface PedidoDeImportacao {
  /** Nomes das aberturas da app, que não podem ser trocadas. */
  reservados: ReadonlySet<string>;
  existe(nome: string): boolean;
  /** Devolve false se não houver espaço. */
  guardar(nova: Importada): boolean;
}

const MAX_NOME = 60;

/** Onde se cola o PGN, e o botão que o vai buscar a um ficheiro. */
export function campoDoPgn(exemplo: string, aoLer: (pgn: string, ficheiro: string) => void = () => {}) {
  const texto = el('textarea', { spellcheck: false, placeholder: exemplo });
  const escolher = () =>
    pedirFicheiro('.pgn,.txt,text/plain,application/x-chess-pgn', (conteudo, ficheiro) => {
      texto.value = conteudo;
      aoLer(conteudo, ficheiro);
    });
  return {
    campos: [
      el('button', { type: 'button', onclick: escolher }, 'Escolher ficheiro'),
      el('label', {}, 'Ou cola aqui o texto', texto),
    ],
    ler(): string {
      const pgn = texto.value.trim();
      if (!pgn) throw new Error('Escolhe um ficheiro ou cola o texto do PGN.');
      return pgn;
    },
  };
}

export const escolhaDoLado = (semEscolha: string): HTMLSelectElement =>
  el(
    'select',
    {},
    el('option', { value: '' }, semEscolha),
    el('option', { value: 'brancas' }, 'Brancas'),
    el('option', { value: 'pretas' }, 'Pretas'),
  );

/** Abre o formulário. Devolve o aviso a mostrar no fim, ou null se o utilizador desistir. */
export function importarPgn(pedido: PedidoDeImportacao): Promise<string | null> {
  const nome = el('input', { type: 'text', maxLength: MAX_NOME, placeholder: 'O nome que está no PGN' });
  const lado = escolhaDoLado('O que o PGN disser');
  const texto = campoDoPgn('1. e4 c6 2. d4 d5 …', (conteudo, ficheiro) => {
    nome.placeholder = nomeDoPgn(conteudo) ?? ficheiro.replace(/\.\w+$/, '');
  });

  async function importar(): Promise<string | null> {
    const pgn = texto.ler();
    const doFicheiro = nome.placeholder.startsWith('O nome') ? undefined : nome.placeholder;
    let escolhido = (nome.value.trim() || nomeDoPgn(pgn) || doFicheiro || 'PGN importado').slice(0, MAX_NOME);
    if (pedido.reservados.has(escolhido)) escolhido += ' (importada)';
    const cor = (lado.value || undefined) as Cor | undefined;

    const { linhas, ignorados } = ler(pgn, escolhido, cor);
    if (
      pedido.existe(escolhido) &&
      !(await perguntar(`Já tens "${escolhido}". Queres trocá-la por esta?`, 'Trocar'))
    ) {
      return null;
    }
    if (!pedido.guardar({ nome: escolhido, pgn, ...(cor && { cor }) })) {
      throw new Error('Não há espaço neste navegador para guardar este PGN.');
    }
    const aviso = `Importei "${escolhido}": ${linhas.length === 1 ? '1 linha' : `${linhas.length} linhas`}.`;
    return ignorados.length > 0 ? `${aviso} Ficou de fora: ${ignorados.slice(0, 5).join(' ')}` : aviso;
  }

  return formulario({
    titulo: 'Importar PGN',
    campos: [...texto.campos, el('label', {}, 'Lado que treinas', lado), el('label', {}, 'Nome (opcional)', nome)],
    enviar: 'Importar',
    aoEnviar: importar,
  });
}

function ler(...pedido: Parameters<typeof lerImportado>): ReturnType<typeof lerImportado> {
  try {
    return lerImportado(...pedido);
  } catch (erro) {
    if (!(erro instanceof FaltaOLado)) throw erro;
    throw new Error('Este PGN não diz de que lado treinas. Escolhe brancas ou pretas.', { cause: erro });
  }
}

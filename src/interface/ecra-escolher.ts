import type { Cor } from '../regras/jogo.ts';
import type { Nivel } from '../niveis/niveis.ts';
import type { AberturaNoNivel } from '../niveis/vista.ts';
import { OUTRAS_RESPOSTAS } from '../treino/ativas.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { plural } from './cartoes.ts';
import { el } from './dom.ts';
import { interruptor } from './interruptor.ts';
import type { Ecra } from './navegacao.ts';

/** Para que serve cada uma, em poucas palavras. */
const PARA_QUE: ReadonlyMap<string, string> = new Map([
  ['Caro-Kann', 'Contra 1.e4. Respondes 1...c6.'],
  ['Sistema London', 'Abres com 1.d4 e pões o bispo em f4.'],
  ['Slav Defense', 'Contra 1.d4. Respondes com ...d5 e ...c6.'],
  ['Danish Gambit', 'Depois de 1.e4 e5. Dás dois peões para atacar.'],
  ["King's Gambit", 'Depois de 1.e4 e5. Dás o peão de f4 para atacar.'],
  ['Smith-Morra Gambit', 'Depois de 1.e4 c5. Dás um peão para atacar.'],
  ['French Defense', 'Contra 1.e4. Respondes 1...e6.'],
  [OUTRAS_RESPOSTAS, 'Contra 1...d5, 1...e6, 1...c6, 1...d6 e 1...Cc6.'],
]);

export interface PedidoDeEscolher {
  aberturas: readonly AberturaNoNivel[];
  ativas: readonly AberturaNoNivel[];
  /** O teu. */
  nivel: Nivel;
  aoLigar(nome: string, ligada: boolean): void;
  aoVoltar(): void;
}

/** Escolher que aberturas entram no treino de hoje e em "tudo misturado". */
export function ecraEscolher({ aberturas, ativas, nivel: teu, aoLigar, aoVoltar }: PedidoDeEscolher): Ecra {
  const ligadas = new Set(ativas.map((a) => a.nome));

  const grupo = (titulo: string, cor: Cor) => {
    const deste = aberturas.filter((a) => a.linhas[0]!.cor === cor);
    if (deste.length === 0) return [];
    return [
      el('h2', { className: 'grupo' }, titulo),
      el(
        'div',
        { className: 'itens' },
        ...deste.map(({ nome, linhas, importada, nivel }) =>
          interruptor({
            nome,
            nota: `${PARA_QUE.get(nome) ?? (importada === undefined ? '' : 'Foste tu que a importaste.')} ${plural(linhas.length)}${nivel > teu ? `, do nível ${nivel} para cima` : ''}.`,
            desenho: el('span', { className: `peao ${cor}` }),
            ligado: ligadas.has(nome),
            preso: ligadas.has(nome) && ligadas.size === 1,
            aoMudar: (ligada) => aoLigar(nome, ligada),
          }),
        ),
      ),
    ];
  };

  return {
    elemento: el(
      'main',
      { className: 'inicio largo' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'As minhas aberturas')),
      el(
        'p',
        { className: 'lado' },
        'As ligadas entram no treino de hoje e em "tudo misturado". Desligar não apaga o teu progresso.',
      ),
      ...grupo('De brancas', 'brancas'),
      ...grupo('De pretas', 'pretas'),
      ligadas.size === 1 && el('p', { className: 'nota' }, 'Tem de ficar pelo menos uma ligada.'),
    ),
  };
}

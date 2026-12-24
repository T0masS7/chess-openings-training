import { jogoDaSequencia } from '../explicar/sequencia.ts';
import type { PartidaGuardada } from '../partidas/partida-guardada.ts';
import { errosDele, umaSerie, type ErroDele } from '../praticar/castigar.ts';
import { carregarPuzzles } from '../puzzles/base.ts';
import { PERTO } from '../puzzles/escolha.ts';
import { chaveDaPosicao } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import { ecraPosicoes, type Desafio } from './ecra-posicoes.ts';
import type { Ecra } from './navegacao.ts';
import { palco } from './palco.ts';
import type { Sons } from './sons.ts';

/** Chega para haver sempre erros dele, e as mais antigas já dizem pouco. */
const PARTIDAS_RECENTES = 30;
/** Fica fora do ecrã, para não repetir as posições se jogares várias séries. */
const jaSairam = new Set<string>();

interface Pedido {
  partidas: readonly PartidaGuardada[];
  /** O teu nível nos puzzles. */
  nivel: number;
  sons: Sons;
  aoVoltar(): void;
  /** Recebe o resultado, para mostrar na página a que se volta. */
  aoAcabar(resultado: string): void;
}

function desafioDe({ antes, fen, cor, castigo, minha }: ErroDele): Desafio {
  const san = notacaoPortuguesa(jogoDaSequencia(antes.fen, [antes.jogada]).historico[0]?.san ?? antes.jogada);
  return {
    antes,
    fen,
    castigo,
    classe: 'erro',
    explicaADele: true,
    pergunta: `Ele jogou ${san}, e foi um erro. Castiga-o.`,
    nota: `${minha ? 'É de uma partida tua. ' : ''}Jogas de ${cor}. O que ficou atacado, ou sem defesa?`,
    seCaires: '',
  };
}

/** "Castiga o erro": o adversário acabou de errar, e tu aproveitas. */
export function ecraCastigar({ partidas, nivel, ...pedido }: Pedido): Ecra {
  const { elemento, trocar, fechar } = palco();

  async function abrir(): Promise<void> {
    await trocar(() => aviso('A abrir…', pedido.aoVoltar));
    // Sem os puzzles, ainda há as tuas partidas.
    const puzzles = await carregarPuzzles(nivel - PERTO, nivel + PERTO).catch(() => []);
    const minhas = partidas.filter((p) => p.analise).slice(0, PARTIDAS_RECENTES).flatMap(errosDele);
    const serie = umaSerie(minhas, puzzles, jaSairam);
    for (const { fen } of serie) jaSairam.add(fen);
    await trocar(() =>
      serie.length > 0
        ? umaRonda(serie, pedido)
        : aviso('Não consegui abrir as posições. Da primeira vez, é preciso internet.', pedido.aoVoltar),
    );
  }

  return { elemento, iniciar: () => void abrir(), fechar };
}

const aviso = (texto: string, aoVoltar: () => void): Ecra => ({
  elemento: el(
    'main',
    { className: 'inicio' },
    el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'Castiga o erro')),
    el('p', { className: 'lado', role: 'status' }, texto),
  ),
});

function umaRonda(serie: readonly ErroDele[], { aoAcabar, ...pedido }: Omit<Pedido, 'partidas' | 'nivel'>): Ecra {
  const solucoes = new Set(serie.map(({ fen, castigo }) => `${chaveDaPosicao(fen)} ${castigo[0]}`));
  return ecraPosicoes({
    ...pedido,
    titulo: 'Castiga o erro',
    desafios: serie.map(desafioDe),
    aceita: (qual, uci) => solucoes.has(`${qual} ${uci}`),
    aoAcabar: (certos) => aoAcabar(`Castigaste ${certos} de ${serie.length} à primeira.`),
  });
}

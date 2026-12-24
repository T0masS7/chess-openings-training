/**
 * A mesa de jogo sozinha, com uma partida inventada de 150 jogadas. Serve para medir a fluidez (ver ensaiar-fluidez.ts):
 * o mesmo ficheiro corre com o código de agora e com o de uma versão antiga.
 */
import '../../src/interface/estilo.css';
import { botao, mesaDeJogo } from '../../src/interface/mesa.ts';
import { Preferencias } from '../../src/interface/preferencias.ts';
import type { Sons } from '../../src/interface/sons.ts';
import { Jogo } from '../../src/regras/jogo.ts';
import { teoriaLivre } from '../../src/treino/teoria.ts';
import { Avaliacoes } from '../../src/vantagem/avaliacoes.ts';
import type { Classe } from '../../src/vantagem/classe.ts';

const MEIAS_JOGADAS = 300;

/** Números ao acaso, mas sempre os mesmos. */
function sorteio(semente: number): () => number {
  let s = semente;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

/** Uma partida legal, sem comer quase nada, para chegar à jogada 150. */
function partidaComprida(): string[] {
  const sorte = sorteio(7);
  const jogo = new Jogo();
  const lances: string[] = [];
  while (lances.length < MEIAS_JOGADAS) {
    const { possiveis } = jogo;
    const calmas = possiveis.filter((l) => !l.captura && !l.promocao && l.peca !== 'p' && !/[+#]$/.test(l.san));
    const peoes = possiveis.filter((l) => l.peca === 'p' && !l.captura && !l.promocao);
    const quais = lances.length % 23 < 2 && peoes.length > 0 ? peoes : calmas.length > 0 ? calmas : possiveis;
    // Com repetições ou sem saída, tenta outra.
    for (const l of [...quais, ...possiveis].slice(Math.floor(sorte() * quais.length))) {
      jogo.jogarUci(l.uci);
      if (!jogo.fim) {
        lances.push(l.uci);
        break;
      }
      jogo.desfazer();
    }
  }
  return lances;
}

const lances = partidaComprida();
const jogo = new Jogo();
const avaliacoes = new Avaliacoes();
let acabou = false;

function preparar(n: number, noFim: boolean): void {
  const sorte = sorteio(11);
  for (const uci of lances.slice(0, n)) jogo.jogarUci(uci);
  // Já se sabe quanto vale tudo: aqui mede-se o que a página faz, e não o motor.
  const inteira = new Jogo();
  for (const uci of lances) inteira.jogarUci(uci);
  inteira.chaves.forEach((chave, i) => avaliacoes.guardar(chave, { pontos: Math.round(400 * Math.sin(i / 9) + 250 * (sorte() - 0.5)) }));
  acabou = noFim;
  mesa.iniciar();
  mesa.dizer('É a tua vez.');
  mesa.atualizar();
}

const TIPOS: readonly Classe[] = ['imprecisa', 'erro', 'erro-grave', 'oportunidade'];
const icones = new Map(lances.flatMap((_, i) => (i % 6 === 5 ? [[i, TIPOS[(i / 6) & 3]!] as const] : [])));

const mesa = mesaDeJogo({
  teoria: teoriaLivre(new Map(), 'brancas'),
  preferencias: new Preferencias({ ler: () => null, gravar: () => {} }),
  sons: { tocar: () => {} } as unknown as Sons,
  avaliacoes,
  agora: () => ({ jogo, podeMover: !acabou, acabou }),
  aoMover: () => {},
  aoVoltar: () => {},
  // A 7.2 não conhece este campo, e ignora-o.
  ...{ icones: () => (acabou ? icones : new Map()) },
});

document.querySelector('#app')!.append(mesa.montar({ botoes: [botao('Pista', () => {}), mesa.botaoDesenhar, botao('Início', () => {})] }));

/** O que um ecrã de partida faz a cada jogada. */
function juntar(): void {
  const { chave } = jogo;
  const lance = jogo.jogarUci(lances[jogo.historico.length]!)!;
  mesa.soar(lance);
  mesa.limparPista();
  mesa.atualizar();
  mesa.chamar(`${chave.length} ${jogo.fim ? '' : 'Partida'}`);
  mesa.dizer(`O bot jogou ${lance.san}. É a tua vez.`);
  mesa.mostrarVantagem();
}

Object.assign(window, { bancada: { preparar, juntar } });

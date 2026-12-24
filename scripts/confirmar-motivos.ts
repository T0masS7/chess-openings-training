/**
 * Confirma as frases que os temas do Lichess não chegam para provar: cravada, peça sem defesa e material.
 * Vê duas coisas sem usar as regras da app: o que a frase diz está no tabuleiro? E o Stockfish, a pensar mais
 * fundo, ganha mesmo esse material?
 * Uso: npm run confirmar-motivos -- puzzles.csv [quantos de cada]     (cada linha: posição, lances, rating, temas)
 */
import { readFileSync } from 'node:fs';
import { motivoDe, type Motivo, type TipoDeMotivo } from '../src/explicar/motivo.ts';
import { Motor } from '../src/motor/motor.ts';
import { Jogo, type Peca } from '../src/regras/jogo.ts';
import { ganhoAoComer, VALOR } from '../src/regras/perigo.ts';
import { ligacaoNode } from './ligacao-node.ts';

const A_CONFIRMAR: readonly TipoDeMotivo[] = ['cravada', 'peca-solta', 'material'];
const [ficheiro, pedidos = '120'] = process.argv.slice(2);
if (!ficheiro) throw new Error('Falta o ficheiro com os puzzles.');

interface Caso {
  fen: string;
  trocada?: Peca;
}
const casos: Caso[] = readFileSync(ficheiro, 'utf8')
  .split('\n')
  .flatMap((linha) => {
    const [fen, lances, , temas = ''] = linha.split(',');
    // Os mates já estão provados à parte.
    if (!fen || !lances || /\bmate/.test(temas)) return [];
    const jogo = new Jogo(fen);
    const dele = lances.split(' ')[0]!;
    const trocada = jogo.possiveis.find((l) => l.uci === dele)?.captura;
    jogo.jogarUci(dele);
    return [{ fen: jogo.fen, ...(trocada && { trocada }) }];
  });

/** Quantos peões vale o que se ganhou numa sequência, contado peça a peça no fim. */
function ganhoReal(fen: string, sequencia: readonly string[], trocada?: Peca): number {
  const jogo = new Jogo(fen);
  const eu = fen.split(' ')[1]!;
  const soma = (f: string) =>
    [...f.split(' ')[0]!].reduce((total, letra) => {
      const vale = VALOR[letra.toLowerCase() as Peca] ?? 0;
      return total + ((letra === letra.toUpperCase()) === (eu === 'w') ? vale : -vale);
    }, 0);
  let ultima = null;
  for (const uci of sequencia) ultima = jogo.jogarUci(uci) ?? ultima;
  const minhaVez = jogo.fen.split(' ')[1] === eu;
  const porAcabar = ultima ? Math.max(0, ganhoAoComer(jogo.fen, ultima.para)) * (minhaVez ? 1 : -1) : 0;
  return soma(jogo.fen) - soma(fen) + porAcabar - (trocada ? VALOR[trocada] : 0);
}

/** O que a frase diz está mesmo no tabuleiro? */
function estaNoTabuleiro({ tipo, frase }: Motivo, fen: string, uci: string): boolean {
  const jogo = new Jogo(fen);
  jogo.jogarUci(uci);
  if (tipo === 'peca-solta') return !jogo.possiveis.some((l) => l.para === uci.slice(2, 4));
  if (tipo !== 'cravada') return true;
  const presa = /(?:crava|ataca) \S+ \S+ de (\w\d)/.exec(frase)?.[1];
  if (!presa) return false;
  // Tira-se a peça presa: a de trás tem de ficar atacada.
  const linhas = jogo.fen.split(' ')[0]!.split('/').map((l) => [...l.replace(/\d/g, (n) => '1'.repeat(Number(n)))]);
  linhas[8 - Number(presa[1])]![presa.charCodeAt(0) - 97] = '1';
  const resto = jogo.fen.split(' ').slice(1);
  const semEla = `${linhas.map((l) => l.join('').replace(/1+/g, (u) => String(u.length))).join('/')} ${resto.join(' ')}`;
  if (/o rei fica em xeque/.test(frase)) return new Jogo(semEla).emXeque;
  const atras = /, \S+ \S+ de (\w\d) fica/.exec(frase)?.[1];
  const outroLado = semEla.replace(/ ([wb]) (\S+) \S+/, (_, c: string, r: string) => ` ${c === 'w' ? 'b' : 'w'} ${r} -`);
  return new Jogo(outroLado).possiveis.some((l) => l.para === atras);
}

const contas = new Map(A_CONFIRMAR.map((t) => [t, { vistos: 0, tabuleiro: 0, ganha: 0, certo: 0 }]));
const cheio = (t: TipoDeMotivo) => (contas.get(t)?.vistos ?? Infinity) >= Number(pedidos);
let proximo = 0;
await Promise.all(
  Array.from({ length: 3 }, async () => {
    const motor = new Motor(ligacaoNode());
    for (let caso = casos[proximo++]; caso && !A_CONFIRMAR.every(cheio); caso = casos[proximo++]) {
      // A mesma sequência que a app mostraria.
      const [melhor] = await motor.analisar({ fen: caso.fen, profundidade: 12, tempoMs: 300 });
      const sequencia = melhor?.variante.slice(0, 6) ?? [];
      const motivo = motivoDe(caso.fen, sequencia, { trocada: caso.trocada });
      if (!motivo || !A_CONFIRMAR.includes(motivo.tipo) || cheio(motivo.tipo)) continue;
      const conta = contas.get(motivo.tipo)!;
      conta.vistos++;
      const [fundo] = await motor.analisar({
        ...{ fen: new Jogo(caso.fen).percurso.fen, lances: [sequencia[0]!], profundidade: 18, tempoMs: 2500, limpar: true },
      });
      const ganho = ganhoReal(caso.fen, [sequencia[0]!, ...(fundo?.variante.slice(0, 11) ?? [])], caso.trocada);
      const dito = /pelo menos um peão/.test(motivo.frase) ? 1 : 2;
      const tabuleiro = estaNoTabuleiro(motivo, caso.fen, sequencia[0]!);
      const ganha = ganho >= dito;
      if (tabuleiro) conta.tabuleiro++;
      if (ganha) conta.ganha++;
      if (tabuleiro && ganha) conta.certo++;
      else console.log(`${motivo.tipo} | ${caso.fen} | ${sequencia.join(' ')} | ${motivo.frase} | ganho ${ganho}, tabuleiro ${tabuleiro}`);
    }
    motor.fechar();
  }),
);
for (const [tipo, { vistos, tabuleiro, ganha, certo }] of contas) {
  const parte = (n: number) => `${((100 * n) / Math.max(1, vistos)).toFixed(1)}%`;
  console.log(`${tipo}: ${vistos} casos. No tabuleiro ${parte(tabuleiro)}, ganha o material ${parte(ganha)}, as duas ${parte(certo)}.`);
}

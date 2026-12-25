import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Caminho, castigaOsTeusErros, jogoDaLinha } from '../src/praticar/contra-abertura.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { organizar, type Abertura } from '../src/repertorio/catalogo.ts';
import { ultimoNome } from '../src/repertorio/nomes.ts';
import { lerAbertura, lerImportado } from '../src/repertorio/pgn.ts';
import { posicoes } from '../src/repertorio/tipos.ts';
import { Avaliacoes } from '../src/vantagem/avaliacoes.ts';
import { eBoa, efeitoDe } from '../src/vantagem/efeito.ts';
import { doLado } from '../src/vantagem/vantagem.ts';

const pasta = new URL('../aberturas/', import.meta.url);
const aberturas = organizar(readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f)));
const chamada = (nome: string) => aberturas.find((a) => a.nome === nome)!;
const todas = aberturas.flatMap((abertura) => abertura.linhas.map((linha) => ({ abertura, linha, nome: `${abertura.nome}: ${linha.variante}: ${linha.nome}` })));
const partida = (texto: string) => {
  const jogo = new Jogo();
  for (const san of texto.split(' ')) expect(jogo.jogarSan(san), san).not.toBeNull();
  return jogo;
};
/** Passam pelas jogadas todas de 310 linhas: num computador lento, 5 segundos podiam não chegar. */
const DEMORA = 30_000;

describe('"Desde a primeira jogada"', () => {
  type Alvo = ConstructorParameters<typeof Caminho>[0];
  /** O que servia, ou null se não houve aviso. */
  const avisos = (alvo: Alvo, texto: string, comMais: Abertura[] = []) =>
    new Caminho(alvo, [...aberturas, ...comMais]).fechado(partida(texto))?.map((j) => j.san) ?? null;
  const contra = (nome: string, variante?: string): Alvo => ({ abertura: chamada(nome), variante });

  it('avisa quando a tua jogada impede a abertura', () => {
    expect(avisos(contra('Caro-Kann'), 'd4')).toEqual(['e4']);
    expect(avisos(contra('Italian Game'), 'e4 c5')).toEqual(['e5']);
    expect(avisos(contra('Italian Game'), 'e4 e5')).toBeNull();
    // A resposta mais comum, e a que leva a outras aberturas.
    expect(avisos(contra('2.Cf3: outras respostas'), 'e4 e5 Nf3 Nc6')).toContain('d6');
  });

  it('depois de lá chegarem, sair já é contigo', () => {
    expect(avisos(contra('Caro-Kann'), 'e4 c6 a3')).toBeNull();
    expect(avisos(contra('Italian Game'), 'e4 e5 Nf3 Nc6 Bc4 a6')).toBeNull();
    expect(avisos(contra('Slav Defense'), 'd4 d5 a3')).toBeNull();
  });

  it('se escolheste uma variante, avisa até chegares a ela', () => {
    expect(avisos(contra('Caro-Kann', 'Advance Variation'), 'e4 c6 a3')).toEqual(['d4']);
    expect(avisos(contra('Caro-Kann', 'Advance Variation'), 'e4 c6 d4 d5 exd5')).toEqual(['e5']);
    expect(avisos(contra('Caro-Kann', 'Advance Variation'), 'e4 c6 d4 d5 e5 Bf5 a3')).toBeNull();
    expect(avisos(contra('Sicilian Defense', 'Najdorf Variation (5...a6)'), 'e4 c5 Nf3 d6 Bb5+')).toEqual(['d4']);
    expect(avisos(contra('Scandinavian Defense', 'Linha principal: 3.Cc3 Da5'), 'e4 d5 exd5 Qxd5 d4')).toEqual(['Nc3']);
  });

  it('também avisa se a variante tiver quase todas as linhas da abertura', () => {
    expect(avisos(contra('Four Knights Game', 'Spanish Variation (4.Bb5)'), 'e4 c5')).toEqual(['e5']);
    expect(avisos(contra('Grünfeld Defense', 'Exchange Variation (4.cxd5)'), 'd4 Nf6 Bf4')).toEqual(['c4']);
    expect(avisos(contra('Grünfeld Defense', 'Exchange Variation (4.cxd5)'), 'd4 Nf6 c4 g6 Nc3 d5 Nf3')).toEqual(['cxd5']);
    expect(avisos(contra('Catalan Opening', 'Open Catalan (tomam em c4)'), 'd4 d5')).toEqual(['Nf6']);
  });

  it('se só lá chegavas com uma jogada fraca, avisa sem a aconselhar', () => {
    expect(avisos(contra('Scandinavian Defense', 'Tennison Gambit (2.Cf3)'), 'e4 d5 exd5')).toEqual([]);
    expect(avisos(contra("King's Gambit", 'Contra 2...Dh4+'), 'e4 e5 f4 exf4')).toEqual([]);
  });

  it('não avisa se ainda se lá chega por outra ordem, e avisa quando deixar de dar', () => {
    const london = contra('Sistema London', 'Contra ...d5');
    expect(avisos(london, 'd4 Nf6')).toBeNull();
    expect(avisos(london, 'd4 Nf6 Bf4 d5')).toBeNull();
    expect(avisos(london, 'd4 Nf6 Bf4 a6')).toContain('d5');
    expect(avisos(contra('Slav Defense', 'Contra 2.Cf3'), 'Nf3')).toBeNull();
    expect(avisos(contra('Slav Defense', 'Contra 2.Cf3'), 'Nf3 d5 g3')).toBeNull();
  });

  it('só avisa da jogada que saiu, e não das seguintes', () => {
    expect(avisos(contra('Caro-Kann'), 'd4 d5 c4')).toBeNull();
    expect(avisos(contra('Caro-Kann'), 'd4 c6 c4')).toBeNull();
  });

  it('uma importada parecida com uma da app não muda os avisos', () => {
    const importada = (texto: string): Abertura => {
      const nome = 'French Defense (tua)';
      return { ...organizar(lerImportado(`[Event "Uma"]\n\n${texto} *`, nome, 'pretas').linhas)[0]!, importada: nome };
    };
    const tua = importada('1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Bd7');
    expect(avisos(contra('French Defense'), 'e4 e6 a3', [tua])).toBeNull();
    // Na importada só conta o que lá está: com uma linha, o começo dela.
    expect(avisos({ abertura: tua }, 'd4', [tua])).toEqual(['e4']);
    expect(avisos({ abertura: tua }, 'e4 e6 a3', [tua])).toEqual(['d4']);
    expect(avisos({ abertura: tua }, 'e4 e6 d4 d5 e5 c5 a3', [tua])).toBeNull();
  });

  it('em todas as variantes, ir parar a outra avisa, a não ser que já lá tenham chegado ou ainda se lá chegue', () => {
    const contas = { avisos: 0, calados: 0 };
    for (const abertura of aberturas) {
      /** As jogadas de cada lado que as linhas da abertura têm nesta posição. */
      const jogadas = (chave: string, cor: string) => [...new Set(abertura.linhas.flatMap((l) => l.jogadas.filter((j) => j.chave === chave && j.cor === cor).map((j) => j.uci)))];
      for (const { nome: variante, linhas } of abertura.variantes) {
        if (variante === 'Armadilhas' || castigaOsTeusErros(variante)) continue;
        const delas = new Set(linhas.flatMap(posicoes));
        const deOutras = new Set(abertura.linhas.filter((l) => l.variante !== variante && l.variante !== 'Armadilhas' && !castigaOsTeusErros(l.variante)).flatMap(posicoes));
        const eDaVariante = (chave: string) => (delas.has(chave) && !deOutras.has(chave)) || linhas.some((l) => l.final === chave) || (ultimoNome([chave])?.nome.endsWith(variante) ?? false);
        const caminho = new Caminho({ abertura, variante }, aberturas);
        const vistas = new Set<string>();
        for (const linha of linhas) {
          const jogo = new Jogo();
          for (const { cor, chave, uci } of linha.jogadas) {
            const desvios = cor === linha.cor || vistas.has(chave) ? [] : jogadas(chave, cor);
            vistas.add(chave);
            for (const desvio of desvios) {
              jogo.jogarUci(desvio);
              const nome = `${abertura.nome}: ${variante}: ${jogo.historico.map((l) => l.san).join(' ')}`;
              if (delas.has(jogo.chave)) expect(caminho.fechado(jogo), nome).toBeNull();
              else if (deOutras.has(jogo.chave)) {
                // O bot responde com a abertura, e tu voltas ao que escolheste.
                const aindaChega = jogadas(jogo.chave, linha.cor).every((resposta) => {
                  jogo.jogarUci(resposta);
                  const chega = [...jogo.seguintes.keys()].some((c) => delas.has(c));
                  jogo.desfazer();
                  return chega;
                });
                const jaChegou = jogo.chaves.slice(0, -1).some(eDaVariante);
                contas[jaChegou || aindaChega ? 'calados' : 'avisos']++;
                expect(caminho.fechado(jogo) === null, nome).toBe(jaChegou || aindaChega);
              }
              jogo.desfazer();
            }
            jogo.jogarUci(uci);
          }
        }
      }
    }
    expect(contas.avisos).toBeGreaterThan(150);
    expect(contas.calados).toBeGreaterThan(50);
  }, DEMORA);

  it('escapar a uma armadilha, ou não fazer o erro, nunca dá aviso: dizia-te onde ela está', () => {
    const avaliacoes = new Avaliacoes();
    let vezes = 0;
    for (const { abertura, linha, nome } of todas) {
      if (!linha.queda && !castigaOsTeusErros(linha.variante)) continue;
      const pontos = [new Jogo().chave, ...posicoes(linha)].map((c) => avaliacoes.ler(c)!.pontos);
      const erro = linha.jogadas.findIndex(({ cor }, i) => cor !== linha.cor && !eBoa(efeitoDe(doLado(pontos[i]!, cor), doLado(pontos[i + 1]!, cor))));
      const n = linha.queda?.n ?? erro;
      if (n < 0) continue;
      const jogo = jogoDaLinha(linha, n);
      for (const escolhida of [undefined, linha]) {
        const caminho = new Caminho({ abertura, variante: linha.variante, linha: escolhida }, aberturas);
        for (const { uci } of jogo.possiveis) {
          jogo.jogarUci(uci);
          expect(caminho.fechado(jogo), `${nome}: ${uci}`).toBeNull();
          jogo.desfazer();
          vezes++;
        }
      }
    }
    expect(vezes).toBeGreaterThan(1000);
  }, DEMORA);

  it('seguir qualquer das 310 linhas nunca dá aviso', () => {
    for (const { abertura, linha, nome } of todas) {
      for (const alvo of [{ abertura }, { abertura, variante: linha.variante }, { abertura, variante: linha.variante, linha }]) {
        const caminho = new Caminho(alvo, aberturas);
        const jogo = new Jogo();
        for (const { uci } of linha.jogadas) {
          jogo.jogarUci(uci);
          expect(caminho.fechado(jogo), nome).toBeNull();
        }
      }
    }
  });

  it('nunca aconselha um erro', () => {
    const avaliacoes = new Avaliacoes();
    for (const { abertura, linha, nome } of todas) {
      const caminho = new Caminho({ abertura, variante: linha.variante, linha }, aberturas);
      const jogo = new Jogo();
      const valor = (cor: 'brancas' | 'pretas') => doLado(avaliacoes.ler(jogo.chave)!.pontos, cor);
      for (const { cor, uci } of linha.jogadas) {
        const outra = cor !== linha.cor && jogo.possiveis.find((l) => l.uci !== uci);
        if (outra) {
          const antes = valor(cor);
          jogo.jogarUci(outra.uci);
          const conselhos = caminho.fechado(jogo);
          jogo.desfazer();
          for (const { uci: certa } of conselhos ?? []) {
            jogo.jogarUci(certa);
            expect(['erro', 'erro-grave'], `${nome}: ${certa}`).not.toContain(efeitoDe(antes, valor(cor)));
            jogo.desfazer();
          }
        }
        jogo.jogarUci(uci);
      }
    }
  }, DEMORA);
});

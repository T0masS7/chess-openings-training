import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  armadilhasVistas,
  asQueTeAparecem,
  BotDaAbertura,
  Caminho,
  castigaOsTeusErros,
  comecoNaVariante,
  jogoDaLinha,
  ladoDoBot,
  linhaParaTreinar,
  nomeSemSurpresas,
  outraVariante,
  outroLado,
  percursoContra,
  sortearLinha,
  surpresa,
} from '../src/praticar/contra-abertura.ts';
import { anotarContra, codigoDaAbertura, dizerRegisto, registoContra } from '../src/praticar/contra-registo.ts';
import { lerRecordes, juntarRecordes } from '../src/progresso/recordes.ts';
import { Progresso } from '../src/progresso/progresso.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { organizar, type Abertura } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { posicoes, type Linha } from '../src/repertorio/tipos.ts';
import { Avaliacoes } from '../src/vantagem/avaliacoes.ts';
import { eBoa, efeitoDe } from '../src/vantagem/efeito.ts';
import { doLado } from '../src/vantagem/vantagem.ts';

const pasta = new URL('../aberturas/', import.meta.url);
const aberturas = organizar(readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f)));
const chamada = (nome: string) => aberturas.find((a) => a.nome === nome)!;
const todas = aberturas.flatMap((abertura) => abertura.linhas.map((linha) => ({ abertura, linha, nome: `${abertura.nome}: ${linha.variante}: ${linha.nome}` })));
const doBot = ({ jogadas, cor }: Linha, n: number) => jogadas.slice(n).filter((j) => j.cor === cor).length;
const partida = (texto: string) => {
  const jogo = new Jogo();
  for (const san of texto.split(' ')) expect(jogo.jogarSan(san), san).not.toBeNull();
  return jogo;
};
const uciDe = (texto: string) => partida(texto).historico.map((l) => l.uci).join(' ');
/** Passam pelas jogadas todas de 310 linhas: num computador lento, 5 segundos podiam não chegar. */
const DEMORA = 30_000;
const progresso = () => new Progresso({ ler: () => null, gravar: () => {} });

it('são todas as linhas da app', () => {
  expect([aberturas.length, todas.length]).toEqual([20, 310]);
});

describe('"Já na variante"', () => {
  it('nas 310, o bot tem pelo menos 2 jogadas da linha por fazer', () => {
    for (const { abertura, linha, nome } of todas) expect(doBot(linha, comecoNaVariante(linha, abertura)), nome).toBeGreaterThanOrEqual(2);
  });

  it('começa na primeira posição só da variante, a não ser que tenha de recuar', () => {
    const recuaram = { semPosicaoSoDela: [] as string[], comUmaSoPorFazer: 0 };
    for (const { abertura, linha, nome } of todas) {
      const deOutras = new Set(abertura.linhas.filter((l) => l.variante !== linha.variante).flatMap(posicoes));
      const marca = posicoes(linha).findIndex((c) => !deOutras.has(c)) + 1;
      const n = comecoNaVariante(linha, abertura);
      if (marca === 0) recuaram.semPosicaoSoDela.push(`${abertura.nome}: ${linha.variante}`);
      else {
        expect(n, nome).toBeLessThanOrEqual(marca);
        if (doBot(linha, marca) < 2) recuaram.comUmaSoPorFazer++;
        else if (!linha.queda && !castigaOsTeusErros(linha.variante)) expect(n, nome).toBe(marca);
      }
    }
    expect(recuaram.semPosicaoSoDela.sort()).toEqual([
      ...['Caro-Kann: Contra 2.Cc3', 'Caro-Kann: Contra 2.Cc3'],
      ...['Sistema London: Contra ...d5', 'Sistema London: Contra ...d5', 'Sistema London: Horwitz Defense'],
    ]);
    expect(recuaram.comUmaSoPorFazer).toBe(11);
  });

  it('nas que recuam, recua só o preciso: com mais uma jogada feita, o bot já só tinha uma', () => {
    for (const { abertura, linha, nome } of todas) {
      const deOutras = new Set(abertura.linhas.filter((l) => l.variante !== linha.variante).flatMap(posicoes));
      const marca = posicoes(linha).findIndex((c) => !deOutras.has(c)) + 1 || linha.jogadas.length;
      if (doBot(linha, marca) >= 2 || linha.queda || castigaOsTeusErros(linha.variante)) continue;
      expect(doBot(linha, comecoNaVariante(linha, abertura) + 1), nome).toBe(1);
    }
  });

  it('a armadilha e os erros que a linha castiga ainda estão por jogar', () => {
    const avaliacoes = new Avaliacoes();
    for (const { abertura, linha, nome } of todas) {
      const n = comecoNaVariante(linha, abertura);
      if (linha.queda) expect(n, nome).toBeLessThan(linha.queda.n);
      if (!castigaOsTeusErros(linha.variante)) continue;
      const jogo = jogoDaLinha(linha, n);
      const minha = outroLado(linha.cor);
      jogo.historico.forEach(({ cor, san }, i) => {
        const [antes, depois] = [i, i + 1].map((k) => doLado(avaliacoes.ler(jogo.chaves[k]!)!.pontos, minha));
        if (cor === minha) expect(eBoa(efeitoDe(antes!, depois!)), `${nome}: ${san}`).toBe(true);
      });
    }
  });

  it('uma abertura importada com uma só variante também tem começo', () => {
    const { linhas } = chamada('Caro-Kann');
    const uma = { linhas: linhas.filter((l) => l.variante === 'Advance Variation') };
    for (const linha of uma.linhas) {
      const n = comecoNaVariante(linha, uma);
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThanOrEqual(6);
    }
    const [so] = uma.linhas;
    expect(comecoNaVariante(so!, { linhas: [so!] })).toBe(6);
    const curta = { ...so!, jogadas: so!.jogadas.slice(0, 3), final: so!.jogadas[3]!.chave };
    expect(comecoNaVariante(curta, { linhas: [curta] })).toBe(0);
  });
});

describe('o bot', () => {
  it.each(['Já na variante', 'Desde a primeira jogada'])('segue cada uma das 310 linhas até ao fim: %s', (comeco) => {
    for (const { abertura, linha, nome } of todas) {
      const desde = comeco === 'Já na variante' ? comecoNaVariante(linha, abertura) : 0;
      const jogo = jogoDaLinha(linha, desde);
      const bot = new BotDaAbertura(abertura, linha);
      for (const { uci, cor } of linha.jogadas.slice(desde)) {
        if (cor === linha.cor) expect(bot.jogada(jogo.chave), `${nome}, jogada ${jogo.historico.length + 1}`).toBe(uci);
        expect(jogo.jogarUci(uci), nome).not.toBeNull();
      }
      expect(jogo.chave).toBe(linha.final);
    }
  });

  it('se saíres, usa outra linha da abertura que passe ali ou deixa o lugar ao realista', () => {
    const contas = { outra: 0, realista: 0 };
    for (const { abertura, linha, nome } of todas) {
      const desde = comecoNaVariante(linha, abertura);
      const jogo = jogoDaLinha(linha, desde);
      for (const { cor, uci } of linha.jogadas.slice(desde)) {
        if (cor === linha.cor) {
          jogo.jogarUci(uci);
          continue;
        }
        // Três desvios de cada posição, sempre os mesmos.
        const desvios = jogo.possiveis.filter((l) => l.uci !== uci);
        for (const { uci: desvio } of [0, 1, 2].flatMap((i) => desvios[Math.floor((i * desvios.length) / 3)] ?? [])) {
          jogo.jogarUci(desvio);
          const bot = new BotDaAbertura(abertura, linha);
          const jogada = bot.jogada(jogo.chave);
          const passam = abertura.linhas.filter((l) => l.jogadas.some((j) => j.chave === jogo.chave));
          if (jogada === null) {
            contas.realista++;
            expect(passam, nome).toEqual([]);
          } else {
            contas.outra++;
            expect(passam.some((l) => l.jogadas.some((j) => j.chave === jogo.chave && j.uci === jogada)), nome).toBe(true);
            expect(jogo.jogarUci(jogada), nome).not.toBeNull();
            jogo.desfazer();
          }
          jogo.desfazer();
        }
        jogo.jogarUci(uci);
      }
    }
    expect(contas.outra).toBeGreaterThan(20);
    expect(contas.realista).toBeGreaterThan(1000);
  }, DEMORA);

  it('prefere outra linha da mesma variante, e depois uma com armadilha', () => {
    const caro = chamada('Caro-Kann');
    const avanco = caro.linhas.filter((l) => l.variante === 'Advance Variation');
    // Depois de 1.e4 c6 2.d4 d5 3.e5, o bot segue a linha que escolheste e, se saíres, outra da Advance.
    for (const linha of avanco) {
      const chaves = new Map<string, Set<string>>();
      for (const outra of avanco) {
        for (const j of outra.jogadas) if (j.cor === 'pretas') (chaves.get(j.chave) ?? chaves.set(j.chave, new Set()).get(j.chave)!).add(j.uci);
      }
      for (const [chave, ucis] of chaves) expect(ucis).toContain(new BotDaAbertura(caro, linha, () => 0.99).jogada(chave));
    }
    // De uma linha que não tem nada a ver: 1.e4 c6 2.Cc3 d5 3.e5 é onde começa uma armadilha.
    const armadilha = caro.linhas.find((l) => l.nome.startsWith('2.Cc3 e 3.e5'))!;
    const jogo = jogoDaLinha(armadilha, 5);
    const passam = caro.linhas.filter((l) => l.jogadas.some((j) => j.chave === jogo.chave));
    expect(passam).toContain(armadilha);
    const daqui = armadilha.jogadas.find((j) => j.chave === jogo.chave)!;
    expect(new BotDaAbertura(caro, avanco[0]!, () => 0).jogada(jogo.chave)).toBe(daqui.uci);
  });

  it('ao voltares atrás, volta à linha que escolheste', () => {
    const london = chamada('Sistema London');
    for (const linha of london.linhas) {
      const bot = new BotDaAbertura(london, linha, () => 0.5);
      // Passa por todas as posições de todas as linhas da abertura, e volta.
      for (const outra of london.linhas) for (const j of outra.jogadas) if (j.cor === 'brancas') bot.jogada(j.chave);
      for (const j of linha.jogadas) if (j.cor === 'brancas') expect(bot.jogada(j.chave)).toBe(j.uci);
    }
  });

  it('nunca joga por ti', () => {
    const caro = chamada('Caro-Kann');
    expect(new BotDaAbertura(caro, caro.linhas[0]!).jogada(new Jogo().chave)).toBeNull();
  });
});

describe('o que sai à sorte', () => {
  const vezes = <T>(quantas: number, tirar: (aleatorio: () => number) => T) =>
    Array.from({ length: quantas }, (_, i) => tirar(() => ((i * 0.618034) % 1) * 0.999999));

  it('vai só até ao nível do bot, quando há linhas dele', () => {
    const caro = chamada('Caro-Kann');
    expect(Math.max(...vezes(300, (a) => sortearLinha(caro, 400, a).nivel!))).toBe(400);
    const catala = chamada('Catalan Opening');
    expect(vezes(20, (a) => sortearLinha(catala, 400, a).nivel)).toEqual(Array(20).fill(2000));
  });

  it('"Surpreende-me" também, e não repete a mesma linha', () => {
    for (const nivel of [400, 1000] as const) {
      const saiu = vezes(400, (a) => surpresa(aberturas, nivel, undefined, a)!);
      expect(Math.max(...saiu.map(({ linha }) => linha.nivel!))).toBeLessThanOrEqual(nivel);
      expect(new Set(saiu.map(({ abertura }) => abertura.nome)).size).toBeGreaterThan(5);
      expect(new Set(saiu.map(({ linha }) => linha.cor)).size).toBe(2);
      for (const { abertura, linha } of saiu) expect(abertura.linhas).toContain(linha);
    }
    const [so] = chamada('Caro-Kann').linhas;
    const uma: Abertura = { nome: 'Uma', linhas: [so!], variantes: [{ nome: so!.variante, linhas: [so!] }] };
    expect(surpresa([uma], 2000, so)).toBeNull();
  });

  it('"Outra variante" muda sempre de variante. Se só houver uma, muda de linha', () => {
    const london = chamada('Sistema London');
    const [atual] = london.linhas;
    for (const linha of vezes(50, (a) => outraVariante(london, atual!, 700, a)!)) expect(linha.variante).not.toBe(atual!.variante);
    const daMesma = { linhas: london.linhas.filter((l) => l.variante === atual!.variante) };
    expect(daMesma.linhas.length).toBeGreaterThan(1);
    for (const linha of vezes(20, (a) => outraVariante(daMesma, atual!, 700, a)!)) expect(linha).not.toBe(atual);
    expect(outraVariante({ linhas: [atual!] }, atual!, 700)).toBeNull();
  });

  it('os nomes das armadilhas não se dizem antes', () => {
    for (const { abertura, linha } of todas) {
      const daVariante = abertura.linhas.filter((l) => l.variante === linha.variante);
      const nome = nomeSemSurpresas(linha, daVariante);
      if (linha.queda || linha.nome.includes('Trap')) expect(nome).toMatch(/^Armadilha( \d)?$/);
      else expect(nome).toBe(linha.nome);
    }
    const caro = chamada('Caro-Kann').linhas.filter((l) => l.queda);
    expect(caro.map((l) => nomeSemSurpresas(l, caro))).toEqual(['Armadilha 1', 'Armadilha 2', 'Armadilha 3', 'Armadilha 4']);
  });
});

describe('"Desde a primeira jogada"', () => {
  const avisos = (alvo: ConstructorParameters<typeof Caminho>[0], texto: string) =>
    new Caminho(alvo, aberturas).fechado(partida(texto)).map((j) => j.san);

  it('avisa quando a tua jogada impede a abertura', () => {
    expect(avisos({ abertura: chamada('Caro-Kann') }, 'd4')).toContain('e4');
    expect(avisos({ abertura: chamada('Italian Game') }, 'e4 c5')).toEqual(['e5']);
    expect(avisos({ abertura: chamada('Italian Game') }, 'e4 e5')).toEqual([]);
  });

  it('depois de lá chegarem, sair já é contigo', () => {
    expect(avisos({ abertura: chamada('Caro-Kann') }, 'e4 c6 a3')).toEqual([]);
    expect(avisos({ abertura: chamada('Italian Game') }, 'e4 e5 Nf3 Nc6 Bc4 a6')).toEqual([]);
  });

  it('se escolheste uma variante, avisa até chegares a ela', () => {
    const caro = chamada('Caro-Kann');
    expect(avisos({ abertura: caro, variante: 'Advance Variation' }, 'e4 c6 Nf3')).toEqual(['d4']);
    expect(avisos({ abertura: caro, variante: 'Advance Variation' }, 'e4 c6 d4 d5 exd5')).toEqual(['e5']);
    expect(avisos({ abertura: caro, variante: 'Advance Variation' }, 'e4 c6 d4 d5 e5 Bf5 a3')).toEqual([]);
  });

  it('só avisa da jogada que saiu, e não das seguintes', () => {
    expect(avisos({ abertura: chamada('Caro-Kann') }, 'd4 d5 c4')).toEqual([]);
  });

  it('seguir qualquer das 310 linhas nunca dá aviso', () => {
    for (const { abertura, linha, nome } of todas) {
      for (const alvo of [{ abertura }, { abertura, variante: linha.variante }, { abertura, variante: linha.variante, linha }]) {
        const caminho = new Caminho(alvo, aberturas);
        const jogo = new Jogo();
        for (const { uci } of linha.jogadas) {
          jogo.jogarUci(uci);
          expect(caminho.fechado(jogo), nome).toEqual([]);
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
          for (const { uci: certa } of conselhos) {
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

describe('como correu', () => {
  const caro = chamada('Caro-Kann');

  it('diz até onde seguiram, quem saiu e quando', () => {
    // 3.e5 Bf5 4.a3: saíste tu na 4.ª jogada.
    const saiste = percursoContra(partida('e4 c6 d4 d5 e5 Bf5 a3 e6 b3'), caro)!;
    expect(saiste).toMatchObject({ n: 6, ateAoFim: false, momento: 6 });
    expect(saiste.saiu?.san).toBe('a3');
    expect(percursoContra(partida('d4 d5'), chamada('Sicilian Defense'))).toBeNull();
  });

  it('com a linha feita até ao fim, ninguém saiu', () => {
    for (const { abertura, linha, nome } of todas) {
      const jogo = jogoDaLinha(linha, linha.jogadas.length);
      const percurso = percursoContra(jogo, abertura)!;
      expect(percurso.n, nome).toBe(linha.jogadas.length);
      expect(percurso.saiu, nome).toBeNull();
      expect(percurso.momento, nome).toBeNull();
    }
    const [linha] = caro.linhas;
    const jogo = jogoDaLinha(linha!, linha!.jogadas.length);
    // A linha acaba com uma jogada do bot: a tua resposta seguinte já foi sem ela.
    expect(jogo.vez).toBe('brancas');
    jogo.jogarUci(jogo.possiveis[0]!.uci);
    expect(percursoContra(jogo, caro)).toMatchObject({ n: linha!.jogadas.length, saiu: null, ateAoFim: true, momento: linha!.jogadas.length });
  });

  it('diz se caíste na armadilha ou se escapaste', () => {
    for (const { abertura, linha, nome } of todas.filter(({ linha }) => linha.queda)) {
      const { n } = linha.queda!;
      const jogo = jogoDaLinha(linha, n + 1);
      expect(armadilhasVistas(jogo, abertura).filter((v) => v.linha === linha), nome).toEqual([{ linha, n, caiste: true }]);
      jogo.desfazer();
      expect(armadilhasVistas(jogo, abertura).some((v) => v.linha === linha), nome).toBe(false);
      jogo.jogarUci(jogo.possiveis.find((l) => l.uci !== linha.jogadas[n]!.uci)!.uci);
      expect(armadilhasVistas(jogo, abertura).every((v) => v.linha !== linha || !v.caiste), nome).toBe(true);
      expect(armadilhasVistas(jogo, abertura).some((v) => v.n === n), nome).toBe(true);
    }
  });

  it('acha a tua linha para a posição em que ficaste sozinho', () => {
    const minhas = chamada('1.e4: outras respostas').linhas;
    const chave = partida('e4 c6').chave;
    expect(linhaParaTreinar(chave, 'brancas', minhas)?.variante).toBe('Contra 1...c6');
    expect(linhaParaTreinar(chave, 'pretas', minhas)).toBeUndefined();
    expect(linhaParaTreinar(partida('a3').chave, 'pretas', minhas)).toBeUndefined();
  });
});

describe('as que mais te aparecem', () => {
  const jogo = (cor: 'brancas' | 'pretas', texto: string) => ({ cor, lances: uciDe(texto) });

  it('conta as do adversário, da mais comum para a mais rara', () => {
    const partidas = [
      jogo('brancas', 'e4 c6 d4 d5 e5 Bf5'),
      jogo('brancas', 'e4 c6 Nf3 d5'),
      jogo('pretas', 'd4 d5 Bf4 Nf6 e3'),
      // Por outra ordem de jogadas também é a London.
      jogo('pretas', 'd4 Nf6 Bf4 d5 e3'),
      jogo('pretas', 'd4 Nf6 Bf4 g6 e3'),
    ];
    expect(asQueTeAparecem(partidas, aberturas).map(({ abertura, vezes }) => [abertura.nome, vezes])).toEqual([
      ['Sistema London', 3],
      ['Caro-Kann', 2],
    ]);
  });

  it('não conta quando ainda não se percebe qual era, nem as tuas', () => {
    expect(asQueTeAparecem([jogo('pretas', 'd4 a6'), jogo('brancas', 'd4 d5 Bf4 a6'), jogo('brancas', 'e4')], aberturas)).toEqual([]);
    expect(asQueTeAparecem([], aberturas)).toEqual([]);
  });
});

describe('quantas vezes treinaste contra cada uma', () => {
  const importadas = [
    ...['Defesa Índia do Rei', 'Defesa India do Rei', 'DEFESA ÍNDIA DO REI', 'Defesa Índia do Rei (tua)', 'カロカン', 'Каро-Канн', '♞♞♞', '---', '1.e4!?'],
    ...Array.from({ length: 300 }, (_, i) => `Uma abertura importada com um nome mesmo muito comprido, que só muda no fim, número ${i}`),
    ...Array.from({ length: 300 }, (_, i) => `${String.fromCharCode(0x3042 + (i % 80))}${i}`),
  ];

  it('os códigos cabem nos recordes e não se repetem, também nas importadas', () => {
    const nomes = [...aberturas.map((a) => a.nome), ...importadas];
    const codigos = nomes.map(codigoDaAbertura);
    expect(new Set(codigos).size).toBe(nomes.length);
    for (const codigo of codigos) for (const fim of ['n', 'g', 'e']) expect(`contra-${codigo}-${fim}`).toMatch(/^[a-z0-9-]{1,40}$/);
  });

  it('o mesmo nome dá sempre o mesmo código, escrito de qualquer maneira', () => {
    expect(codigoDaAbertura('Caro-Kann')).toMatch(/^caro-kann-[a-z0-9]+$/);
    expect(codigoDaAbertura('Defesa Índia'.normalize('NFD'))).toBe(codigoDaAbertura('Defesa Índia'.normalize('NFC')));
  });

  it('conta cada partida acabada e diz como correu', () => {
    const p = progresso();
    const linhasAntes = p.linhasTreinadas;
    expect(dizerRegisto(registoContra(p, 'Caro-Kann'))).toBe('');
    anotarContra(p, 'Caro-Kann', 'ganhei');
    expect(dizerRegisto(registoContra(p, 'Caro-Kann'))).toBe('Treinaste 1 vez: 1 vitória.');
    for (const r of ['perdi', 'perdi', 'empatei'] as const) anotarContra(p, 'Caro-Kann', r);
    expect(registoContra(p, 'Caro-Kann')).toEqual({ vezes: 4, ganhas: 1, empates: 1, perdidas: 2 });
    expect(dizerRegisto(registoContra(p, 'Caro-Kann'))).toBe('Treinaste 4 vezes: 1 vitória, 1 empate e 2 derrotas.');
    expect(registoContra(p, 'French Defense').vezes).toBe(0);
    expect(p.linhasTreinadas).toBe(linhasAntes);
  });

  it('junta dois aparelhos sem dar números negativos', () => {
    const [n, g, e] = ['n', 'g', 'e'].map((f) => `contra-${codigoDaAbertura('Caro-Kann')}-${f}`) as [string, string, string];
    const juntos = juntarRecordes(lerRecordes({ [n]: 3, [g]: 3 }), lerRecordes({ [n]: 3, [e]: 3 }));
    const falso = { recorde: (qual: string) => juntos.get(qual) ?? 0 };
    expect(registoContra(falso, 'Caro-Kann')).toEqual({ vezes: 6, ganhas: 3, empates: 3, perdidas: 0 });
  });
});

it('há aberturas dos dois lados', () => {
  expect(new Set(aberturas.map(ladoDoBot)).size).toBe(2);
});

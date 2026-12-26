import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { explicarContra, type PedidoDoContra } from '../src/interface/explicar-contra.ts';
import { BotDaAbertura, comecoNaVariante, jogoDaLinha, ladoDoBot } from '../src/praticar/contra-abertura.ts';
import type { Jogo } from '../src/regras/jogo.ts';
import { organizar, type Abertura } from '../src/repertorio/catalogo.ts';
import { nomeDuranteOTreino, nomeSemArmadilhas } from '../src/repertorio/nomes.ts';
import { nomeTem } from '../src/repertorio/pesquisa.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { posicoes, type Linha } from '../src/repertorio/tipos.ts';
import { Avaliacoes } from '../src/vantagem/avaliacoes.ts';

const aberturas = organizar(readdirSync('aberturas/').flatMap((f) => lerAbertura(readFileSync(`aberturas/${f}`, 'utf8'), f)));
const caro = aberturas.find((a) => a.nome === 'Caro-Kann')!;
const advance = caro.linhas.find((l) => l.variante === 'Advance Variation')!;

/** Joga por cima da linha: as primeiras `n` jogadas dela, e depois estas. */
function depoisDe(n: number, ...sans: string[]): Jogo {
  const jogo = jogoDaLinha(advance, n);
  for (const san of sans) {
    const lance = jogo.possiveis.find((l) => l.san === san);
    if (!lance) throw new Error(`${san} não é legal`);
    jogo.jogarUci(lance.uci);
  }
  return jogo;
}

/** O bot a jogar esta linha, com as jogadas dele já escolhidas. */
const explicar = (jogo: Jogo, { linha = advance, abertura = caro, ...resto }: Partial<PedidoDoContra> & { linha?: Linha } = {}) => {
  const bot = new BotDaAbertura(abertura, linha);
  return explicarContra({ jogo, abertura, bot, apareceu: true, desde: 0, nivel: 400, minhas: [], avaliacoes: new Avaliacoes(), ...resto });
};

describe('o que se diz no fim de uma partida contra uma abertura', () => {
  it('diz até onde seguiram, quem saiu, o que veio a seguir e a melhor resposta', () => {
    const jogo = depoisDe(6, 'a3', 'e6', 'h3');
    const avaliacoes = new Avaliacoes();
    avaliacoes.guardar(jogo.chaves[6]!, { pontos: 40, melhor: 'g1f3' });
    avaliacoes.guardar(jogo.chaves[7]!, { pontos: -300 });
    expect(explicar(jogo, { avaliacoes })).toEqual({
      titulo: 'Seguiram a abertura até à jogada 3.',
      frases: [
        `O bot seguia "Caro-Kann: Advance Variation", na linha "${advance.nome}".`,
        'Saíste tu, com 4.a3. A partir daí o bot jogou como alguém de cerca de 400.',
        'A melhor resposta era 4.Cf3.',
      ],
      minha: null,
    });
    avaliacoes.guardar(jogo.chaves[7]!, { pontos: 30 });
    expect(explicar(jogo, { avaliacoes }).frases[2]).toBe('4.a3 era uma boa jogada, mas a melhor era 4.Cf3.');
    avaliacoes.guardar(jogo.chaves[6]!, { pontos: 40, melhor: 'a2a3' });
    expect(explicar(jogo, { avaliacoes }).frases[2]).toBe('4.a3 era a melhor jogada.');
  });

  it('se a tua jogada é um erro por resolver, não diz a melhor', () => {
    const jogo = depoisDe(6, 'Bh6');
    const avaliacoes = new Avaliacoes();
    avaliacoes.guardar(jogo.chaves[6]!, { pontos: 40, melhor: 'g1f3' });
    avaliacoes.guardar(jogo.chaves[7]!, { pontos: -300 });
    expect(explicar(jogo, { avaliacoes }).frases).toContain('A melhor resposta era 4.Cf3.');
    const escondidas = explicar(jogo, { avaliacoes, escondida: (chave) => chave === jogo.chaves[6] }).frases;
    expect(escondidas).toHaveLength(2);
    expect(escondidas.join(' ')).not.toContain('Cf3');
  });

  it('sem contas do motor, não inventa a melhor resposta', () => {
    expect(explicar(depoisDe(6, 'a3')).frases).toHaveLength(2);
    expect(explicar(depoisDe(6, 'a3')).frases[1]).toBe('Saíste tu, com 4.a3.');
  });

  it('se seguiste a linha até ao fim, ninguém saiu', () => {
    const jogo = jogoDaLinha(advance, advance.jogadas.length);
    expect(explicar(jogo).frases[1]).toBe('A linha acabou aí, e ninguém saiu dela.');
    expect(explicar(depoisDe(4)).frases[1]).toBe('A partida acabou antes de a linha chegar ao fim.');
  });

  it('se a tua primeira jogada a impediu, diz isso', () => {
    const { titulo, frases } = explicar(depoisDe(0, 'd4', 'd5'), { apareceu: false });
    expect([titulo, ...frases]).toEqual(['A abertura não chegou a aparecer.', 'Com 1.d4, "Caro-Kann" já não podia aparecer.']);
  });

  it('se saíste antes de se ver que abertura era, também', () => {
    const abertura = aberturas.find((a) => a.nome === "King's Gambit")!;
    const jogo = depoisDe(0, 'e4', 'c5', 'Nf3');
    const { titulo, frases } = explicar(jogo, { abertura, linha: abertura.linhas[0]!, apareceu: false });
    expect([titulo, ...frases]).toEqual(['A abertura não chegou a aparecer.', `Com 1...c5, "King's Gambit" já não podia aparecer.`]);
  });

  it('só no fim diz a armadilha, e se caíste', () => {
    for (const abertura of aberturas) {
      for (const linha of abertura.linhas.filter((l) => l.queda)) {
        const desde = comecoNaVariante(linha, abertura);
        const caiu = explicar(jogoDaLinha(linha, linha.queda!.n + 1), { abertura, linha, desde }).frases.at(-1)!;
        expect(caiu, linha.id).toMatch(/^Caíste numa armadilha, com \d+\.(\.\.)?\S+\. (Em cada 100|É raro)/);
        const jogo = jogoDaLinha(linha, linha.queda!.n);
        jogo.jogarUci(jogo.possiveis.find((l) => !abertura.linhas.some((o) => o.jogadas.some((j) => j.chave === jogo.chave && j.uci === l.uci)))!.uci);
        expect(explicar(jogo, { abertura, linha, desde }).frases.at(-1), linha.id).toMatch(/^Escapaste a uma armadilha: o bot esperava \d+\.(\.\.)?\S+\. /);
      }
    }
  });

  it('mostra a tua linha para a posição em que ficaste sozinho', () => {
    // O bot joga de pretas e tu de brancas: uma linha tua de brancas que passe pelas mesmas posições.
    const passaPor = (m: Linha, a: Abertura) => m.jogadas.some((j, i) => i > 0 && j.cor === 'brancas' && a.linhas.some((l) => l.jogadas.some((o) => o.chave === j.chave)));
    const deBrancas = aberturas.filter((a) => ladoDoBot(a) === 'brancas').flatMap((a) => a.linhas);
    const abertura = aberturas.find((a) => ladoDoBot(a) === 'pretas' && deBrancas.some((m) => passaPor(m, a)))!;
    const tua = deBrancas.find((m) => passaPor(m, abertura))!;
    const comum = posicoes(tua).findLastIndex((c, i) => i % 2 === 1 && abertura.linhas.some((l) => l.jogadas.some((j) => j.chave === c)));
    const jogo = jogoDaLinha(tua, comum + 1);
    const saida = jogo.possiveis.find((l) => !abertura.linhas.some((o) => o.jogadas.some((j) => j.chave === jogo.chave && j.uci === l.uci)))!;
    jogo.jogarUci(saida.uci);
    expect(explicar(jogo, { abertura, linha: abertura.linhas[0]!, minhas: [tua] }).minha).toBe(tua);
    expect(explicar(jogo, { abertura, linha: abertura.linhas[0]!, minhas: [] }).minha).toBeNull();
  });
});

describe('os nomes', () => {
  it('durante a partida, nunca se lê que há uma armadilha', () => {
    const comTrap: string[] = [];
    for (const { linhas } of aberturas) {
      for (const linha of linhas) {
        const todas = posicoes(linha);
        for (let n = 1; n <= todas.length; n++) {
          expect(nomeSemArmadilhas(todas.slice(0, n))?.nome ?? '', linha.id).not.toMatch(/trap/i);
          if (/trap/i.test(nomeDuranteOTreino(todas.slice(0, n))?.nome ?? '')) comTrap.push(linha.id);
        }
      }
    }
    expect(comTrap.length).toBeGreaterThan(0);
  });

  it('procura-se pelo começo das palavras, sem acentos', () => {
    expect(nomeTem('Caro-Kann Advance Variation', 'caro adv')).toBe(true);
    expect(nomeTem('Grünfeld Defense', 'grun')).toBe(true);
    expect(nomeTem('Sistema London', 'london')).toBe(true);
    expect(nomeTem('Sistema London', 'slav')).toBe(false);
    expect(nomeTem('Sistema London', '  ')).toBe(false);
  });

  it('a linha que se diz no fim é a que o bot seguia, mesmo que outras passem pela mesma posição', () => {
    for (const abertura of aberturas) {
      const [escolhida] = abertura.linhas;
      for (const linha of abertura.linhas) {
        const chave = linha.jogadas.findLast((j) => j.cor === linha.cor)!.chave;
        if (escolhida!.final === chave || escolhida!.jogadas.some((j) => j.chave === chave)) continue;
        // Com sortes diferentes, saem linhas diferentes: a jogada tem de ser sempre a da linha que se diz.
        for (const sorte of [0, 0.4, 0.8]) {
          const bot = new BotDaAbertura(abertura, escolhida!, () => sorte);
          const jogada = bot.jogada(chave);
          expect(bot.linhaEm(chave).jogadas.find((j) => j.chave === chave)?.uci, linha.id).toBe(jogada);
        }
      }
    }
    const bot = new BotDaAbertura(caro, advance);
    expect(bot.linhaEm(advance.jogadas[2]!.chave)).toBe(advance);
  });
});

import { describe, expect, it } from 'vitest';
import { BotRepertorio } from '../src/bot/bot-repertorio.ts';
import { Progresso } from '../src/progresso/progresso.ts';
import { organizar } from '../src/repertorio/catalogo.ts';
import { FaltaOLado, lerImportado, MAX_PGN, nomeDoPgn } from '../src/repertorio/pgn.ts';
import { Repertorio } from '../src/repertorio/repertorio.ts';
import { Treino } from '../src/treino/treino.ts';

/** Um estudo no formato que o Lichess exporta. */
const ESTUDO = `[Event "A minha Escandinava: Principal"]
[Site "https://lichess.org/study/abcdefgh/ijklmnop"]
[Result "*"]
[Variant "Standard"]
[ECO "B01"]
[Opening "Scandinavian Defense"]
[Annotator "https://lichess.org/@/alguem"]
[StudyName "A minha Escandinava"]
[ChapterName "Principal"]

{ Introdução do capítulo. }
1. e4 d5 { Ataca logo o centro. [%csl Gd5][%cal Gd8d5] } 2. exd5 Qxd5 (2... Nf6 { Também serve. } 3. d4 Nxd5) (2... e6?? 3. dxe6) 3. Nc3 Qa5 *


[Event "A minha Escandinava: Final"]
[Variant "From Position"]
[FEN "8/8/8/8/8/4k3/8/4K3 w - - 0 1"]
[SetUp "1"]
[StudyName "A minha Escandinava"]
[ChapterName "Final"]

1. Kd1 *
`;
const sans = (l: { jogadas: { san: string }[] }) => l.jogadas.map((j) => j.san).join(' ');

describe('lerImportado', () => {
  it('lê um estudo do Lichess: variantes, dicas e fonte', () => {
    const { linhas } = lerImportado(ESTUDO, 'Escandinava', 'pretas');
    expect(linhas.map(sans)).toEqual(['e4 d5 exd5 Qxd5 Nc3 Qa5', 'e4 d5 exd5 Nf6 d4 Nxd5']);
    expect(linhas[0]).toMatchObject({
      abertura: 'Escandinava',
      variante: 'Principal',
      cor: 'pretas',
      fonte: 'A minha Escandinava',
      fonteUrl: 'https://lichess.org/study/abcdefgh/ijklmnop',
    });
    expect(linhas[0]!.jogadas[1]!.dica).toBe('Ataca logo o centro.');
    expect(nomeDoPgn(ESTUDO)).toBe('A minha Escandinava');
  });

  it('não ensina as jogadas tuas marcadas com ??', () => {
    expect(lerImportado(ESTUDO, 'E', 'pretas').linhas.map(sans).join()).not.toContain('e6');
    // Do outro lado, 2...e6?? é um erro do adversário: esse interessa treinar.
    expect(lerImportado(ESTUDO, 'E', 'brancas').linhas.map(sans)).toContain('e4 d5 exd5 e6 dxe6');
  });

  it('deixa de fora os capítulos que não começam do início e diz quais', () => {
    expect(lerImportado(ESTUDO, 'E', 'pretas').ignorados).toEqual([
      'Final: só são aceites linhas a partir da posição inicial.',
    ]);
  });

  it('pede o lado quando o PGN não o diz', () => {
    expect(() => lerImportado(ESTUDO, 'E')).toThrow(FaltaOLado);
    expect(lerImportado('[Orientation "White"]\n\n1. d4 d5 2. c4 *', 'Gambito').linhas[0]!.cor).toBe('brancas');
  });

  it('um capítulo ilegal não estraga os outros', () => {
    const { linhas, ignorados } = lerImportado('1. e4 e5 *\n\n[ChapterName "Mau"]\n\n1. e4 Ke4 *', 'X', 'brancas');
    expect(linhas).toHaveLength(1);
    expect(ignorados[0]).toMatch(/^Mau: a jogada 1\.\.\.Ke4 é ilegal/);
  });

  it('separa os capítulos de brancas dos de pretas', () => {
    const pgn = '[Orientation "white"]\n\n1. d4 d5 *\n\n[Orientation "black"]\n\n1. e4 c6 *';
    expect(organizar(lerImportado(pgn, 'Tudo').linhas).map((a) => a.nome)).toEqual([
      'Tudo (brancas)',
      'Tudo (pretas)',
    ]);
  });

  it.each([
    ['texto que não é PGN', 'olá, tudo bem?', /nenhuma linha/],
    ['PGN vazio', '', /nenhuma linha/],
    ['PGN gigante', 'x'.repeat(MAX_PGN + 1), /grande demais/],
  ])('recusa %s', (_, pgn, erro) => {
    expect(() => lerImportado(pgn, 'X', 'brancas')).toThrow(erro);
  });
});

it('com duas jogadas tuas possíveis, conta a linha que fizeste e não a que o bot escolheu', () => {
  const { linhas } = lerImportado(ESTUDO, 'E', 'pretas');
  const bot = new BotRepertorio(() => linhas, () => 0);
  const treino = new Treino(linhas[0]!, new Repertorio(linhas), bot);
  treino.jogarBot();
  treino.jogar('d7', 'd5');
  treino.jogarBot();
  treino.jogar('g8', 'f6');
  expect(treino.estado).toBe('vez-do-bot');
  treino.jogarBot();
  treino.jogar('f6', 'd5');
  expect(treino.estado).toBe('fim-da-linha');
  expect(treino.linhaFeita).toBe(linhas[1]);
});

describe('aberturas importadas no progresso', () => {
  const criar = (cabe = () => true) => {
    const textos = new Map<string, string>();
    const p = new Progresso({
      ler: (c) => textos.get(c) ?? null,
      gravar: (c, t) => {
        if (!cabe() && t.length > 1000) throw new Error('cheio');
        textos.set(c, t);
      },
    });
    return { p, textos };
  };

  it('ficam guardadas, vão no ficheiro exportado e apagam-se', () => {
    const { p } = criar();
    p.guardarImportada({ nome: 'E', pgn: ESTUDO, cor: 'pretas' });
    p.guardarImportada({ nome: 'E', pgn: '1. e4 *' });
    const { p: outro } = criar();
    outro.importar(p.exportar());
    expect(outro.importadas).toEqual([{ nome: 'E', pgn: '1. e4 *' }]);
    outro.apagarImportada('E');
    expect(outro.importadas).toEqual([]);
  });

  it('se não couber, diz que não e o progresso continua a ser guardado', () => {
    const { p, textos } = criar(() => false);
    p.registar('a', { erros: 0, comAjuda: false, completa: true });
    expect(p.guardarImportada({ nome: 'Grande', pgn: 'x'.repeat(2000) })).toBe(false);
    expect(p.importadas).toEqual([]);
    expect(p.aviso).toBeNull();
    p.registar('b', { erros: 0, comAjuda: false, completa: true });
    expect([...textos.values()].join()).toContain('"b"');
  });
});

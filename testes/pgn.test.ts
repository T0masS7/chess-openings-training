import { describe, expect, it } from 'vitest';
import { lerAbertura } from '../src/repertorio/pgn.ts';

const cabecalho = '[Event "Teste"]\n[Orientation "black"]\n[Variante "V"]\n[Linha "L"]\n\n';

describe('lerAbertura', () => {
  it('lê etiquetas, jogadas e comentários', () => {
    const [linha] = lerAbertura(`${cabecalho}1. e4 c6 { Uma ideia. } *`, 't.pgn');
    expect(linha).toMatchObject({ abertura: 'Teste', variante: 'V', nome: 'L', cor: 'pretas' });
    expect(linha!.jogadas.map((j) => j.san)).toEqual(['e4', 'c6']);
    expect(linha!.jogadas[1]!.dica).toBe('Uma ideia.');
  });

  it('transforma cada variante entre parênteses numa linha', () => {
    const linhas = lerAbertura(`${cabecalho}1. e4 (1. d4 d5) 1... c6 2. d4 (2. Nc3 d5) 2... d5 *`, 't.pgn');
    expect(linhas.map((l) => l.jogadas.map((j) => j.san).join(' '))).toEqual([
      'e4 c6 d4 d5',
      'e4 c6 Nc3 d5',
      'd4 d5',
    ]);
    expect(new Set(linhas.map((l) => l.id)).size).toBe(3);
  });

  it('tira das dicas os comandos do Lichess', () => {
    const [linha] = lerAbertura(`${cabecalho}1. e4 c6 { [%cal Gd7d5] Prepara o centro. [%eval 0.3] } *`, 't.pgn');
    expect(linha!.jogadas[1]!.dica).toBe('Prepara o centro.');
  });

  it('lê o "E agora?", com ou sem fonte', () => {
    const ler = (etiquetas: string) => lerAbertura(`${etiquetas}\n${cabecalho}1. e4 c6 *`, 't.pgn')[0]!.plano;
    expect(ler('')).toBeUndefined();
    expect(ler('[Agora "Faz roque."]')).toEqual({ texto: 'Faz roque.' });
    expect(ler('[Agora "Faz roque."]\n[AgoraFonte "Livro"]\n[AgoraFonteUrl "https://a.pt"]')).toEqual({
      texto: 'Faz roque.',
      fonte: 'Livro',
      fonteUrl: 'https://a.pt',
    });
    expect(() => ler('[AgoraFonte "Livro"]')).toThrow(/partida 1: .*\[Agora\]/);
  });

  it('o "E agora?" é só da linha principal, porque as alternativas acabam noutra posição', () => {
    const linhas = lerAbertura(`[Agora "Faz roque."]\n${cabecalho}1. e4 c6 (1... e5) *`, 't.pgn');
    expect(linhas.map((l) => l.plano?.texto)).toEqual(['Faz roque.', undefined]);
  });

  it('recusa jogadas ilegais e diz onde estão', () => {
    expect(() => lerAbertura(`${cabecalho}1. e4 c6 2. Ke3 *`, 't.pgn')).toThrow(/t\.pgn, partida 1: a jogada 2\.Ke3 é ilegal/);
  });

  it('recusa um ficheiro sem lado para treinar', () => {
    expect(() => lerAbertura('[Event "X"]\n\n1. e4 c6 *', 't.pgn')).toThrow(/Orientation/);
  });

  it('recusa um ficheiro sem linhas', () => {
    expect(() => lerAbertura('', 't.pgn')).toThrow(/nenhuma linha/);
  });
});

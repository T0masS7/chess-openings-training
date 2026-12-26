/**
 * O que os ensaios no navegador têm em comum: servir uma ou mais versões da app no mesmo endereço, como
 * se fosse o site, e abrir um navegador. Precisa do Playwright instalado no computador (não vem com a app).
 */
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { inspect } from 'node:util';
import { Jogo, type Cor } from '../src/regras/jogo.ts';

const TIPOS: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.wav': 'audio/wav', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};
const BASE = '/chess-openings-training/';

export interface Site {
  url: string;
  /** Troca a versão que está no ar, como numa publicação. */
  publicar(dist: string): void;
  fechar(): void;
}

export async function servir(dist: string): Promise<Site> {
  let pasta = dist;
  const servidor = createServer((pedido, resposta) => {
    const caminho = decodeURIComponent(new URL(pedido.url!, 'http://x').pathname);
    const ficheiro = join(pasta, normalize(caminho.replace(BASE, '/')).replace(/\/$/, '/index.html'));
    if (!caminho.startsWith(BASE) || !existsSync(ficheiro) || !statSync(ficheiro).isFile()) return void resposta.writeHead(404).end();
    resposta.writeHead(200, { 'content-type': TIPOS[extname(ficheiro)] ?? 'text/plain', 'cache-control': 'no-cache' });
    createReadStream(ficheiro).pipe(resposta);
  });
  await new Promise<void>((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  return {
    url: `http://localhost:${(servidor.address() as AddressInfo).port}${BASE}`,
    publicar: (nova) => void (pasta = nova),
    fechar: () => void servidor.close(),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- O Playwright não faz parte das dependências da app.
export const { chromium, devices } = createRequire(import.meta.url)('playwright') as any;

/** Uma partida inventada, já analisada, com um erro e os textos mais compridos: mates contra ti. */
const LANCES = 'e2e4 e7e5 f2f4 e5f4 g1h3 d8h4 g2g3 f4g3 h3g1 g3g2'.split(' ');
export const PARTIDA_DE_ENSAIO = {
  id: 'ensaio1', quando: Date.UTC(2026, 11, 1), cor: 'brancas', resultado: 'perdi', lances: LANCES.join(' '),
  analise: { pontos: [20, 20, 20, 20, 0, -600, -9996, -9998, -9998, -9999, -9999], melhores: [...LANCES, '-'].map(() => 'g1f3').join(' ') },
  erros: 1, vistos: 0,
};
/** A mesma, já revista: abre logo no resumo. */
export const PARTIDA_REVISTA = { ...PARTIDA_DE_ENSAIO, id: 'ensaio2', vistos: 1 };
/** Também inventada: ele erra à 2.ª jogada, ficas a ganhar, e à 4.ª dás a dama. Traz o relógio, e os teus erros foram à pressa. */
export const PARTIDA_QUE_FUGIU = {
  id: 'ensaio3', quando: Date.UTC(2026, 11, 2), cor: 'brancas', resultado: 'perdi', lances: 'e2e4 e7e5 d1h5 g8f6 h5e5 f8e7 e5e7 d8e7',
  analise: {
    pontos: [20, 20, 20, -200, 600, 600, 600, -700, -700],
    melhores: 'e2e4 e7e5 g1f3 b8c6 h5e5 f8e7 b1c3 d8e7 b1c3',
    sequencias: { 4: 'h5e5 f8e7 b1c3 e8g8', 7: 'd8e7 b1c3 e7e4' },
  },
  ritmo: '600', relogio: [5970, 5900, 5940, 5800, 5910, 5700, 5890, 5600], erros: 2, vistos: 2, oportunidades: 0,
};
/** Inventada: sais da Caro-Kann com um erro. Falta analisá-la. */
export const PARTIDA_COM_SAIDA = { id: 'ensaio4', quando: Date.UTC(2026, 11, 3), cor: 'pretas', resultado: 'perdi', lances: 'e2e4 c7c6 d2d4 d7d5 e4e5 g7g5 c1g5 h7h6 g5h4 a7a6' };
export const CHAVE_DAS_PARTIDAS = 'treino-de-aberturas.partidas';

/* eslint-disable @typescript-eslint/no-explicit-any -- As páginas são do Playwright, que não tem tipos aqui. */

/** Abre uma página da app, como se se tocasse nos botões até lá. */
export async function irPara(pagina: any, destino: Record<string, unknown>): Promise<void> {
  await pagina.evaluate((nova: unknown) => {
    history.replaceState({ pagina: nova, nivel: 1, altura: 0 }, '');
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  }, destino);
  await pagina.waitForTimeout(450);
}

/** A primeira visita: escolhe o nível 400. */
export async function escolherNivel(pagina: any): Promise<void> {
  await pagina.locator('button', { hasText: /^400/ }).click();
  await pagina.locator('button', { hasText: 'Treinar nos 400' }).click();
}

/** Faz uma jogada com o rato ou com o dedo, no tabuleiro que está à vista. */
export async function jogar(pagina: any, uci: string): Promise<void> {
  const deLado = await pagina.locator('.tabuleiro.orientation-black, .tabuleiro .orientation-black').count();
  const tabuleiro = pagina.locator('.tabuleiro cg-board');
  await tabuleiro.scrollIntoViewIfNeeded(); // Espera que a página pare, se estiver a deslizar.
  const caixa = await tabuleiro.boundingBox();
  for (const casa of [uci.slice(0, 2), uci.slice(2, 4)]) {
    const [coluna, fila] = [casa.charCodeAt(0) - 97, Number(casa[1]) - 1];
    const [x, y] = deLado ? [7 - coluna, fila] : [coluna, 7 - fila];
    await pagina.mouse.click(caixa.x + ((x + 0.5) * caixa.width) / 8, caixa.y + ((y + 0.5) * caixa.height) / 8);
    await pagina.waitForTimeout(80);
  }
}

/** Conforme o que o bot jogou, uma jogada marcada antes podia ser ilegal: experimenta as tuas peças até uma servir. Falso se nenhuma der. */
export async function jogarQualquer(pagina: any): Promise<boolean> {
  const antes: number = await pagina.locator('.jogadas button').count();
  const tabuleiro = pagina.locator('.tabuleiro cg-board');
  await tabuleiro.scrollIntoViewIfNeeded();
  // Se a página ainda estiver a deslizar, os toques iam parar ao botão de voltar.
  for (let y = NaN, agora = (await tabuleiro.boundingBox()).y; y !== agora; agora = (await tabuleiro.boundingBox()).y) await ((y = agora), pagina.waitForTimeout(80));
  /** O meio de cada um dos elementos. */
  const meios = (seletor: string): Promise<{ x: number; y: number }[]> =>
    pagina.evaluate(async (s: string) => {
      // Com o computador ocupado, as casas só aparecem no desenho seguinte.
      await new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto)));
      const cor = document.querySelector('.tabuleiro.orientation-black, .tabuleiro .orientation-black') ? 'black' : 'white';
      const { left, right, top, bottom } = document.querySelector('.tabuleiro cg-board')!.getBoundingClientRect();
      return [...document.querySelectorAll(s.replace('MINHAS', cor))]
        .map((e) => e.getBoundingClientRect())
        .map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))
        // O chessground guarda casas escondidas, fora do tabuleiro, para as usar outra vez.
        .filter(({ x, y }) => x > left && x < right && y > top && y < bottom);
    }, seletor);
  for (const peca of await meios('.tabuleiro cg-board piece.MINHAS')) {
    await pagina.mouse.click(peca.x, peca.y);
    const [alvo] = await meios('.tabuleiro square.move-dest');
    if (!alvo) continue;
    await pagina.mouse.click(alvo.x, alvo.y);
    const feita = pagina.waitForFunction((n: number) => document.querySelectorAll('.jogadas button').length > n, antes, { timeout: 5000 });
    if (await feita.then(() => true, () => false)) return true;
  }
  return false;
}

/**
 * Uma partida do princípio, com as jogadas dos dois em UCI. As que não são do teu lado são as respostas do bot, menos as
 * primeiras `jaFeitas`, se a partida começar a meio.
 */
export type PartidaCerta = readonly [tuaCor: Cor, lances: string, jaFeitas?: number];

/**
 * Um bot que responde sempre o mesmo, para um ensaio poder ter as jogadas marcadas. Só se troca a escolha dele: quem diz
 * quanto vale cada jogada continua a ser o Stockfish. Numa posição que não esteja nas partidas, o ensaio falha e diz qual é.
 * Serve para os bots até 1300. A partir daí é o próprio Stockfish a escolher. Com `aPensarMs`, parece que está a pensar,
 * para se poder voltar atrás ou pedir a melhor a meio.
 */
export async function botDeRespostas(contexto: any, partidas: readonly PartidaCerta[], aPensarMs = 300): Promise<void> {
  const respostas: Record<string, string> = {};
  for (const [tuaCor, lances, jaFeitas = 0] of partidas) {
    const jogo = new Jogo();
    for (const [i, uci] of lances.split(' ').entries()) {
      const { chave, vez } = jogo;
      if (vez !== tuaCor && i >= jaFeitas) {
        if ((respostas[chave] ?? uci) !== uci) throw new Error(`O bot tinha duas respostas em ${chave}: ${respostas[chave]} e ${uci}`);
        respostas[chave] = uci;
      }
      if (!jogo.jogarUci(uci)) throw new Error(`Jogada impossível: ${uci}, em "${lances}"`);
    }
  }
  // O livro do adversário realista tira as jogadas à sorte. Com um que não tem nada para aqui, ele pergunta sempre ao motor.
  await contexto.route(/\/faixa-\d+-[^/]*\.js$/, (rota: any) =>
    rota.fulfill({ contentType: 'text/javascript', body: 'export default { livro: "(a4 1)" };' }),
  );
  await contexto.addInitScript(([certas, espera]: [Record<string, string>, number]) => {
    window.Worker = class extends Worker {
      #quantas = 1;
      #chave = '';
      #responder: (() => void) | null = null;

      override postMessage(comando: string): void {
        // Só o bot pede as contas de todas as jogadas: os outros querem saber a melhor.
        this.#quantas = Number(/MultiPV value (\d+)/.exec(comando)?.[1] ?? this.#quantas);
        if (comando.startsWith('position fen ')) this.#chave = comando.split(' ').slice(2, 6).join(' ');
        if (comando === 'stop' && this.#responder) return this.#responder();
        if (!comando.startsWith('go') || this.#quantas === 1) return super.postMessage(comando);
        const uci = certas[this.#chave];
        if (!uci) return void setTimeout(() => { throw new Error(`O bot do ensaio não tem resposta para ${this.#chave}`); });
        const relogio = setTimeout(() => this.#responder?.(), espera);
        this.#responder = () => {
          clearTimeout(relogio);
          this.#responder = null;
          this.dispatchEvent(new MessageEvent('message', { data: `info depth 8 multipv 1 score cp 0 pv ${uci}\nbestmove ${uci}` }));
        };
      }
    };
  }, [respostas, aPensarMs] as [Record<string, string>, number]);
}

/**
 * O ícone da casa, o que está no texto por baixo do tabuleiro, e esse texto. Os ícones vêm como estão desenhados: se
 * forem iguais, dizem o mesmo.
 */
export const iconeETexto = (pagina: any): Promise<{ naCasa: string; noTexto: string; texto: string }> =>
  pagina.evaluate(async () => {
    // Com o computador ocupado, o tabuleiro demora a desenhar-se. Se ao fim de um segundo não houver ícone, é porque não há.
    for (let i = 0; i < 20 && !document.querySelector('.tabuleiro .sinal-na-casa'); i++) await new Promise((pronto) => setTimeout(pronto, 50));
    const desenho = (onde: string) => [...document.querySelectorAll(`${onde} path`)].map((p) => `${p.getAttribute('d')} ${p.getAttribute('fill')}`).join('|');
    const texto = document.querySelector('.faixa .efeito .selo')?.textContent ?? '';
    return { naCasa: desenho('.tabuleiro .sinal-na-casa'), noTexto: desenho('.faixa .efeito .sinal'), texto };
  });

/** Onde ficam as provas de um ensaio que falhou. Não vai para o repositório. */
const FALHADOS = 'ensaios-falhados';

/**
 * Guarda uma captura e um texto com o que correu mal: o erro, os erros da página, e o que estava no ecrã. Devolve um erro
 * que diz onde ficaram. Há falhas que só aparecem uma vez, e sem isto não se percebia a causa.
 */
export async function guardarFalha(nome: string, pagina: any, erro: Error, daPagina: readonly string[]): Promise<Error> {
  mkdirSync(FALHADOS, { recursive: true });
  const sitio = join(FALHADOS, `${nome}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  const noEcra = await pagina
    .evaluate(() => {
      const textos = (seletor: string) =>
        [...document.querySelectorAll<HTMLElement>(seletor)].filter((e) => e.offsetParent).map((e) => e.innerText.replace(/\s+/g, ' ').trim());
      return { mensagem: textos('.mensagem'), botoes: textos('.barra .botoes button'), jogadas: textos('.jogadas button'), ecra: textos('main').join(' ') };
    })
    .catch((e: Error) => `Não consegui ler o ecrã: ${e.message}`);
  const captura = await pagina.screenshot({ path: `${sitio}.png` }).then(() => `${sitio}.png`, (e: Error) => `sem captura (${e.message})`);
  writeFileSync(`${sitio}.txt`, inspect({ erro, errosDaPagina: daPagina, noEcra }, { depth: 5, maxStringLength: null, breakLength: 120 }));
  return new Error([`${nome}: ${erro.message}`, ...daPagina, `Vê ${captura} e ${sitio}.txt`].join('\n'), { cause: erro });
}

/** As setas e os sinais que estão no tabuleiro: "e2 g3 castigo". */
export const sinaisNoTabuleiro = (pagina: any): Promise<string[]> =>
  pagina.evaluate(() =>
    [...document.querySelectorAll('.tabuleiro svg [cgHash]')].map((g) =>
      (g.getAttribute('cgHash')!.match(/\b[a-h][1-8]\b|pista|melhor|castigo|custom/g) ?? []).join(' '),
    ),
  );

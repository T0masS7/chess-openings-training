/**
 * O que os ensaios no navegador têm em comum: servir uma ou mais versões da app no mesmo endereço, como
 * se fosse o site, e abrir um navegador. Precisa do Playwright instalado no computador (não vem com a app).
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';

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
export const CHAVE_DAS_PARTIDAS = 'treino-de-aberturas.partidas';

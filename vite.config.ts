import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Caminhos relativos: a app funciona em qualquer subpasta (ex.: GitHub Pages).
  base: './',
  plugins: [
    {
      // Em desenvolvimento, o Vite serve os JSON como código, e o navegador recusa-os se se pedir "json".
      name: 'json-em-desenvolvimento',
      apply: 'serve',
      enforce: 'pre',
      transform: (codigo) => codigo.replaceAll(/(import\([^()]+\.json'), \{ with: \{ type: 'json' \} \}\)/g, '$1)'),
    },
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      manifest: {
        name: 'Treino de Aberturas',
        short_name: 'Aberturas',
        description: 'Treina aberturas de xadrez contra um bot.',
        lang: 'pt-PT',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#1d2421',
        theme_color: '#1d2421',
        icons: [
          { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Tudo o que a app usa, incluindo o Stockfish (1,8 MB) e os sons, fica guardado no aparelho.
        globPatterns: ['**/*.{html,js,css,wasm,png,svg,wav}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // Uma versão nova entra logo ao serviço e aparece da próxima vez que abrires a app.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  test: { include: ['testes/**/*.test.ts'] },
});

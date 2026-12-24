/** Ícones desenhados pela app: são iguais em todos os aparelhos e funcionam sem internet. */
const CAMINHOS = {
  definicoes:
    'M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.6 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1l.4 2.5h4l.4-2.5c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4zM13 15.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4z',
  voltar: 'M15.5 4.5 8 12l7.5 7.5 1.8-1.8L11.6 12l5.7-5.7z',
  jogar: 'M8 5v14l11-7z',
  // Um calendário com um visto.
  hoje: 'M7 2.5h2v2h6v-2h2v2h3.5v16h-17v-16H7zM5.5 9v9.5h13V9zM11 17.2l-3-3 1.4-1.4 1.6 1.6 3.9-3.9 1.4 1.4z',
  // Uma seta a voltar atrás.
  erro: 'M12 5V1.5L6.5 6.5 12 11.5V8a5.5 5.5 0 1 1-5.5 5.5h-3A8.5 8.5 0 1 0 12 5z',
  // Uma peça de puzzle.
  puzzle:
    'M9.6 4.6a2.4 2.4 0 1 1 4.8 0c0 .5-.1.9-.4 1.4h5V11c.5-.3.9-.4 1.4-.4a2.4 2.4 0 1 1 0 4.8c-.5 0-.9-.1-1.4-.4v5.5h-5.5c.3-.5.4-.9.4-1.4a2.4 2.4 0 1 0-4.8 0c0 .5.1.9.4 1.4H4V15c.5.3.9.4 1.4.4a2.4 2.4 0 1 0 0-4.8c-.5 0-.9.1-1.4.4V6h6c-.3-.5-.4-.9-.4-1.4z',
  // Um tabuleiro de quatro casas.
  aberturas: 'M3.5 3.5h17v17h-17zM5.5 5.5V12H12V5.5zM12 12v6.5h6.5V12z',
  // Um alvo.
  praticar:
    'M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  // Um triângulo de aviso.
  perigo: 'M12 3 22.5 21h-21zM12 7 5 19h14zM11 10.5h2v4.5h-2zM11 16.2h2v1.8h-2z',
  // Uma escada a subir.
  sequencia: 'M3 20.5v-5h5v-5h5v-5h8v3h-5v5h-5v5H6v2z',
  // Um visto.
  certo: 'M9.2 16.6 4.6 12l-2 2 6.6 6.6L22 7.8l-2-2z',
  // Uma torre.
  final: 'M5 3h3v2.5h2.5V3h3v2.5H16V3h3v6l-2.5 2v6H19v4H5v-4h2.5v-6L5 9zM9.5 11v6h5v-6z',
  // Um apito de treinador.
  treinador:
    'M9 8.5h12.5v4.2h-6.1A6.5 6.5 0 1 1 9 8.5zM9 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10.6 2.5h2v3.8h-2zM5.3 3.7l1.8-.8 1.5 3.4-1.8.8zM16.1 2.9l1.8.8-1.5 3.4-1.8-.8z',
  // Uma lupa.
  partidas:
    'M10.5 3a7.5 7.5 0 0 1 6 12l5 5-1.6 1.6-5-5A7.5 7.5 0 1 1 10.5 3zM10.5 5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z',
  // Uma casa marcada numa grelha.
  coordenadas: 'M3.5 3.5h17v17h-17zM5.5 5.5v3.7h3.7V5.5zM10.7 5.5v3.7h7.8V5.5zM5.5 10.7v7.8h3.7v-7.8z',
  // Três barras a crescer.
  progresso: 'M4 13h4v7.5H4zM10 8.5h4v12h-4zM16 3.5h4v17h-4z',
  // Duas setas que se cruzam.
  misturar: 'M3 6h4.2l9 10H18v-2.5l4 3.5-4 3.5V18h-2.7l-9-10H3zM18 3.5 22 7l-4 3.5V8h-1.8l-2.4 2.7-1.4-1.5L15.3 6H18zM3 16h3.3l2.5-2.8 1.3 1.5L7.2 18H3z',
  inicio: 'M6 5h2.5v14H6zM19 5v14l-9.5-7z',
  anterior: 'M16.5 5v14L7 12z',
  seguinte: 'M7.5 5v14l9.5-7z',
  fim: 'M15.5 5H18v14h-2.5zM5 5v14l9.5-7z',
  som: 'M3 9.5v5h4l5 4.5V5L7 9.5zM15 8.5v7a4 4 0 0 0 0-7zM15 4.2v2.1a6 6 0 0 1 0 11.4v2.1a8 8 0 0 0 0-15.6z',
  semSom:
    'M3 9.5v5h4l5 4.5V5L7 9.5zM21.5 9.4 20.1 8l-2.6 2.6L14.9 8l-1.4 1.4 2.6 2.6-2.6 2.6 1.4 1.4 2.6-2.6 2.6 2.6 1.4-1.4-2.6-2.6z',
} as const;

export type NomeDoIcone = keyof typeof CAMINHOS;

const SVG = 'http://www.w3.org/2000/svg';

export function icone(nome: NomeDoIcone): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icone');
  // Quem dá o nome ao botão é o texto ou o aria-label, nunca o desenho.
  svg.setAttribute('aria-hidden', 'true');
  const caminho = document.createElementNS(SVG, 'path');
  caminho.setAttribute('d', CAMINHOS[nome]);
  caminho.setAttribute('fill-rule', 'evenodd');
  svg.append(caminho);
  return svg;
}

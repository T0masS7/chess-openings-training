import { el } from './dom.ts';

/** Descarrega um texto como ficheiro. */
export function guardarFicheiro(nome: string, texto: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const ligacao = el('a', { href: url, download: nome });
  document.body.append(ligacao);
  ligacao.click();
  ligacao.remove();
  // Dá tempo ao navegador para começar a descarregar.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** No telemóvel abre o menu de partilha; nos outros, descarrega. Devolve falso se desististe. */
export async function partilharFicheiro(nome: string, texto: string, tipo: string): Promise<boolean> {
  const dados = { files: [new File([texto], nome, { type: tipo })] };
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(dados)) {
    try {
      await navigator.share(dados);
      return true;
    } catch (erro) {
      if (erro instanceof DOMException && erro.name === 'AbortError') return false;
      // O menu não abriu: descarrega-se como no computador.
    }
  }
  guardarFicheiro(nome, texto, tipo);
  return true;
}

/** Abre a escolha de ficheiro e entrega o conteúdo. */
export function pedirFicheiro(aceita: string, aoLer: (texto: string, nome: string) => void): void {
  const entrada = el('input', { type: 'file', accept: aceita, hidden: true });
  entrada.addEventListener('change', async () => {
    const ficheiro = entrada.files?.[0];
    if (ficheiro) aoLer(await ficheiro.text(), ficheiro.name);
    entrada.remove();
  });
  document.body.append(entrada);
  entrada.click();
}

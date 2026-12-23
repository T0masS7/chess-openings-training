import type { Ligacao } from './motor.ts';

const CAMINHO = 'motor/stockfish-19-lite-single.js';

/** Stockfish num Web Worker, para o ecrã nunca ficar preso enquanto ele pensa. */
export function ligacaoWorker(): Ligacao {
  const worker = new Worker(new URL(CAMINHO, document.baseURI));
  return {
    enviar: (comando) => worker.postMessage(comando),
    ouvir(aoReceber, aoFalhar) {
      worker.onmessage = (e: MessageEvent<unknown>) => {
        for (const linha of String(e.data).split('\n')) aoReceber(linha.trim());
      };
      worker.onerror = (e) => aoFalhar(new Error(e.message || 'O Stockfish não arrancou.'));
    },
    fechar: () => worker.terminate(),
  };
}

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { Ligacao } from '../src/motor/motor.ts';

const MOTOR = fileURLToPath(new URL('../public/motor/stockfish-19-lite-single.js', import.meta.url));

/** O mesmo Stockfish da app, mas num processo do Node (para scripts e testes). */
export function ligacaoNode(): Ligacao {
  const processo = spawn(process.execPath, [MOTOR], { stdio: ['pipe', 'pipe', 'inherit'] });
  return {
    enviar: (comando) => processo.stdin.write(`${comando}\n`),
    ouvir(aoReceber, aoFalhar) {
      let resto = '';
      processo.stdout.setEncoding('utf8').on('data', (texto: string) => {
        const linhas = (resto + texto).split('\n');
        resto = linhas.pop()!;
        for (const linha of linhas) aoReceber(linha.trim());
      });
      processo.on('error', aoFalhar);
      processo.on('exit', (codigo) => aoFalhar(new Error(`O motor fechou (código ${codigo}).`)));
    },
    fechar: () => processo.kill(),
  };
}

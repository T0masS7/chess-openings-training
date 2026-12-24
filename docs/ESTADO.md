# Estado da versão 7

Este ficheiro serve para continuar o trabalho a meio. Atualiza-se no fim de cada etapa. O plano completo e aprovado está
em [PLANO-V7.md](PLANO-V7.md). As 13 armadilhas, tal como chegaram, estão em `docs/recebido/armadilhas.pgn`.

## Partes

- **7.0** (`claude/v7-0-partidas`): perceber as minhas partidas.
- **7.1** (`claude/v7-1-armadilhas`): repertório e armadilhas.
- **7.2** (`claude/v7-2-treino`): treino mais real.

Cada parte tem um branch. Publica-se com push normal na `main`, só com tudo verde e depois de um revisor independente.
Há uma tarefa agendada, de hora a hora, que retoma o trabalho se ele parar. Apaga-se no fim.

## Peso e tempo de análise

| Versão | `dist` | Comprimida (tar.gz) | Analisar 80 meias-jogadas |
|---|---|---|---|
| 6.2.0 | 3 626 854 bytes | 1 956 137 bytes | 4,4 s (9 em 10 até 7,2 s) |
| 7.0.0 | por medir | por medir | 5,8 s (9 em 10 até 10,9 s) |

O tempo é de 12 partidas do Lichess entre 500 e 900, com um só motor neste computador (`npm run tempo`). Num telemóvel
demora mais. A 7.0 demora mais porque também vê com calma os erros dele.

## 7.0

- [x] A. Página que alarga com textos longos. `npm run larguras` abre 16 ecrãs em 6 larguras (precisa do Playwright)
- [x] B1. Sequência do motor e motivo (`src/explicar/`). Ver "Prova do motivo"
- [x] B2. Ícones na casa (`src/interface/sinais.ts`) e setas próprias (`Tabuleiro.sinais`)
- [x] B3. Painel "Porquê?" (`src/interface/painel-porque.ts`) na revisão, nos erros, contra o bot e nas linhas. `npm run porque` experimenta-o no navegador. Contra o bot falta ensaiar
- [x] C1. Contas do resumo: precisão, contagens, fases, oportunidades perdidas (`src/partidas/precisao.ts`, `fases.ts`, `resumo.ts`)
- [x] C2. Análise dos dois lados e campos novos guardados (relógio, tipos de erro, `espelho-4`)
- [ ] C3. Rating calibrado
- [x] C4. Ecrã do resumo (`src/interface/resumo-partida.ts` e `fim-da-partida.ts`), na revisão e contra o bot. `npm run resumo`
  experimenta-o no navegador. Falta pôr lá o rating
- [ ] Revisor independente, ensaio de migração e publicação

### Prova do motivo (meta: 90%)

Puzzles do Lichess que não serviram para afinar as regras. Mate, garfo e descoberta comparam-se com os temas do
Lichess (`npm run motivos`). Os outros três, que o Lichess marca mal ou não tem, confirmam-se no tabuleiro e no
Stockfish a pensar mais fundo (`npm run confirmar-motivos`): a frase é verdade, e ganha mesmo o material?

| Motivo | Certo | Casos |
|---|---|---|
| Mate | 99,8% | 3125 |
| Ataque à descoberta | 94,3% | 280 |
| Garfo | 91,1% | 664 |
| Cravada | 96,2% | 53 |
| Peça sem defesa | 96,0% | 100 |
| Material | 98,0% | 100 |

Só pelos temas do Lichess, "peça sem defesa" ficava em 73% e "cravada" em 81%. A mensagem do commit 8a2f196 diz
"provado", mas nessa altura faltava ainda a segunda medição, que é esta.

## 7.1

- [ ] D. Linhas novas da London e da Caro-Kann
- [ ] E. Armadilhas

## 7.2

- [ ] F. Adversário realista
- [ ] G. 10 jogadas seguras
- [ ] H. Castiga o erro
- [ ] I. Resumo da semana
- [ ] J. As três ideias

## Próximo passo

7.0, etapa C3: `npm run calibrar` mede as 1000 partidas de `npm run amostra` (fica fora do repositório). Com as medidas,
escrever `src/partidas/rating.ts` e mostrar o rating em `src/interface/fim-da-partida.ts` (hoje vai lá uma lista vazia).

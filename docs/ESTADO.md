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
| 6.2.0 | 3 626 854 bytes | 1 956 137 bytes | por medir com o mesmo ensaio |

## 7.0

- [x] A. Página que alarga com textos longos. `npm run larguras` abre 16 ecrãs em 6 larguras (precisa do Playwright)
- [ ] B1. Sequência do motor e motivo (`src/explicar/`)
- [ ] B2. Ícones na casa e setas próprias no tabuleiro
- [ ] B3. Painel "Porquê?" na revisão, nos erros, contra o bot e nas linhas
- [ ] C1. Contas do resumo: precisão, contagens, fases, oportunidades perdidas
- [ ] C2. Análise dos dois lados e campos novos guardados (relógio, tipos de erro, `espelho-4`)
- [ ] C3. Rating calibrado
- [ ] C4. Ecrã do resumo
- [ ] Revisor independente, ensaio de migração e publicação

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

7.0, etapa B1: `src/explicar/sequencia.ts` e `src/explicar/motivo.ts`, com testes.

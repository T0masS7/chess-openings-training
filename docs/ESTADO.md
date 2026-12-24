# Estado da versão 6

Este ficheiro serve para continuar o trabalho a meio. Atualiza-se no fim de cada etapa.

## Plano, em poucas palavras

- **6.0** (`claude/v6-0-aprender`): calendário de revisões, linhas novas explicadas, ecrã de progresso, sons novos.
- **6.1** (`claude/v6-1-niveis`): níveis 400 a 2000, cerca de 100 linhas novas, 6000 puzzles.
- **6.2** (`claude/v6-2-jogos`): importar e rever partidas, praticar, coordenadas, sequência, e quatro ideias:
  jogar com treinador, "O que está em perigo?" (prioritária, entra no treino de hoje), "O que te jogam a ti" e
  "O teu ponto fraco".

Cada parte tem um branch. Publica-se com push normal na `main`, só com tudo verde e depois de um revisor independente.
Antes de publicar a 6.1, gravar `docs/LINHAS-V6.md` com as linhas novas e alongadas (jogadas, nível, avaliação, fonte).
No fim: `docs/RELATORIO.md`, capturas e a tabela das linhas novas.

## Peso

| Versão | `dist` | Comprimida (tar.gz) |
|---|---|---|
| 5.0.0 | 2 678 877 bytes | 1 533 143 bytes |
| 6.0.0 | 2 929 657 bytes | 1 722 662 bytes |
| 6.1.0 | 3 574 600 bytes | 1 936 971 bytes |
| 6.2.0 | 3 626 854 bytes | 1 956 137 bytes |

## 6.0

- [x] 0. Linhas e progresso da versão 5 guardados em `testes/dados/`
- [x] A. Calendário (`src/progresso/calendario.ts`), diário, espelho das datas, cópia do progresso da versão 5
- [x] B. Aprender uma linha nova: ver, com ajuda, sozinho (`ecra-aprender.ts`; o tabuleiro comum está em `mesa.ts`)
- [x] C. Ecrã de progresso, lembrete para exportar, início com um botão grande e quatro pequenos, 5/10/20 minutos
- [x] D. Sons (`scripts/gerar-sons.py`), Madeira seca e Madeira cheia
- [x] Revisor independente (6 problemas a sério e 10 pequenos, todos corrigidos) e ensaio da 5 para a 6 no navegador
- [x] Publicação (push normal na `main`)

## 6.1

- [x] E. Níveis (`src/niveis/`, `docs/NIVEIS.md`): escolha do nível, linhas cortadas que crescem, pausa e "Mantê-las ativas", sugestão de subir. As 152 linhas estão classificadas (`npm run niveis`)
- [x] F. 130 linhas novas (13 aberturas ou grupos) e 12 alongadas com `[Origem]`; ao todo 282. Fontes, níveis, avaliações e nomes feitos; `docs/LINHAS-V6.md` escrito. Ligar uma abertura de 1.e4 sugere os grupos que faltam
- [x] G. 6000 puzzles em 7 faixas (`src/puzzles/faixas/`), 6 temas novos, tema à escolha ou misturados, nível até 2400. Os 2040 antigos ficaram
- [x] Revisor independente (nada grave; 5 problemas médios, cerca de 20 textos e 7 pequenos, corrigidos quase todos) e ensaio da 5 e da 6.0 para a 6.1
- [x] Publicação (push normal na `main`)

## 6.2

- [x] H. Importar partidas (`src/partidas/`): Chess.com pelo nome, ou PGN. Só acabadas, últimas 100, só no aparelho
- [x] I. Rever (`ecra-rever.ts`): onde saiu do repertório, parar em cada erro, os 3 piores para "Os meus erros"
- [x] J. Mates e finais contra o motor (`src/praticar/finais.ts`)
- [x] K. Coordenadas
- [x] L. Sequência
- [x] M. Jogar com treinador, "O que está em perigo?" (no treino de hoje), "O que te jogam" e "O teu ponto fraco"
- [x] Corrigida a barra de vantagem, que desde a 6.0 estava parada no treino das linhas (`mesa.ts`)
- [x] Revisor independente: nada grave, 5 problemas médios, 14 pequenos e 5 textos. Corrigidos, menos um que só ficou avisado no ecrã
- [x] Ensaio da 5, da 6.0 e da 6.1 para a 6.2, com um separador antigo aberto e sem internet
- [x] Publicação (push normal na `main`)

O Chess.com recusa pedidos feitos a partir do sítio onde a app foi feita (403). A importação foi testada com
respostas a fingir, no formato da API. Falta experimentar com um nome a sério, num telemóvel ou PC.

## Próximo passo

A versão 6 está completa e publicada. O resumo está em `docs/RELATORIO.md`. Falta só o que tem de ser feito fora daqui:
importar partidas com um nome a sério do Chess.com e experimentar num iPhone.

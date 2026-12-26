# Relatório da versão 7.5

Progresso à vista, "Porquê?" em qualquer jogada, precisão mais honesta e o resumo primeiro. **O Elo ficou escondido:** a conta nova não passou no teste combinado. As linhas, os níveis, o motor e as datas de revisão não mudaram. O relatório anterior está em [RELATORIO-V7.4.md](RELATORIO-V7.4.md).

## O que mudou para ti

**Ver que estás a progredir**

- A barra tem duas partes: sabidas (escuro) e a aprender (claro). Mexe logo no primeiro treino.
- Cada linha diz em que passo vai e quando volta: "1 de 3 · Volta amanhã".
- No fim de cada linha, a app diz o que mudou. Se não contou por ainda não ser o dia, também diz.
- Uma linha acabada conta, mesmo que feches a app logo a seguir. **Antes podia perder-se:** com uma jogada fora da linha, a app esperava pelo motor antes de guardar.

**"Porquê?" em qualquer jogada**

- Tocas numa jogada, tua ou dele, e vês a melhor com seta verde, o motivo e as duas sequências. Vale na revisão, no resumo e no fim das partidas contra o bot.
- A meio de uma partida, tocas no texto da jogada ("Imprecisa: Cf3") e pedes a melhor. A app pergunta antes, porque conta como ajuda.
- Nos erros por resolver, primeiro tentas tu.

**Resumo primeiro**

- Acabada a análise ou a partida, abre um ecrã com o gráfico, a precisão, a tabela das jogadas dos dois, as três fases e o que mais custou.
- Contra o bot, abre 1,5 s depois do fim. Se tocares em alguma coisa antes, não abre: fica o botão "Resumo".
- Tocar num número da tabela leva-te a essas jogadas, uma a uma.

**Precisão**

- Em destaque, a das jogadas com a partida por decidir. Ao lado, o normal para o teu nível: 65 aos 400, 69 aos 700 e 73 aos 1000. Mais abaixo, a da partida toda.
- As partidas já analisadas mudam sozinhas.

## O Elo, antes e depois

Tínhamos combinado um travão: só pelas jogadas, a conta nova tinha de falhar menos do que a antiga entre 400 e 1000. **Não falha, e por isso o Elo e o "dentro do teu nível" não aparecem em lado nenhum.** Medi com 2322 partidas públicas do Lichess. As da tabela não serviram para achar os números.

| | Antes | Depois: só as jogadas | Depois: com o Elo do adversário | Depois: com o meu Elo |
|---|---|---|---|---|
| **Uma partida** (515) | | | | |
| 2 em cada 3 falham por menos de | 605 | **652** | 73 | 49 |
| Dá mais de 400 a mais | 30% | **38%** | 1% | 0% |
| O Elo certo está no intervalo | – | 63% | 97% | 100% |
| **5 partidas** (45 pessoas) | | | | |
| 2 em cada 3 falham por menos de | 464 | **545** | 110 | 83 |
| Dá mais de 400 a mais | 27% | 24% | 2% | 0% |
| O Elo certo está no intervalo | – | 58% | 93% | 100% |
| **10 partidas** (45 pessoas) | | | | |
| 2 em cada 3 falham por menos de | 435 | 419 | 119 | 100 |
| Dá mais de 400 a mais | 20% | 18% | 0% | 0% |
| O Elo certo está no intervalo | – | 64% | 89% | 96% |

- **O travão era a coluna "só as jogadas" contra a "antes".** Numa partida e em 5, a conta nova falha mais. Com 10, fica
  quase igual, e com 45 pessoas essa diferença não diz nada.
- **As duas últimas colunas não provam nada:** já sabem o teu Elo ou o do adversário, e por isso quase não falham.
- **Porque é que não melhorou?** O mais provável: a conta nova deita fora as jogadas com a partida decidida e as das linhas.
  Isso corrige casos como o da dama dada à 6.ª jogada, mas sobram menos jogadas, e com menos jogadas a sorte pesa mais.

A conta fica no código, e volta com uma linha (`MOSTRAR_ELO`). A tabela para todos os níveis está em [NIVEIS.md](NIVEIS.md#quanto-falha).

## Capturas

![No telemóvel: o resumo, o "Porquê?", as aberturas e uma variante](capturas/v75-telemovel.webp)

![No PC: o resumo e o "Porquê?"](capturas/v75-pc.webp)

A partida é uma pública do Lichess, sem nomes. O progresso é inventado.

## Como foi testado

- `npm test`: 1029 testes, todos verdes (eram 970 na 7.4.1).
- No navegador, no PC e no telemóvel, todos verdes: `larguras` (32 ecrãs em 6 larguras), `fluidez`, `movimento`, `resumo`, `atras`, `migracao`, `porque`, `contra` (20 aberturas), `praticar`, `armadilhas` e `fechar` (novo).
- `migracao`: da 7.2, da 7.3 e da 7.4.1 para a 7.5, com um separador antigo aberto e sem internet, sem perder nada.
- `fechar`: acaba uma linha, fecha logo a app e volta a abri-la, num separador e como app instalada. A linha conta, no dia certo, e só uma vez.

| Fluidez, com o processador 4 vezes mais lento | PC, 7.4.1 | PC, 7.5 | Telemóvel, 7.4.1 | Telemóvel, 7.5 |
|---|---|---|---|---|
| Trabalho para juntar uma jogada | 138 ms | 134 ms | 130 ms | 144 ms |
| Trabalho a andar depressa com as setas | 28 ms | 32 ms | 28 ms | 28 ms |

Está igual, dentro do que varia de medida para medida. No telemóvel, com as setas, a primeira medida deu pior. Repeti-a 6 vezes a alternar as duas versões, e deu o mesmo nas duas: é esse o valor da tabela.

Peso da app: 4 155 564 bytes (mais 18 KB do que a 7.4.1). Comprimida, 2 154 529.

## O que o revisor independente encontrou

Leu o código todo e experimentou a app no navegador. Encontrou 12 pontos, 1 deles grave. As correções foram verificadas por mim, com testes novos; o revisor não as voltou a ver.

| Ponto | O que fiz |
|---|---|
| **Grave:** o cartão da abertura, no resumo, dizia a resposta de um erro por resolver ("a tua linha era 3...Bf5") | Corrigido: diz "a tua linha era outra" até o resolveres |
| Se a mesma posição aparecesse duas vezes, a primeira dizia a resposta da segunda | Corrigido: a regra vale por posição |
| Depois de "Voltar ao jogo", o botão da pista ficava desligado | Corrigido |
| A pergunta "Queres ver a melhor?" fugia quando o bot jogava | Corrigido, e só conta como ajuda quando a vês |
| Ao abrir e fechar o resumo, o teclado e o leitor de ecrã perdiam o sítio | Corrigido. As teclas Home e End também já deslizam o resumo |
| Uma partida contra o bot que não coubesse no aparelho partia do nível do bot | Corrigido: parte do nível que escolheste |
| No último erro, o botão podia dizer "Seguinte" em vez de "Ver o resumo" | Corrigido |
| Uma linha acima do teu nível dizia "Volta daqui a 2 dias" | Corrigido: diz que está em pausa |
| Um Elo do Lichess muito baixo dava um número negativo | Corrigido: o mínimo é 100 |
| As contas do nível repetiam-se a cada gravação | Corrigido: guardam-se |
| Textos que nem sempre eram verdade ("Já está guardada", "do teu Elo nesse dia") | Corrigidos |
| Se só uma parte do motor não carregar, a análise fica à espera sem avisar | **Ficou assim.** Já era assim antes, e pediste para não mexer no motor |

Nos ensaios encontrei mais uma falha antiga, já corrigida: depois de um mate, a posição inicial mostrava o rei em xeque.

## Por confirmar

- **Num iPhone a sério**, em 30 segundos: abre a app instalada, acaba uma linha, fecha-a logo e volta a abrir. A linha tem de ter mudado de passo. Aqui só pude testar no Chromium, num separador e como app instalada.
- **A precisão normal** vem de partidas do Lichess, com o Elo passado para a escala do Chess.com por uma tabela aproximada.

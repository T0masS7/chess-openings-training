# Sons de madeira

- **Origem**: feitos de raiz por `scripts/gerar-sons.py`, deste projeto. Não usam gravações nem ficheiros de ninguém: são notas curtas com um estalido, calculadas em Python.
- **Licença**: a mesma da app, GPL-3.0 (ver `LICENSE`).
- **Dois conjuntos**: `seca/` (Madeira seca, a de origem) e `cheia/` (Madeira cheia, mais grave). Escolhe-se nas Definições.
- **Para os fazer outra vez**: `python3 scripts/gerar-sons.py`. Dá sempre os mesmos ficheiros.

| Ficheiro | Quando toca |
|---|---|
| `jogada.wav` | Uma jogada normal |
| `captura.wav` | Uma captura |
| `xeque.wav` | Xeque ou xeque-mate |
| `roque.wav` | Roque (o rei e depois a torre) |
| `promocao.wav` | Um peão chega ao fim (quatro batidas a subir) |
| `erro.wav` | A jogada piora a tua posição |
| `fim.wav` | Linha completa ou partida ganha |

São WAV sem compressão para tocarem logo: o MP3 acrescenta um silêncio no início.

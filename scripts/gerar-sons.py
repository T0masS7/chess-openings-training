"""Faz os sons da app (public/sons/). Só é preciso para os mudar: a app usa os ficheiros já feitos.

Uso: python3 scripts/gerar-sons.py   (precisa do numpy)
"""
import wave
from pathlib import Path

import numpy as np

PASTA = Path(__file__).parent.parent / 'public' / 'sons'
SR = 44100
rng = np.random.default_rng(7)


def toc(freqs, decs, amps, click=.5, clickms=2.5, lp=5000, dur=.16, pitch=1.0):
    """Uma batida de madeira: umas notas que morrem depressa e um estalido no início."""
    n = int(SR*dur); t = np.arange(n)/SR; y = np.zeros(n)
    for f, d, a in zip(freqs, decs, amps):
        y += a*np.exp(-t/d)*np.sin(2*np.pi*f*pitch*t+.3)
    k = rng.standard_normal(n); F = np.fft.rfft(k)
    fr = np.fft.rfftfreq(n, 1/SR)
    F *= 1/(1+(fr/lp)**4)*(fr > 250)
    k = np.fft.irfft(F, n); k /= np.abs(k).max()
    y += click*k*np.exp(-t/(clickms/1000))
    a = int(SR*.0006); y[:a] *= np.linspace(0, 1, a)
    b = int(SR*.02); y[-b:] *= np.linspace(1, 0, b)
    return y


def junta(ps):
    """Várias batidas num som só: (quando, batida, volume)."""
    n = max(int(o*SR)+len(y) for o, y, _ in ps); r = np.zeros(n)
    for o, y, g in ps:
        i = int(o*SR); r[i:i+len(y)] += g*y
    return r


def grava(ficheiro, y, pico=.8):
    y = y/np.abs(y).max()*pico
    ficheiro.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(ficheiro), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((y*32767).astype('<i2').tobytes())


MADEIRAS = {
    'seca': dict(freqs=[620, 1130, 1880, 2900], decs=[.017, .012, .007, .004],
                 amps=[1, .6, .35, .2], click=.55, clickms=2, lp=6500),
    'cheia': dict(freqs=[380, 690, 1240, 2050], decs=[.030, .020, .011, .006],
                  amps=[1, .7, .35, .15], click=.4, clickms=3, lp=4200),
}


def batida(madeira):
    return lambda k=1., **x: toc(**{**madeira, **x}, pitch=k)


for nome, madeira in MADEIRAS.items():
    T = batida(madeira)
    sons = {
        'jogada': T(),
        'captura': junta([(0, T(1.25, click=.9), .9), (.045, T(.85), 1)]),
        'xeque': junta([(0, T(), .9), (.085, T(1.5), .8)]),
        'roque': junta([(0, T(), .9), (.12, T(.93), 1)]),
        'fim': junta([(0, T(1), .8), (.13, T(1.25), .85), (.26, T(1.5), 1)]),
        'erro': junta([(0, T(.72, click=.2), 1), (.11, T(.6, click=.2), 1)]),
    }
    for som, y in sons.items():
        grava(PASTA/nome/f'{som}.wav', y, .8 if som != 'jogada' else .7)

# A promoção vem no fim para não mexer no acaso dos outros: quatro batidas rápidas a subir, até à dama.
for nome, madeira in MADEIRAS.items():
    T = batida(madeira)
    grava(PASTA/nome/'promocao.wav', junta([(0, T(), .7), (.06, T(1.25), .75), (.12, T(1.6), .8), (.18, T(2), 1)]))

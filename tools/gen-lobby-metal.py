"""Gera a textura de metal escovado do lobby (256 px, repete sem emenda).

As cores vêm dos materiais do Project KV31 (The Backrooms), de LC_3D no
Sketchfab (CC BY 4.0): o cinza fosco (color_12568524) é a base e o cinza
claro brilhante (color_14541540) faz os riscos de luz. O .glb não tem imagem
de textura, só essas cores, então o escovado é gerado aqui.

Uso: python3 tools/gen-lobby-metal.py
"""
import numpy as np
from PIL import Image

SIZE = 256
OUT = 'src/assets/textures/metal/lobby-metal.jpg'
BASE = (0.41591835841330743, 0.40376861548655424, 0.40376861548655424)
LIGHT = (0.8928293248917687, 0.8838923783028267, 0.8838923783028267)


def to_srgb(c):
    c = np.asarray(c)
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055)


def tileable_noise(rng, shape, cutoff):
    # Ruído filtrado no domínio da frequência: repete sem emenda nas bordas.
    spectrum = np.fft.fft2(rng.standard_normal(shape))
    fy = np.fft.fftfreq(shape[0])[:, None]
    fx = np.fft.fftfreq(shape[1])[None, :]
    spectrum *= np.exp(-((fx / cutoff[1]) ** 2 + (fy / cutoff[0]) ** 2))
    field = np.real(np.fft.ifft2(spectrum))
    return (field - field.mean()) / (field.std() + 1e-9)


rng = np.random.default_rng(31)
# Escovado: riscos finos na vertical do V, longos na horizontal (U).
brush = tileable_noise(rng, (SIZE, SIZE), (0.35, 0.004))
fine = tileable_noise(rng, (SIZE, SIZE), (0.5, 0.02))
blotch = tileable_noise(rng, (SIZE, SIZE), (0.02, 0.02))

t = 0.5 + 0.11 * brush + 0.05 * fine + 0.07 * blotch
t = np.clip(t, 0, 1)[..., None]
base = to_srgb(BASE)
light = to_srgb(LIGHT)
mix = 0.35  # fica mais perto do cinza fosco; o claro só acende os riscos
dark = base * 0.82
img = dark + (base + (light - base) * mix - dark) * (t * 1.6)
img = np.clip(img, 0, 1)
Image.fromarray((img * 255).round().astype(np.uint8), 'RGB').save(OUT, quality=82, optimize=True, progressive=False)
print(OUT, Image.open(OUT).size)

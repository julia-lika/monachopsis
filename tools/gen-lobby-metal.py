"""Gera as texturas da sala de metal do lobby (repetem sem emenda).

As cores vêm dos materiais do Project KV31 (The Backrooms), de LC_3D no
Sketchfab (CC BY 4.0): o cinza fosco (color_12568524) das paredes e do chão da
sala de metal e o cinza claro brilhante (color_14541540) do teto em grade e
das chapas. O .glb não tem imagem de textura, só essas cores, então o
escovado, as chapas e a grade são gerados aqui.

Saídas (src/assets/textures/metal/), todas JPEG potência de 2 para o VR:
- lobby-metal.jpg   256 px  metal escovado das peças (mesa, batente, TV...)
- lobby-wall.jpg    512 px  parede de chapas com juntas e rebites (1,4 m)
- lobby-floor.jpg   512 px  piso de chapas de aço escuras (2 m)
- lobby-ceiling.jpg 256 px  teto em grade de placas claras (1,2 m)

Uso: python3 tools/gen-lobby-metal.py
"""
import numpy as np
from PIL import Image

OUT = 'src/assets/textures/metal/'
BASE = (0.41591835841330743, 0.40376861548655424, 0.40376861548655424)
LIGHT = (0.8928293248917687, 0.8838923783028267, 0.8838923783028267)


def to_srgb(c):
    c = np.asarray(c)
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055)


def noise(rng, size, cutoff):
    # Ruído filtrado no domínio da frequência: repete sem emenda nas bordas.
    spectrum = np.fft.fft2(rng.standard_normal((size, size)))
    fy = np.fft.fftfreq(size)[:, None]
    fx = np.fft.fftfreq(size)[None, :]
    spectrum *= np.exp(-((fx / cutoff[1]) ** 2 + (fy / cutoff[0]) ** 2))
    field = np.real(np.fft.ifft2(spectrum))
    return (field - field.mean()) / (field.std() + 1e-9)


def save(name, rgb, quality=82):
    rgb = np.clip(rgb, 0, 1)
    Image.fromarray((rgb * 255).round().astype(np.uint8), 'RGB').save(OUT + name, quality=quality, optimize=True)
    print(OUT + name, rgb.shape[1], 'px')


def seams(size, count, width, axis):
    # 1 nas juntas entre chapas (count chapas por repetição), 0 no resto.
    coord = np.arange(size)
    step = size / count
    d = np.minimum(coord % step, step - coord % step)
    line = np.clip(1 - d / width, 0, 1)
    return line[None, :] if axis == 'x' else line[:, None]


def bevel(size, count, width, axis):
    # Borda clara de um lado da junta e escura do outro: dá relevo à chapa.
    coord = np.arange(size)
    step = size / count
    pos = coord % step
    light = np.clip(1 - (pos - 1) / width, 0, 1) * (pos >= 1)
    dark = np.clip(1 - (step - pos - 1) / width, 0, 1) * (step - pos >= 1)
    edge = light - dark
    return edge[None, :] if axis == 'x' else edge[:, None]


def rivets(size, count_x, count_y, inset, radius):
    yy, xx = np.mgrid[0:size, 0:size]
    out = np.zeros((size, size))
    sx, sy = size / count_x, size / count_y
    for cx in np.arange(count_x) * sx:
        for cy in np.arange(count_y) * sy:
            for ox in (inset, sx - inset):
                for oy in (inset, sy - inset):
                    dx = (xx - (cx + ox) + size / 2) % size - size / 2
                    dy = (yy - (cy + oy) + size / 2) % size - size / 2
                    d = np.sqrt(dx ** 2 + dy ** 2)
                    out += np.clip(1 - d / radius, 0, 1) ** 0.7 * np.sign(-dy + 0.5)
    return out


base = to_srgb(BASE)
light = to_srgb(LIGHT)
rng = np.random.default_rng(31)

# Metal escovado das peças.
size = 256
t = 0.5 + 0.11 * noise(rng, size, (0.35, 0.004)) + 0.05 * noise(rng, size, (0.5, 0.02)) + 0.07 * noise(rng, size, (0.02, 0.02))
t = np.clip(t, 0, 1)[..., None]
dark = base * 0.82
save('lobby-metal.jpg', dark + (base + (light - base) * 0.35 - dark) * (t * 1.6))

# Parede: 2 chapas na largura e 2 na altura por repetição (1,4 m), com juntas,
# relevo, rebites nos cantos, escovado vertical e manchas leves de sujeira.
size = 512
brush = noise(rng, size, (0.004, 0.35))
grime = noise(rng, size, (0.015, 0.015))
streak = noise(rng, size, (0.003, 0.08))
shade = 1 + 0.025 * brush + 0.035 * grime - 0.03 * np.clip(streak, 0, None)
shade += 0.10 * bevel(size, 2, 4, 'x') + 0.10 * bevel(size, 2, 4, 'y')
shade -= 0.6 * np.maximum(seams(size, 2, 3.5, 'x'), seams(size, 2, 3.5, 'y'))
shade += 0.25 * rivets(size, 2, 2, 22, 5)
save('lobby-wall.jpg', base[None, None, :] * 0.9 * shade[..., None])

# Piso: chapas de 1 m (2x2 por repetição de 2 m), mais escuras, com riscos e
# marcas de uso.
size = 512
scuff = noise(rng, size, (0.02, 0.02))
scratch = noise(rng, size, (0.25, 0.006))
shade = 1 + 0.08 * scuff + 0.03 * scratch
shade += 0.08 * bevel(size, 2, 3, 'x') + 0.08 * bevel(size, 2, 3, 'y')
shade -= 0.6 * np.maximum(seams(size, 2, 2, 'x'), seams(size, 2, 2, 'y'))
shade += 0.2 * rivets(size, 2, 2, 14, 4)
save('lobby-floor.jpg', base[None, None, :] * 0.5 * shade[..., None])

# Teto: grade de placas claras (2x2 por repetição de 1,2 m) com perfis escuros,
# como o teto da sala de metal do modelo.
size = 256
shade = 1 + 0.03 * noise(rng, size, (0.03, 0.03))
shade += 0.06 * bevel(size, 2, 5, 'x') + 0.06 * bevel(size, 2, 5, 'y')
shade -= 0.45 * np.maximum(seams(size, 2, 4, 'x'), seams(size, 2, 4, 'y'))
save('lobby-ceiling.jpg', (base + (light - base) * 0.55)[None, None, :] * shade[..., None])

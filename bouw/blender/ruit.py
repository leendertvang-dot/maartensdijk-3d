"""ruit van deel 1 (gordijnen, plantjes, donkere kamer) als texturen"""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import numpy as np, cv2

O = WERK + "/tex2/"
N = 512
v, u = np.mgrid[0:N, 0:N].astype(np.float32)
u = (u + 0.5) / N
v = 1 - (v + 0.5) / N
r = np.random.default_rng(5)


def pn(s, b=1.8, lo=2, hi=60):
    q = np.random.default_rng(s)
    f = np.fft.fftfreq(N) * N
    a, c = np.meshgrid(f, f)
    k = np.hypot(a, c)
    z = np.fft.ifft2(
        np.where((k >= lo) & (k <= hi), 1 / np.maximum(k, 1e-6) ** (b / 2 + 0.5), 0)
        * np.exp(2j * np.pi * q.random((N, N)))
    ).real
    return np.clip(0.5 + z / z.std() * 0.19, 0, 1)


st = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1)
e = np.abs(u - 0.5)
fold = 0.62 + 0.30 * np.sin(u * 95)
cur = st(0.325, 0.34, e - 0.05 * np.sin(v * 3.1))
val = st(0.855, 0.865, v)
cu = np.maximum(cur, val)[..., None]
g = pn(1)[..., None]
room = np.array([0.010, 0.011, 0.013]) * (1 - g) + np.array([0.045, 0.040, 0.034]) * g
sill = (1 - st(0.12, 0.16, v)) * st(0.52, 0.56, pn(2, 1.2, 6, 40))
room = room * (1 - sill[..., None]) + np.array([0.045, 0.085, 0.02]) * sill[..., None]
c = (
    room * (1 - cu)
    + (np.array([0.13, 0.12, 0.10]) * (1 - fold[..., None]) + np.array([0.52, 0.49, 0.43]) * fold[..., None]) * cu
)
s = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)
cv2.imwrite(O + "raam_ruit_k.png", (np.dstack([s[..., ::-1], np.ones((N, N))]) * 255 + 0.5).astype(np.uint8))
cv2.imwrite(O + "raam_ruit_n.png", np.full((N, N, 3), (255, 128, 128), np.uint8))

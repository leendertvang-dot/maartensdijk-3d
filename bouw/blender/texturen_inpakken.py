"""Materialen, ramen, planten, lucht en ruis inpakken als WebP. Alleen nodig na een nieuwe ronde in Blender (textuur2, ramen2, kaarten2, hemel, lut, auto2)."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import cv2, numpy as np, json, os, gzip

B = WERK + "/"
P = SITE + "/"
L = json.load(open(BRON + "/lagen.json"))
RA = [
    "woon70",
    "woon2",
    "slaap",
    "slaap3",
    "klein",
    "schuif",
    "roede",
    "dak",
    "winkel",
    "band",
    "kapel",
    "kerk",
    "deur_groen",
    "deur_blauw",
    "deur_wit",
    "deur_hout",
    "garage_wit",
    "garage_hout",
    "schuurdeur",
    "deur_rood",
    "ruit",
    "een",
    "een2",
    "smalr",
    "small",
    "strook",
    "deur70",
    "deurglas",
    "pui3",
    "vak6",
    "stolp",
    "glasbaan",
]
sl = {(i if i < 27 else i - 5): l["naam"] for i, l in enumerate(L) if not l["naam"].startswith("raam")}
sl.update({32 + i: "raam_" + n for i, n in enumerate(RA)})
C = np.zeros((4096, 4096, 3), np.uint8)
H = np.zeros((4096, 4096), np.uint8)
N1 = np.full((4096, 4096), 128, np.uint8)
N2 = N1.copy()
for i, n in sl.items():
    y, x = divmod(i, 8)
    q = np.s_[y * 512 : y * 512 + 512, x * 512 : x * 512 + 512]
    k = cv2.imread(B + "tex2/%s_k.png" % n, -1)
    m = cv2.imread(B + "tex2/%s_n.png" % n)
    C[q] = k[..., :3]
    H[q] = k[..., 3]
    N1[q] = m[..., 2]
    N2[q] = m[..., 1]
cv2.imwrite(P + "lagen_k.webp", C, [cv2.IMWRITE_WEBP_QUALITY, 82])
cv2.imwrite(P + "lagen_h.webp", H, [cv2.IMWRITE_WEBP_QUALITY, 68])
cv2.imwrite(P + "lagen_n.webp", np.vstack([N1, N2]), [cv2.IMWRITE_WEBP_QUALITY, 70])
b = cv2.imread(B + "blad2.png", -1)
cv2.imwrite(P + "blad.webp", b, [cv2.IMWRITE_WEBP_QUALITY, 84])
b = cv2.imread(B + "blad2_n.png")
cv2.imwrite(P + "blad_n.webp", np.hstack([b[..., 2], b[..., 1]]), [cv2.IMWRITE_WEBP_QUALITY, 78])
q_ = cv2.imread(B + "auto2.png", -1)
for n_, v_ in (("auto", q_[:, :2048]), ("auto2", q_[:, 2048:])):  # per beeld vier auto's
    cv2.imwrite(
        P + n_ + ".webp",
        np.vstack([np.hstack([v_[..., 2], v_[..., 1]]), np.hstack([v_[..., 0], v_[..., 3]])]),
        [cv2.IMWRITE_WEBP_QUALITY, 80],
    )
b = cv2.imread(B + "blad2_d.png", 0)
cv2.imwrite(P + "blad_d.webp", (b // 16) * 16 + 8, [cv2.IMWRITE_WEBP_QUALITY, 101])
s = cv2.imread(B + "hemel.png")
s = s[:1100]
cv2.imwrite(P + "hemel.webp", cv2.resize(s, (4096, 1100)), [cv2.IMWRITE_WEBP_QUALITY, 86])
# naadloze ruis
r = np.random.default_rng(4)


def ruis(N, f0, f1, a=1.6, sx=1.0, sy=1.0):
    k = np.fft.fftfreq(N) * N
    ky, kx = np.meshgrid(k, k, indexing="ij")
    q = np.hypot(kx * sx, ky * sy)
    A = np.where((q >= f0) & (q <= f1), np.maximum(q, 1) ** (-a / 1.0), 0)
    z = np.fft.ifft2(A * np.exp(2j * np.pi * r.random((N, N)))).real
    z -= z.mean()
    return z / z.std()


u = lambda z, s=2.4: np.clip(z / s * 0.5 + 0.5, 0, 1)
N = 512
R = np.zeros((N, N, 4), np.uint8)
p = r.random((420, 2)) * N
yy, xx = np.mgrid[0:N, 0:N]
d1 = np.full((N, N), 1e9)
for q in p:
    dx = np.abs(xx - q[0])
    dy = np.abs(yy - q[1])
    dx = np.minimum(dx, N - dx)
    dy = np.minimum(dy, N - dy)
    d1 = np.minimum(d1, np.hypot(dx, dy) * r.uniform(0.8, 1.4))
R[..., 0] = u(ruis(N, 1, 60, 1.5)) * 255
R[..., 1] = np.clip(1 - d1 / 17, 0, 1) ** 0.8 * 255
R[..., 2] = u(ruis(N, 24, 250, 0.4)) * 255
w = ruis(N, 5, 70, 1.35, 1.0, 1.6)
R[..., 3] = u(w) * 255
np.save(B + "ruis.npy", R)
cv2.imwrite(P + "ruis.webp", np.concatenate([R[..., k] for k in range(4)], 0), [cv2.IMWRITE_WEBP_QUALITY, 80])
# (schors zit nu bij de materialen)
open(P + "lut.bin", "wb").write(
    gzip.compress(np.fromfile(B + "lut.bin", np.uint8).reshape(-1, 4)[:, :3].tobytes(), 9, mtime=0)
)

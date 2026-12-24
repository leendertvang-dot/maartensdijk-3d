"""Hoogtekaart voor het vliegen: per vierkante meter de hoogste muur, het dak of de heg, uit de gebouwde blokken zelf.

python bouw/dakhoogte.py        maakt public/data/dak.webp (waarde = kwart meters, noord boven)
"""

import gzip
import json
import struct

import cv2
import numpy as np
from paden import *

J = json.load(open(SITE + "/dorp.json"))
x0, y0, x1, y1 = J["rand"]
B, H = int(x1 - x0), int(y1 - y0)
Z = 4  # fijner rekenen, daarna het hoogste per vierkante meter
D = np.zeros((H * Z, B * Z), np.uint8)
for naam, l in J["delen"].items():
    f = open(f"{SITE}/{naam}.bin", "rb").read()
    for a, n, ng, cx, cy in l:
        b = gzip.decompress(f[a : a + n])
        nv, ni, mode = struct.unpack_from("<III", b, 4)
        P = np.frombuffer(b, np.uint8, nv * 8, 24).reshape(8, nv).T.copy().view(np.int16)[:, :3] * 0.01
        z = np.frombuffer(b, np.uint8, -1, 24 + nv * 20)
        q = sum(z[k * ni : (k + 1) * ni].astype(np.int64) << (8 * k) for k in range(2 if mode == 1 else 4))
        v = np.cumsum((q >> 1) ^ -(q & 1))
        I = (v & 65535 if mode == 1 else v)[:ng].reshape(-1, 3)
        t = P[I, 1].max(1)
        k = t > 0.4
        px = np.stack([(P[I[k], 0] + cx - x0) * Z, (y1 - (cy - P[I[k], 2])) * Z], -1)
        w = np.clip(np.ceil(t[k] * 4), 0, 255).astype(int)
        for i in np.argsort(w, kind="stable"):  # laag naar hoog: het hoogste blijft staan
            c = np.round(px[i] * 16).astype(np.int32)
            if (c[:, 0].max() < 0) or (c[:, 1].max() < 0):
                continue
            x_, y_ = np.clip(c[:, 0] // 16, 0, B * Z - 1), np.clip(c[:, 1] // 16, 0, H * Z - 1)
            r = D[y_.min() : y_.max() + 1, x_.min() : x_.max() + 1]
            m = np.zeros(r.shape, np.uint8)
            cv2.fillPoly(m, [c - [x_.min() * 16, y_.min() * 16]], 1, shift=4)
            np.maximum(r, m * w[i], out=r, casting="unsafe")
D = D.reshape(H, Z, B, Z).max((1, 3))
cv2.imwrite(SITE + "/dak.webp", D, [cv2.IMWRITE_WEBP_QUALITY, 101])
print("dak", D.shape, "hoogste", D.max() / 4, os.path.getsize(SITE + "/dak.webp") // 1000, "kB")

"""Gedeeld door sportwagen.py, helikopter.py en leven.py: materialen, naden, contactschaduw en wegschrijven voor de site."""

import gzip
import json
import os

import numpy as np
from vorm import *

# nummers van de materialen, zelfde volgorde als STOF in src/voertuig.js
MAT = {
    n: i
    for i, n in enumerate(
        "lak lak2 kunststof pianolak chroom metaal rubber leer stof koplamp achterlicht knipper scherm schijf remklauw "
        "rood groen wit zwaai tapijt plaat velg hemel spiegel "
        "jas broek huid haar muts dons borst kop veer bruin snavel "
        "gras verf kap vloer koolstof band hout".split()
    )
}
LIJN = 0.5  # bereik van de twee lijnafstanden in meters (plus en min), in 16 bits


def rond(P, r, n=5):
    """veelhoek met ronde hoeken; r mag per hoek verschillen"""
    P = np.array(P, float)
    m = len(P)
    r = np.broadcast_to(np.asarray(r, float), m)
    o = []
    for i in range(m):
        a, b, c = P[i - 1], P[i], P[(i + 1) % m]
        u, w = a - b, c - b
        lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        q = min(r[i], lu * 0.48, lw * 0.48)
        s, e = b + u / lu * q, b + w / lw * q
        t = np.linspace(0, 1, n)[:, None]
        o.append((1 - t) ** 2 * s + 2 * (1 - t) * t * b + t**2 * e)
    return np.vstack(o)


def afst(P, q):
    """afstand (min = binnen) van punten q (n, 2) tot een veelhoek"""
    P = np.asarray(P, np.float64)
    d = np.full(len(q), 1e9)
    in_ = np.zeros(len(q), bool)
    for a, b in zip(P, np.roll(P, 1, 0)):
        e, w = b - a, q - a
        t = np.clip((w @ e) / (e @ e + 1e-12), 0, 1)
        d = np.minimum(d, ((w - t[:, None] * e) ** 2).sum(1))
        k = (a[1] > q[:, 1]) != (b[1] > q[:, 1])
        with np.errstate(divide="ignore", invalid="ignore"):
            x = (b[0] - a[0]) * (q[:, 1] - a[1]) / (b[1] - a[1]) + a[0]
        in_ ^= k & (q[:, 0] < x)
    return np.where(in_, -1, 1) * np.sqrt(d)


def dichtst(*D):
    """van een paar lijnafstanden steeds de kleinste nemen, met behoud van teken"""
    D = np.stack(D)
    return np.take_along_axis(D, np.abs(D).argmin(0)[None], 0)[0]


class Model:
    def __init__(s):
        s.delen = {}

    def bij(s, naam, V, T, N, mat, mat2=None, naad=None, vlak=None, uv=None, ao=1.0, binnen=None, bies=None):
        """een stuk toevoegen aan een deel; mat per stuk of per hoekpunt. naad: afstand tot een kier, vlak < 0: mat2"""
        n = len(V)
        g = lambda v, d: np.broadcast_to(np.asarray(d if v is None else v), n).copy()
        nr = lambda m: MAT[m] if isinstance(m, str) else m
        q = dict(
            V=np.asarray(V, float),
            T=np.asarray(T, int),
            N=np.asarray(N, float),
            m1=g(nr(mat), 0),
            m2=g(nr(mat2) if mat2 is not None else None, 0) if mat2 is not None else g(nr(mat), 0),
            s1=g(naad, 1.0).astype(float),
            s2=g(vlak, 1.0).astype(float),
            uv=np.zeros((n, 2)) if uv is None else np.asarray(uv, float),
            ao=g(ao, 1.0).astype(float),
            s3=g(bies, 1.0).astype(float),
            bin=g(binnen, naam in ("binnen", "stuur", "knuppel")).astype(np.uint8),
        )
        s.delen.setdefault(naam, []).append(q)
        return q

    def spiegel(s, naam, V, T, N, *a, **k):
        """links en rechts"""
        s.bij(naam, V, T, N, *a, **k)
        s.bij(naam, V * [1, -1, 1], np.asarray(T)[:, ::-1], N * [1, -1, 1], *a, **k)

    def punten(s):
        return np.vstack([q["V"] for l in s.delen.values() for q in l])

    def schrijf(s, naam, extra):
        """x vooruit, y links, z omhoog -> three.js: x rechts, y omhoog, -z vooruit; kwart millimeters"""
        buf, info = b"", {}
        om = lambda P: np.stack([-P[:, 1], P[:, 2], -P[:, 0]], 1)
        for d, l in s.delen.items():
            o, V, T = 0, [], []
            for q in l:
                T.append(q["T"] + o)
                n = len(q["V"])
                o += n
                a = np.zeros((n, 20), np.uint8)
                p = np.round(om(q["V"]) * 4000)
                assert abs(p).max() < 32767, (d, abs(p).max())
                a[:, :6] = p.astype("<i2").view(np.uint8).reshape(n, 6)
                a[:, 8:11] = np.round(om(q["N"]) * 127).astype(np.int8).view(np.uint8)
                a[:, 11] = np.round(np.clip(q["ao"], 0, 1) * 127).astype(np.uint8)
                a[:, 12], a[:, 13], a[:, 14] = q["m1"], q["m2"], q["bin"]
                a[:, 15] = np.round(np.clip(q["s3"] / 0.25, -1, 1) * 127 + 128)  # grens tussen de twee lakkleuren
                # plek op het scherm, of anders de afstand tot een kier en tot een ander materiaal
                sch = (q["m1"] == MAT["scherm"])[:, None]
                w = np.where(sch, q["uv"], np.stack([q["s1"], q["s2"]], 1) / LIJN * 0.5 + 0.5)
                a[:, 16:20] = np.round(np.clip(w, 0, 1) * 65535).astype("<u2").view(np.uint8).reshape(n, 4)
                V.append(a)
            V, T = np.vstack(V), np.vstack(T)
            assert len(V) < 65536, (d, len(V))
            info[d] = [len(V), T.size, len(buf)]
            buf += V.tobytes()
            info[d].append(len(buf))
            buf += T.astype("<u2").tobytes()
            buf += b"\0" * (-len(buf) % 4)
        z = gzip.compress(buf, 9, mtime=0)
        open(f"{SITE}/{naam}.bin", "wb").write(z)
        json.dump(dict(delen=info, **extra), open(f"{SITE}/{naam}.json", "w"), separators=(",", ":"))
        print(
            naam,
            {k: v[1] // 3 for k, v in info.items()},
            "driehoeken",
            sum(v[1] for v in info.values()) // 3,
            len(z) // 1000,
            "kB",
        )

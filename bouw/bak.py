"""Verzamelt vlakken per blok van 160 m en schrijft compacte binaire bestanden (20 byte per punt)."""

import numpy as np, gzip, struct, math, json, mapbox_earcut as ec

S = 80.0
BX = -1620.0  # een paar blokken weiland buiten de rand van het dorp
BY = -1080.0
NBX = 31
NBY = 20


class Bak:
    RUIT = 200  # vanaf hier: ramen met kleine ruiten, die tekent de shader zelf (basis.py, wereld.js)
    PLEK = {}  # nummer in lagen.json -> plek in de stapel van motor.js, voor materiaal dat achter de ramen staat

    def __init__(s):
        s.Q = {}
        s.P = {}
        s.C = {}

    def key(s, x, y):
        return (min(NBX - 1, max(0, int((x - BX) // S))), min(NBY - 1, max(0, int((y - BY) // S))))

    def quad(s, p, uv, lay, tint=(1, 1, 1), n=None, par=(0, 0), ao=(1, 1, 1, 1), cel=0, k=None):
        """p: 4 punten tegen de klok in vanaf buiten gezien"""
        a, b, c, d = p
        if n is None:
            ux, uy, uz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
            vx, vy, vz = d[0] - b[0], d[1] - b[1], d[2] - b[2]
            nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
            l = math.sqrt(nx * nx + ny * ny + nz * nz) or 1
            n = (nx / l, ny / l, nz / l)
        s.Q.setdefault(k or s.key(a[0], a[1]), []).append(
            (*a, *b, *c, *d, *n, *uv[0], *uv[1], *uv[2], *uv[3], lay + 1000 * cel, *tint, *par, *ao)
        )

    def poly(s, V, I, N, UV, lay, tint=(1, 1, 1), ao=None, k=None, fijn=False):
        V = np.asarray(V, float)
        m = len(V)
        if m < 3 or np.size(I) < 3:
            return
        N = np.broadcast_to(np.asarray(N, float), (m, 3))
        A = np.ones(m) if ao is None else np.asarray(ao, float)
        T = np.broadcast_to(np.asarray(tint, float), (m, 3))
        s.P.setdefault(k or s.key(V[:, 0].mean(), V[:, 1].mean()), []).append(
            (V, np.asarray(I, np.int64), N, np.asarray(UV, float), np.full(m, lay), T, A, fijn)
        )

    def doos(s, o, ax, ay, h, lay, tint=(1, 1, 1), faces="tnesw", uvs=1.0, ao=1.0, k=None, z1=None):
        """doos: hoek o, assen ax en ay (vectoren in het vlak), hoogte h"""
        o = np.asarray(o, float)
        ax = np.asarray((*ax[:2], 0.0) if len(ax) < 3 else ax, float)
        ay = np.asarray((*ay[:2], 0.0) if len(ay) < 3 else ay, float)
        H = np.array([0, 0, h], float)
        if ax[0] * ay[1] - ax[1] * ay[0] < 0:
            o = o + ax
            ax = -ax
        L = np.linalg.norm(ax)
        W = np.linalg.norm(ay)
        A, B, C, D = o, o + ax, o + ax + ay, o + ay
        k = k or s.key(o[0], o[1])
        f = lambda a, b, l: s.quad(
            (a, b, b + H, a + H),
            ((0, o[2] * uvs), (l * uvs, o[2] * uvs), (l * uvs, (o[2] + h) * uvs), (0, (o[2] + h) * uvs)),
            lay,
            tint,
            ao=(ao,) * 4,
            k=k,
        )
        if "s" in faces:
            f(A, B, L)
        if "e" in faces:
            f(B, C, W)
        if "n" in faces:
            f(C, D, L)
        if "w" in faces:
            f(D, A, W)
        if "t" in faces:
            s.quad(
                (A + H, B + H, C + H, D + H),
                ((0, 0), (L, 0), (L, W), (0, W)),
                lay,
                tint,
                n=(0, 0, 1),
                ao=(ao,) * 4,
                k=k,
            )
        if "b" in faces:
            s.quad((D, C, B, A), ((0, W), (L, W), (L, 0), (0, 0)), lay, tint, n=(0, 0, -1), ao=(ao * 0.8,) * 4, k=k)

    def schrijf(s, pad, extra=None):
        info = []
        tv = tt = tb = 0
        GT = []
        for k in sorted(set(s.Q) | set(s.P)):
            cx, cy = s.C.get(k, (BX + (k[0] + 0.5) * S, BY + (k[1] + 0.5) * S))
            V = []
            N = []
            U = []
            L = []
            T = []
            PR = []
            A = []
            I = []
            off = 0
            FN = np.zeros(0, np.int64)
            if k in s.Q:
                q = np.array(s.Q[k], np.float64)
                m = len(q)
                V.append(q[:, :12].reshape(-1, 3))
                N.append(np.repeat(q[:, 12:15], 4, 0))
                U.append(q[:, 15:23].reshape(-1, 2))
                L.append(np.repeat(q[:, 23], 4))
                T.append(np.repeat(q[:, 24:27], 4, 0))
                PR.append(np.repeat(q[:, 27:29], 4, 0))
                A.append(q[:, 29:33].reshape(-1))
                e1 = np.linalg.norm(q[:, 3:6] - q[:, 0:3], axis=1)
                e2 = np.linalg.norm(q[:, 9:12] - q[:, 0:3], axis=1)
                e3 = np.linalg.norm(q[:, 6:9] - q[:, 3:6], axis=1)
                kl = np.minimum(e1, np.maximum(e2, e3)) < 0.17
                b = np.arange(m)[:, None] * 4
                ix = b + np.array([0, 1, 2, 0, 2, 3])
                I.append(ix[~kl].reshape(-1))
                FN = ix[kl].reshape(-1)
                off = m * 4
            for v, i, n, u, l, t, a, fj in s.P.get(k, ()):
                V.append(v)
                N.append(n)
                U.append(u)
                L.append(l)
                T.append(t)
                PR.append(np.zeros((len(v), 2)))
                A.append(a)
                J_ = i.reshape(-1) + off
                off += len(v)
                if fj:
                    FN = np.concatenate([FN, J_])
                else:
                    I.append(J_)
            ng = sum(len(x) for x in I)
            I.append(FN)
            V, N, U, L, T, PR, A, I = [np.concatenate(x) for x in (V, N, U, L, T, PR, A, I)]
            nv = len(V)
            P = np.zeros((nv, 4), np.int16)
            R = lambda x: np.clip(np.round(x), -32767, 32767).astype(np.int16)
            P[:, 0] = R((V[:, 0] - cx) * 100)
            P[:, 1] = R(V[:, 2] * 100)
            P[:, 2] = R(-(V[:, 1] - cy) * 100)
            w = np.clip(np.round(PR * 40), 0, 255).astype(np.uint16)
            P[:, 3] = (w[:, 0] | (w[:, 1] << 8)).astype(np.uint16).view(np.int16)
            NN = np.zeros((nv, 4), np.int8)
            NN[:, 0] = np.round(N[:, 0] * 127)
            NN[:, 1] = np.round(N[:, 2] * 127)
            NN[:, 2] = np.round(-N[:, 1] * 127)
            NN[:, 3] = np.clip(np.round(A * 127), 0, 127)
            UU = R(U * 100)
            C = np.zeros((nv, 4), np.uint8)
            C[:, :3] = np.clip(np.round(T * 127.5), 0, 255)
            la = L.astype(int) % 1000
            ce = L.astype(int) // 1000
            # 84 = het glas van deel 1 en blijft zo; ramen worden 64 + plek in het rijtje ramen
            nr = np.where(
                la >= 35,
                np.where(la == 84, 84, 85 + (la - 35) * 4 + ce),
                np.where((la >= 27) & (la < 32), 64 + (la - 27) * 4 + ce, np.where((la >= 32) & (la < 64), la - 5, la)),
            )
            for a, b in s.PLEK.items():  # materiaal dat er later bij kwam
                nr[la == a] = b
            nr = np.where(la >= s.RUIT, 120 + la - s.RUIT, nr)
            C[:, 3] = nr.astype(np.uint8)
            # gelijke punten samenvoegen
            raw = np.concatenate(
                [
                    P.view(np.uint8).reshape(nv, 8),
                    NN.view(np.uint8).reshape(nv, 4),
                    UU.view(np.uint8).reshape(nv, 4),
                    C,
                ],
                1,
            )
            u, inv = np.unique(raw.view([("", raw.dtype, 20)]).ravel(), return_inverse=True)
            # volgorde van eerste gebruik houdt de cache warm
            I = inv[I]
            tri = I.reshape(-1, 3)
            ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])
            ng = int(ok[: ng // 3].sum()) * 3
            tri = tri[ok]
            I = tri.reshape(-1)
            GT.append(ng)
            _, first = np.unique(I, return_index=True)
            order = np.argsort(first)
            used = np.unique(I)[order]
            remap = np.full(len(u), -1, np.int64)
            remap[used] = np.arange(len(used))
            I = remap[I]
            raw = u.view(np.uint8).reshape(-1, 20)[used]
            nv = len(raw)
            wide = nv > 65535
            ib = I.astype(np.uint32 if wide else np.uint16)
            # kolomsgewijs opslaan: comprimeert veel beter
            col = raw.reshape(nv, 20).T.copy()
            lohi = lambda c: col[c]
            d = ib.astype(np.int64)
            d[1:] -= ib.astype(np.int64)[:-1]
            z = ((d << 1) ^ (d >> 63)).astype(np.uint32)
            zb = (
                z.view(np.uint8).reshape(-1, 4).T.copy()
                if wide
                else z.astype(np.uint16).view(np.uint8).reshape(-1, 2).T.copy() if z.max() < 65536 else None
            )
            mode = 1 if zb is not None and not wide else 0
            if zb is None:
                zb = z.view(np.uint8).reshape(-1, 4).T.copy()
                mode = 2
            if wide:
                mode = 2
            hd = struct.pack("<4sIIIff", b"MDK1", nv, len(ib), mode, cx, cy)
            data = gzip.compress(hd + col.tobytes() + zb.tobytes(), 9, mtime=0)
            zmax = float(P[:, 1].max()) / 100
            naam = f"b{k[0]:02d}{k[1]:02d}.bin"
            open(f"{pad}/{naam}", "wb").write(data)
            info.append([naam, cx, cy, round(zmax, 1), nv, len(ib) // 3, len(data), ng])
            tv += nv
            tt += len(ib) // 3
            tb += len(data)
        print("grof", sum(GT) // 3, end=" ")
        print(f"blokken {len(info)}  punten {tv}  driehoeken {tt}  {tb/1e6:.2f} MB  grootste {max(x[4] for x in info)}")
        return info


def earcut(rings):
    """rings: lijst van (n,2) -> punten, driehoeken (tegen de klok in)"""
    P = np.concatenate(rings).astype(np.float64)
    e = np.cumsum([len(r) for r in rings]).astype(np.uint32)
    I = ec.triangulate_float64(P - P[0], e).reshape(-1, 3).astype(np.int64)
    if len(I) == 0:
        return P, I
    a = P[I[:, 0]]
    b = P[I[:, 1]]
    c = P[I[:, 2]]
    ar = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    I[ar < 0] = I[ar < 0][:, ::-1]
    return P, I[np.abs(ar) > 1e-5]

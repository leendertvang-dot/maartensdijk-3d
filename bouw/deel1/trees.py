"""Eikengenerator: space colonization + pipe model. Schrijft meshes als .npz."""

import numpy as np, sys, time
from scipy.spatial import cKDTree


def nrm(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def grow(
    seed,
    H,
    z0,
    R,
    ztrunk,
    ncl=95,
    per=26,
    step=0.30,
    di=3.4,
    dk=0.72,
    sig=0.62,
    wob=0.07,
    squash=0.55,
    trop=0.10,
    cmin=0.72,
):
    rng = np.random.default_rng(seed)
    pts = [np.zeros(3)]
    par = [-1]
    d = np.array([0, 0, 1.0])
    lean = rng.normal(0, 0.025, 2)
    while pts[-1][2] < ztrunk:
        p = pts[-1]
        f = max(0, (p[2] - z0) / H)
        j = rng.normal(0, wob * (0.5 + 2.2 * f), 3)
        j[2] = 0
        d = nrm(d * 0.8 + np.array([lean[0], lean[1], 1]) * 0.2 + j)
        pts.append(p + d * step)
        par.append(len(pts) - 2)
    ntr = len(pts)
    # kroonvorm met bladwolken
    C = []
    while len(C) < ncl:
        t = rng.random() ** 0.85
        ang = rng.random() * 2 * np.pi
        rmax = R * (np.sin(np.pi * np.clip(t * 0.93 + 0.05, 0, 1) ** 0.72)) ** squash
        r = rmax * rng.random() ** 0.42
        z = z0 + t * (H - z0)
        ax = pts[min(ntr - 1, int(z / step))]
        c = np.array([ax[0] * 0.8 + r * np.cos(ang), ax[1] * 0.8 + r * np.sin(ang), z])
        if len(C) == 0 or np.min(np.linalg.norm(np.array(C) - c, axis=1)) > cmin:
            C.append(c)
    C = np.array(C)
    A = (C[:, None, :] + rng.normal(0, 1, (ncl, per, 3)) * np.array([sig, sig, sig * 0.55])).reshape(-1, 3)
    A = A[A[:, 2] > z0 - 0.9]
    alive = np.ones(len(A), bool)
    P = np.array(pts)
    par = list(par)
    it = 0
    dcur = di
    # alleen een beperkt aantal stamknopen loopt uit: geeft zware gesteltakken
    sp = []
    z = z0 - 1.2
    while z < ztrunk - 0.4:
        sp.append(int(z / step))
        z += rng.uniform(0.55, 1.35)
    sp += [ntr - 1, ntr - 2]
    sprout = np.zeros(ntr, bool)
    sprout[np.clip(sp, 0, ntr - 1)] = True
    active = list(np.where(sprout)[0])
    while alive.any() and it < 420 and len(P) < 16000:
        it += 1
        Ac = A[alive]
        act = np.array(active)
        T = cKDTree(P[act])
        dist, idx = T.query(Ac, distance_upper_bound=dcur)
        ok = np.isfinite(dist)
        if not ok.any():
            dcur *= 1.35
            if dcur > 14:
                break
            continue
        idx = act[idx[ok]]
        acc = np.zeros_like(P)
        cnt = np.zeros(len(P))
        np.add.at(acc, idx, nrm(Ac[ok] - P[idx]))
        np.add.at(cnt, idx, 1)
        g = np.where(cnt > 0)[0]
        dr = nrm(acc[g] / cnt[g, None] + np.array([0, 0, trop]) + rng.normal(0, 0.26, (len(g), 3)))
        new = P[g] + dr * step
        dd, _ = T.query(new)
        keep = dd > 0.36 * step
        if not keep.any():
            # vastgelopen punten verwijderen
            al = np.where(alive)[0]
            alive[al[ok]] = False
            continue
        new = new[keep]
        g = g[keep]
        active += list(range(len(P), len(P) + len(new)))
        P = np.vstack([P, new])
        par += list(g)
        dn, _ = cKDTree(new).query(A)
        alive &= dn > dk
        dcur = max(dcur * 0.985, 1.5)
    par = np.array(par)
    return P, par, ntr, rng


def radii(P, par, ntr, rtip=0.0062, n=2.35, rbase=0.30, z0=5):
    N = len(P)
    acc = np.zeros(N)
    r = np.zeros(N)
    nch = np.zeros(N, int)
    for i in range(N):
        if par[i] >= 0:
            nch[par[i]] += 1
    for i in range(N - 1, -1, -1):
        r[i] = rtip if acc[i] == 0 else acc[i] ** (1 / n)
        if par[i] >= 0:
            acc[par[i]] += r[i] ** n
    # stam: schaal naar gewenste stamdikte, takken meeschalen met zachte overgang
    s = rbase / r[int(1.3 / 0.3)]
    w = np.clip((r - 0.012) / (0.060 - 0.012), 0, 1)
    r = r * (1 + (s - 1) * w)
    z = P[:, 2]
    tr = np.arange(N) < ntr
    r[tr] *= 1 + 0.55 * np.exp(-z[tr] / 0.38) + 0.10 * np.exp(-z[tr] / 1.6)
    return r, nch


def smooth(P, par, ntr, it=2):
    N = len(P)
    ch = [[] for _ in range(N)]
    for i in range(N):
        if par[i] >= 0:
            ch[par[i]].append(i)
    Q = P.copy()
    for _ in range(it):
        S = Q.copy()
        for i in range(1, N):
            if i < 3:
                continue
            if len(ch[i]) == 1:
                S[i] = 0.5 * Q[i] + 0.25 * Q[par[i]] + 0.25 * Q[ch[i][0]]
        Q = S
    return Q, ch


def tubes(P, par, ch, r, rng, detail=1.0, rcut=0.0):
    N = len(P)
    V = []
    F = []
    UV = []
    RAD = []
    nv = 0
    stack = [(0, None)]
    main = np.full(N, -1)
    for i in range(N):
        if ch[i]:
            main[i] = max(ch[i], key=lambda c: r[c])
    chains = []
    seeds = [(-1, 0)]
    while seeds:
        p, s = seeds.pop()
        c = [p] if p >= 0 else []
        i = s
        while i >= 0:
            c.append(i)
            for k in ch[i]:
                if k != main[i]:
                    seeds.append((i, k))
            i = main[i]
        chains.append((p, c))
    for p, c in chains:
        c = np.array(c)
        R = r[c].copy()
        if p >= 0:
            R[0] = min(R[0] * 0.8, R[1] * 1.25)
        rm = R[1:].max() if len(R) > 1 else R.max()
        if rm < rcut:
            continue
        if len(c) < 2:
            continue
        Q = P[c]
        k = 14 if rm > 0.16 else 9 if rm > 0.07 else 6 if rm > 0.03 else 4 if rm > 0.013 else 3
        k = max(3, int(round(k * detail)))
        if rm < 0.03 and len(c) > 4:
            sel = np.unique(np.r_[0, np.arange(1, len(c) - 1, 2), len(c) - 1])
            Q = Q[sel]
            R = R[sel]
        if p < 0 and detail >= 1:  # stam verfijnen
            t = np.linspace(0, len(Q) - 1, (len(Q) - 1) * 2 + 1)
            t = np.unique(np.r_[t, 0.15, 0.35, 0.7, 1.2])
            Q = np.stack([np.interp(t, np.arange(len(Q)), Q[:, a]) for a in range(3)], 1)
            R = np.interp(t, np.arange(len(R)), R)
            z = Q[:, 2]
            base = R[int(2.0 / 0.15)] if len(R) > 16 else R[-1]
        T = nrm(np.gradient(Q, axis=0))
        ref = np.array([1.0, 0, 0]) if abs(T[0][0]) < 0.9 else np.array([0, 1.0, 0])
        U = np.zeros_like(Q)
        u = nrm(ref - T[0] * (ref @ T[0]))
        U[0] = u
        for a in range(1, len(Q)):
            u = nrm(u - T[a] * (u @ T[a]))
            U[a] = u
        W = np.cross(T, U)
        a = np.linspace(0, 2 * np.pi, k, endpoint=False)
        ca, sa = np.cos(a), np.sin(a)
        rr = np.repeat(R[:, None], k, 1)
        if p < 0:  # wortelaanzet en onregelmatige stam
            ph = rng.random(4) * 6.28
            fl = np.exp(-Q[:, 2] / 0.45)[:, None]
            rr = rr * (
                1
                + fl * (0.22 * np.sin(5 * a + ph[0]) + 0.14 * np.sin(3 * a + ph[1]))
                + 0.035 * np.sin(2 * a + ph[2] + Q[:, 2:3] * 0.7)
                + 0.02 * np.sin(4 * a + ph[3] - Q[:, 2:3] * 1.9)
            )
        X = Q[:, None, :] + rr[:, :, None] * (ca[None, :, None] * U[:, None, :] + sa[None, :, None] * W[:, None, :])
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
        m = len(Q)
        V.append(X.reshape(-1, 3))
        RAD.append(np.repeat(R, k))
        i0 = nv + np.arange(m - 1)[:, None] * k + np.arange(k)[None, :]
        i1 = nv + np.arange(m - 1)[:, None] * k + (np.arange(k)[None, :] + 1) % k
        F.append(np.stack([i0, i1, i1 + k, i0 + k], -1).reshape(-1, 4))
        per = 2 * np.pi * max(R[0], 0.02)
        ua = np.arange(k) / k
        ub = (np.arange(k) + 1) / k
        uvq = np.zeros((m - 1, k, 4, 2))
        uvq[:, :, 0, 0] = ua * per
        uvq[:, :, 1, 0] = ub * per
        uvq[:, :, 2, 0] = ub * per
        uvq[:, :, 3, 0] = ua * per
        uvq[:, :, 0, 1] = L[:-1, None]
        uvq[:, :, 1, 1] = L[:-1, None]
        uvq[:, :, 2, 1] = L[1:, None]
        uvq[:, :, 3, 1] = L[1:, None]
        UV.append(uvq.reshape(-1, 2))
        nv += m * k
    return np.vstack(V), np.vstack(F), np.vstack(UV), np.concatenate(RAD)


def euler_from_axes(X, Y, Z):
    """kolommen X,Y,Z -> XYZ euler (Blender)"""
    m = np.stack([X, Y, Z], -1)
    cy = np.hypot(m[:, 0, 0], m[:, 1, 0])
    ex = np.arctan2(m[:, 2, 1], m[:, 2, 2])
    ey = np.arctan2(-m[:, 2, 0], cy)
    ez = np.arctan2(m[:, 1, 0], m[:, 0, 0])
    return np.stack([ex, ey, ez], -1)


def leafpoints(P, par, r, nch, rng, n_per, Lmin, Lmax, sig, crown, rthin=0.0125, tip=1.7):
    thin = np.where((r < rthin) & (np.arange(len(P)) > 5))[0]
    w = np.where(nch[thin] == 0, tip, 0.75)
    k = rng.poisson(n_per * w)
    src = np.repeat(thin, k)
    n = len(src)
    t = rng.random((n, 1))
    base = P[src] * (1 - t) + P[np.maximum(par[src], 0)] * t
    pos = base + rng.normal(0, 1, (n, 3)) * np.array([sig, sig, sig * 0.6])
    out = nrm(pos - crown)
    ax = nrm(out * 0.45 + nrm(pos - base) * 0.6 + rng.normal(0, 0.6, (n, 3)) + np.array([0, 0, -0.20]))
    up = nrm(np.array([0, 0, 1.0]) + out * 0.35 + rng.normal(0, 0.45, (n, 3)))
    nn = nrm(up - ax * np.sum(up * ax, 1, keepdims=True))
    sd = np.cross(nn, ax)
    L = rng.uniform(Lmin, Lmax, n)
    dc = np.linalg.norm((pos - crown) * np.array([1, 1, 0.8]), axis=1)
    return dict(
        p=pos, e=euler_from_axes(ax, sd, nn), s=L, rnd=rng.random(n), dep=np.clip(dc / np.percentile(dc, 97), 0, 1)
    )


def make(name, seed, H, z0, R, ztr, rbase, ncl, out, n_per=11.0, **kw):
    t = time.time()
    P, par, ntr, rng = grow(seed, H, z0, R, ztr, ncl=ncl, **kw)
    P, ch = smooth(P, par, ntr)
    r, nch = radii(P, par, ntr, rbase=rbase, z0=z0)
    V, F, UV, RAD = tubes(P, par, ch, r, rng)
    v2, f2, u2, r2 = tubes(P, par, ch, r, rng, detail=0.6, rcut=0.024)
    crown = np.array([P[ntr - 1][0] * 0.6, P[ntr - 1][1] * 0.6, z0 + (H - z0) * 0.42])
    hi = leafpoints(P, par, r, nch, rng, n_per, 0.15, 0.245, 0.25, crown)
    lo = leafpoints(P, par, r, nch, rng, n_per * 0.062, 0.52, 0.80, 0.30, crown)
    mid = leafpoints(P, par, r, nch, rng, n_per * 0.20, 0.33, 0.50, 0.28, crown)
    np.savez_compressed(
        out + f"/{name}.npz",
        V=V,
        F=F,
        UV=UV,
        RAD=RAD,
        v2=v2,
        f2=f2,
        u2=u2,
        r2=r2,
        **{"hi_" + k: v for k, v in hi.items()},
        **{"lo_" + k: v for k, v in lo.items()},
        **{"mid_" + k: v for k, v in mid.items()},
    )
    print(
        name,
        "knopen",
        len(P),
        "hout",
        len(F),
        "bladeren",
        len(hi["p"]),
        "licht",
        len(f2),
        len(lo["p"]),
        "hoogte %.1f breed %.1f" % (P[:, 2].max(), np.percentile(np.hypot(P[:, 0], P[:, 1]), 99) * 2),
        "%.1fs" % (time.time() - t),
        flush=True,
    )


if __name__ == "__main__":
    out = sys.argv[1]
    K = dict(per=24, step=0.27, dk=0.50, di=4.2, sig=0.58, wob=0.055)
    make("eik1", 11, 20.5, 7.2, 6.9, 15.0, 0.29, 300, out, **K)
    make("eik2", 23, 19.5, 6.6, 6.4, 13.5, 0.31, 300, out, **K)
    make("eik3", 37, 21.5, 7.6, 7.2, 16.0, 0.28, 310, out, **K)
    make("eik4", 58, 18.5, 6.8, 6.2, 12.5, 0.25, 270, out, **K)
    make("eik5", 71, 21.0, 7.0, 6.6, 14.0, 0.32, 310, out, **K)
    # smallere bomen voor de dicht geplante noordrij
    make("eik6", 83, 20.0, 7.4, 4.2, 15.0, 0.24, 165, out, n_per=9.5, **K)
    make("eik7", 97, 21.2, 8.0, 3.9, 16.5, 0.26, 165, out, n_per=9.5, **K)
    make("eik8", 113, 18.8, 7.0, 4.4, 14.0, 0.22, 155, out, n_per=9.5, **K)

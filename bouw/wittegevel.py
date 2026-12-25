"""De voorgevel van de witte boerderij uit deel 1: de deur links en vijf ramen, zoals in het echt.

De scene uit Blender heeft de deur in het midden tussen zes ramen. Hier schuiven de ramen en de deur als geheel op, met hun
kozijn en hun schaduw. Alleen de gladde muur en de plint worden opnieuw gelegd, want daar zitten nu op andere plekken gaten.
Maten langs de gevel: a = naar rechts, z = omhoog, d = naar buiten."""

import numpy as np
from scipy.spatial import cKDTree

O = np.array([-31.6, 16.9, 0.0])
A = np.array([0.9601, -0.2797, 0])
N = np.array([-0.2797, -0.9601, 0])
Z = np.array([0, 0, 1.0])
BREED, PLINT, GOOT = 17.9, 0.42, 4.72
DEUR_OUD, DEUR = 8.95, 1.9  # het midden van de deur
RAAM_OUD = (1.75, 4.15, 6.55, 11.35, 13.75, 16.15)
RAAM = {1: 4.75, 2: 7.6, 3: 10.45, 4: 13.3, 5: 16.15}  # welk oud raam waarheen gaat; het eerste vervalt
RUIM = 1.2  # zover naast het midden hoort de muur nog bij dat raam
HOEK = 0.55  # de laatste strook met de zwarte hoekblokken blijft zoals hij is


def lijnen(w, hoe=0.3, min_=0.03):
    """verdeelt een rand in stukken: de vaste maten in w, en ertussen niet verder dan hoe uit elkaar"""
    u = []
    for x in sorted(w):
        if not u or x - u[-1] > min_:
            u.append(x)
    r = [u[0]]
    for a, b in zip(u, u[1:]):
        r += list(np.linspace(a, b, int(np.ceil((b - a) / hoe)) + 1)[1:])
    return np.array(r)


def bron(a):
    """waar op de oude gevel het er net zo uitzag als nu op a, voor de schaduw in de hoekjes"""
    if a < HOEK or a > BREED - HOEK:
        return a
    van, naar = min([(DEUR_OUD, DEUR)] + [(RAAM_OUD[i], c) for i, c in RAAM.items()], key=lambda q: abs(a - q[1]))
    return van + np.clip(a - naar, -RUIM, RUIM)


def vlak(la, lz, gaten, maak, n, oud, stuur):
    """een rooster van vierkantjes zonder de gaten; maak(a, z) geeft de plek, oud(a, z) de schaduw"""
    P, U = [], []
    for a0, a1 in zip(la, la[1:]):
        for z0, z1 in zip(lz, lz[1:]):
            m, h = (a0 + a1) / 2, (z0 + z1) / 2
            if any(g[0] < m < g[2] and g[1] < h < g[3] for g in gaten):
                continue
            for a, z in ((a0, z0), (a1, z0), (a1, z1), (a0, z0), (a1, z1), (a0, z1)):
                P.append(maak(a, z))
                U.append((a, z))
    U = np.array(U)
    ao = oud([(bron(a), z) for a, z in U])
    stuur.append((np.array(P), np.tile(n, (len(P), 1)), U, ao))


def keer(P, Nn, U, ao):
    """draait driehoeken om die met hun achterkant naar buiten liggen"""
    T = P.reshape(-1, 3, 3)
    om = (np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]) * Nn.reshape(-1, 3, 3)[:, 0]).sum(1) < 0
    i = np.arange(len(P)).reshape(-1, 3)
    i[om] = i[om][:, ::-1]
    i = i.ravel()
    return P[i], Nn[i], U[i], ao[i]


def verbouw(mesh):
    """geeft de lijst met vormen van deel 1 terug, met de voorgevel van de witte boerderij verbouwd"""
    uit = []
    for naam, mat, P, Nn, U, ao in mesh:
        if not naam.startswith("Boerderij_117_") or mat in ("Dakpan_oud", "Zink", "Onderdak", "Lood", "Baksteen_oud"):
            uit.append((naam, mat, P, Nn, U, ao))
            continue
        q = np.c_[(P - O) @ A, P[:, 2], (P - O) @ N].reshape(-1, 3, 3)
        m, laag, hoog = q.mean(1), q.min(1), q.max(1)
        nr = Nn.reshape(-1, 3, 3)[:, 0]
        naar_voren = nr @ N > 0.9
        voor = (laag[:, 2] > -0.48) & (hoog[:, 2] < 0.36) & (laag[:, 0] > 0.7) & (hoog[:, 0] < BREED - 0.7)
        muur = (mat == "Stucwerk") & naar_voren & (abs(m[:, 2]) < 0.012) & (hoog[:, 1] < GOOT + 0.01)
        plint = (mat == "Plint_donker") & (hoog[:, 1] < PLINT + 0.02) & (abs(m[:, 2] - 0.02) < 0.05)
        plint &= (m[:, 0] > -0.05) & (m[:, 0] < BREED + 0.05) & (naar_voren | (nr[:, 2] > 0.9) | voor)
        lijst = voor & (hoog[:, 1] < 3.45) & ~muur & ~plint
        weg = muur | plint | lijst
        k3 = np.repeat(~weg, 3)
        delen = [(P[k3], Nn[k3], U[k3], ao[k3])]

        def schuif(k, da):
            s = np.repeat(k, 3)
            delen.append((P[s] + A * da, Nn[s], U[s] + (0 if mat == "glas" else np.array([da, 0])), ao[s]))

        deur = lijst & (abs(m[:, 0] - DEUR_OUD) < 1.2)
        schuif(deur, DEUR - DEUR_OUD)
        if mat == "glas":  # het bovenlicht was aan beide kanten 2 cm te smal
            G, *rest = delen.pop()
            a = (G - O) @ A - DEUR
            delen.append((G + A * (a * 0.035)[:, None], *rest))
        for i, c in RAAM.items():
            k = lijst & (abs(m[:, 0] - RAAM_OUD[i]) < RUIM)
            schuif(k, c - RAAM_OUD[i])
            if mat == "Plint_donker":  # het derde zwarte blok boven het raam, in het midden
                schuif(k & (m[:, 0] < RAAM_OUD[i]), c - RAAM_OUD[i] + 0.5)

        gat_deur = (DEUR - 0.68, 0.28, DEUR + 0.68, 3.05)
        gaten = [gat_deur] + [(c - 0.56, 0.95, c + 0.56, 2.92) for c in RAAM.values()]
        rand = [0, BREED] + [x for g in gaten for x in (g[0], g[2])]
        if mat == "Stucwerk":
            rand += [x for g in gaten for x in (g[0] - 0.12, g[2] + 0.12)] + [DEUR - 0.95, DEUR + 0.95]
            la, lz = lijnen(rand), lijnen([PLINT, 0.55, 0.875, 0.95, 2.92, 3.05, 3.19, 3.25, 3.37, 3.6, 4.42, GOOT])
        elif mat == "Plint_donker":
            la, lz = lijnen([-0.035, BREED + 0.035] + rand), np.array([-0.3, 0.0, 0.1, 0.28, PLINT])
        else:
            uit.append((naam, mat) + tuple(np.concatenate([d[i] for d in delen]) for i in range(4)))
            continue
        s = np.repeat((muur | plint) & naar_voren, 3)
        w = np.unique(np.c_[q.reshape(-1, 3)[s][:, :2], ao[s]].round(3), axis=0)
        boom = cKDTree(w[:, :2])

        def oud(p):
            d, i = boom.query(p, 4)
            g = 1 / (d + 0.02)
            return (w[i, 2] * g).sum(1) / g.sum(1)

        punt = lambda d: lambda a, z: O + A * a + Z * z + N * d
        if mat == "Stucwerk":
            vlak(la, lz, gaten, punt(0), N, oud, delen)
        else:
            vlak(la, lz, gaten, punt(0.035), N, oud, delen)
            # de bovenkant van de plint, en de twee kanten bij de deur
            vlak(
                la,
                [0, 0.035],
                [(g[0], -1, g[2], 1) for g in [gat_deur]],
                lambda a, d: O + A * a + Z * PLINT + N * d,
                Z,
                lambda p: oud([(a, PLINT) for a, _ in p]) * 0.9,
                delen,
            )
            for x, r in ((gat_deur[0], 1), (gat_deur[2], -1)):
                h = [(0.28, 0), (0.28, 0.035), (PLINT, 0.035), (0.28, 0), (PLINT, 0.035), (PLINT, 0)][::r]
                Q = np.array([O + A * x + Z * z + N * d for z, d in h])
                delen.append((Q, np.tile(A * r, (6, 1)), np.array([(d, z) for z, d in h]), np.full(6, 0.6)))
        uit.append((naam, mat) + keer(*(np.concatenate([d[i] for d in delen]).astype(np.float32) for i in range(4))))
    return uit

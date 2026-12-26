"""Muren, daken, goten, dakkapellen en schoorstenen wegschrijven."""

import json
import os

import afwerking
import platdak
import riet
import schuurdak
from bijzonder import *

KEYS = {p.i: BK.key(*p.c) for p in PN}
for p in PN:
    for g in p.G:
        g.k = KEYS[p.i]
ZT = E[:, 4:6]
WZ = np.where(NB[:, None] >= 0, np.minimum(NZ, ZT), 0.0)
drop = (ZT - WZ).max(1)
isw = drop > 0.06
SAME = np.array([NB[i] >= 0 and FA[NB[i]].pi == FA[int(E[i, 6])].pi for i in range(len(E))])


def paneel(p):
    return (
        ("stuc", p.st.paneel if p.st.pf > 0.5 else WIT)
        if p.st.r.random() < 0.7
        else ("hout_schutting", (0.7, 0.72, 0.7))
    )


# --- dakkleur en zonnepanelen zoals op de luchtfoto (dakfoto.py) ---
with open(os.path.join(BRON, "daken.json"), encoding="utf-8") as f:
    DAKEN = json.load(f)
# met de hand van dezelfde luchtfoto: daken waar dakfoto.py de panelen niet van de pannen kan onderscheiden
with open(os.path.join(BRON, "zonnepanelen.json"), encoding="utf-8") as f:
    for k_, z_ in json.load(f).items():
        d_ = DAKEN.setdefault(k_, {})
        d_["zon"] = d_.get("zon", []) + z_
anders = 0
ROOD = {}  # een rij heeft meestal een soort pannen: de middelste waarde van de rij telt, dat vangt schaduw en bomen op
for ps in gp.values():
    w = [k[0] for k in (DAKEN.get(str(p.id)[-6:], {}).get("k") for p in ps) if k]
    for p in ps:
        ROOD[p.i] = float(np.median(w)) if len(w) > 2 else None
for p in PN:
    k = DAKEN.get(str(p.id)[-6:], {}).get("k")
    if not k and ROOD.get(p.i) is not None:  # helemaal vol panelen: zoals de buren
        k = [ROOD[p.i], 0, 0.5, 0.5, 0.5]
    if not k or p.s != "huis" or p.pan == "riet":
        continue
    rood, licht = k[0] if ROOD.get(p.i) is None else ROOD[p.i], sum(k[2:]) / 3
    soort = "pan_oranje" if rood > 0.24 else "pan_bruin" if rood > 0.13 else "pan_donker"
    # wat vanaf de straat is gezien blijft staan, behalve als de foto duidelijk iets anders laat zien
    if (soort == "pan_oranje") != (p.pan == "pan_oranje") or soort == "pan_bruin" and p.pan == "pan_donker":
        anders += 1
        p.pan = soort
        t = {"pan_oranje": (0.88, 0.84, 0.88), "pan_bruin": (0.80, 0.74, 0.74), "pan_donker": (1.08, 1.05, 1.03)}[soort]
        p.pt = tuple(np.array(t) * np.clip(licht / 0.5, 0.85, 1.15))
print("daken met een andere kleur dan gedacht", anders)
for q in FA:  # riet is geen vlak met pannen maar een dikke kap: riet.py
    q.riet = riet.is_riet(q, PN[q.pi])
KAPPEN = riet.leg(PN, FA, TR, E, NB, L, drop, gp.values())

uoff = lambda x, y, u: float((x * u[0] + y * u[1]) % 50)
DKP = {}
# waar het raam van een dakkapel met een scheve onderkant begint, voor zijn zijwangen
DREMPEL = {}
for i in np.where(isw & SAME & (NB >= 0))[0]:
    fa, dak = FA[int(E[i, 6])], FA[NB[i]]
    if L[i] > 1 and abs(WZ[i][0] - WZ[i][1]) >= 0.25 and min(ZT[i]) - max(WZ[i]) > 0.73:
        if dak.n[:2] @ NO[i] > 0.8 * np.hypot(*dak.n[:2]):
            DREMPEL[fa] = max(DREMPEL.get(fa, 0), max(WZ[i]) + 0.04)
for i in np.where(isw)[0]:
    fa = FA[int(E[i, 6])]
    if getattr(fa, "eigen", False):  # deze muren tekent kerk.py
        continue
    p = PN[fa.pi]
    a, b = E[i, :2], E[i, 2:4]
    l = L[i]
    z0, z1 = WZ[i]
    t0, t1 = ZT[i]
    k = KEYS[p.i]
    stuk = [(0.0, t0), (1.0, t1)]
    if fa.riet:  # de muur houdt op in het riet, en tussen twee rieten vlakken zit geen muur
        if NB[i] >= 0 and FA[NB[i]].riet and drop[i] < 0.5:
            continue
        stuk = [
            (f, max(riet.muurtop(fa.kap, a + (b - a) * f, t0 + (t1 - t0) * f), z0 + (z1 - z0) * f + 0.02))
            for f in np.linspace(0, 1, riet.stukken(l, t0, t1) + 1)
        ]
        t0, t1 = stuk[0][1], stuk[-1][1]
    s0 = uoff(*a, U[i])
    n = (*NO[i], 0)
    dk = SAME[i] and fa.a < (34 if p.kap else 16) and drop[i] < 2.9 and FA[NB[i]].pitch > 18 and fa.pitch < 30
    kapz = (getattr(p, "o", None) or {}).get("kapz", 4.3)
    opbouw = p.kap and p.s == "huis" and SAME[i] and z0 > kapz and 0.8 < drop[i] < 3.3 and fa.pitch < 40 and fa.a < 60
    dk = dk or opbouw
    if dk:
        if fa not in DKP:
            DKP[fa] = p.kap or (("riet", p.pt) if fa.riet else paneel(p))
        m, t = DKP[fa]
    elif fa.riet and SAME[i] and FA[NB[i]].riet and drop[i] < 1.6:  # de wang van een opgelichte dakvoet
        m, t = "riet", p.pt
    elif SAME[i] and p.s == "huis" and drop[i] < 0.5:
        m, t = (p.pan, p.pt) if fa.pitch > 11 else ("stuc", p.st.goot)
    elif p.opb and SAME[i] and z0 > getattr(p, "opbz", 4.6) and drop[i] > 0.5:
        m, t = p.opb
    else:
        m, t = p.m, p.mt
    m, t = getattr(fa, "steen", None) or (m, t)
    voor = NB[i] >= 0 and (FA[NB[i]].n[:2] @ NO[i] > 0 or (opbouw and abs(NO[i] @ p.front) > 0.7))
    # ligt de onderkant van een dakkapel scheef in de open data, dan staat het raam boven het hoogste punt, met pannen eronder
    scheef = abs(z1 - z0) >= 0.25
    recht = NB[i] >= 0 and FA[NB[i]].n[:2] @ NO[i] > 0.8 * np.hypot(*FA[NB[i]].n[:2])
    kapel = dk and l > 1.0 and voor and (not scheef or recht)
    # onder het raam loopt het dak door, ook aan de zijkant van de dakkapel
    zs = (
        max(z0, z1) + 0.04 if kapel and scheef and min(t0, t1) - max(z0, z1) > 0.73 else DREMPEL.get(fa, 0) if dk else 0
    )
    if not fa.riet and zs - 0.05 > min(z0, z1) and min(t0, t1) > zs:
        o0, o1 = max(z0, zs), max(z1, zs)
        BK.quad(
            ((*a, z0), (*b, z1), (*b, o1), (*a, o0)),
            ((s0, z0), (s0 + l, z1), (s0 + l, o1), (s0, o0)),
            LI[p.pan],
            p.pt,
            n=n,
            k=k,
        )
        z0, z1 = o0, o1
    for (f0, u0), (f1, u1) in zip(stuk[:-1], stuk[1:]):
        c0, c1, v0, v1 = a + (b - a) * f0, a + (b - a) * f1, z0 + (z1 - z0) * f0, z0 + (z1 - z0) * f1
        BK.quad(
            ((*c0, v0), (*c1, v1), (*c1, u1), (*c0, u0)),
            ((s0 + l * f0, v0), (s0 + l * f1, v1), (s0 + l * f1, u1), (s0 + l * f0, u0)),
            LI[m],
            t,
            n=n,
            k=k,
            ao=(0.8, 0.8, 1, 1) if z0 < 0.1 else (0.85, 0.85, 1, 1),
        )
    if kapel:  # dakkapel-voorkant
        p.dakkapel = True
        h = min(t0, t1) - max(z0, z1) - 0.28
        if h > 0.45:
            nk, bk = p.kraam or (("r2x2", 9) if fa.riet else ("slaap3" if l < 3 else "smalr", 2.3))
            la, ce = RAAM[nk]
            nn = max(1, round(l / bk))
            w = min(1.35, l * 0.6) if fa.riet else (l - 0.24) / nn  # in riet een klein raam in het midden
            h = min(h, 1.35) if h < 1.6 else 1.3
            for j in range(nn):
                q = lambda s, z: (a[0] + U[i, 0] * s + NO[i, 0] * 0.02, a[1] + U[i, 1] * s + NO[i, 1] * 0.02, z)
                s = ((l - w) / 2 if fa.riet else 0.12 + j * w) + 0.04
                zz = max(z0, z1) + 0.16
                BK.quad(
                    (q(s, zz), q(s + w - 0.08, zz), q(s + w - 0.08, zz + h), q(s, zz + h)),
                    ((0, 0), (w - 0.08, 0), (w - 0.08, h), (0, h)),
                    la,
                    p.st.koz,
                    n=n,
                    par=(w - 0.08, h),
                    cel=ce,
                    k=k,
                )
    boven = SAME[i] and not dk and p.s == "huis" and 2.2 < z0 < 4.4 and min(t0, t1) - max(z0, z1) > 1.9 and l > 1.5
    if boven:  # verdieping achter een uitbouw: gewone ramen
        o = getattr(p, "o", None) or {}
        vk = NO[i] @ p.front > 0.75
        nn = max(1, round(l / 2.9))
        mw, mh = o.get("m2", (1.5, 1.25)) if vk else (1.35, 1.2)
        w = min(mw, l / nn - 0.6)
        zz = max(max(z0, z1) + 0.45, 3.4)
        h = min(mh, min(t0, t1) - zz - 0.3)
        if w > 0.45 and h > 0.5:
            la, ce = RAAM[o.get("rb", "slaap") if vk and w > 0.9 else "slaap" if w > 0.9 else "klein"]
            for j in range(nn):
                s = (j + 0.5) * l / nn - w / 2
                q = lambda s, z: (a[0] + U[i, 0] * s + NO[i, 0] * 0.014, a[1] + U[i, 1] * s + NO[i, 1] * 0.014, z)
                BK.quad(
                    (q(s, zz), q(s + w, zz), q(s + w, zz + h), q(s, zz + h)),
                    ((0, 0), (w, 0), (w, h), (0, h)),
                    la,
                    p.st.koz,
                    n=n,
                    par=(w, h),
                    cel=ce,
                    k=k,
                )
    if (
        NB[i] < 0 and l > 0.5 and z0 < 0.1 and p.s in ("huis", "flat", "groot", "winkel", "zaal", "woon", "rij")
    ):  # plint
        q = lambda s, z, o: (a[0] + U[i, 0] * s + NO[i, 0] * o, a[1] + U[i, 1] * s + NO[i, 1] * o, z)
        BK.quad(
            (q(0, -0.1, 0.015), q(l, -0.1, 0.015), q(l, 0.28, 0.015), q(0, 0.28, 0.015)),
            ((s0, 0), (s0 + l, 0), (s0 + l, 0.38), (s0, 0.38)),
            LI["beton"],
            (0.55, 0.54, 0.53),
            n=n,
            k=k,
            ao=(0.7, 0.7, 0.9, 0.9),
        )
# --- dakvlakken ---
nd = 0
straatkleur = lambda k: np.maximum(lin(k) - (0, 0, 0.03), 0.01) * (0.42, 0.435, 0.50)  # zelfde ijking als de straten
SCHUREN = schuurdak.laad()
for q in FA:
    q.schuur = schuurdak.zoek(SCHUREN, q) if PN[q.pi].s in ("hal", "stal") else None
for fi, q in enumerate(FA):
    p = PN[q.pi]
    k = KEYS[p.i]
    S_ = p.st
    P_, I = earcut([q.o[:, :2]] + [h[:, :2] for h in q.h])
    if not len(I):
        continue
    Z = np.concatenate([q.o] + q.h)
    if q.pitch > 11:
        e1 = np.array([-q.n[1], q.n[0], 0])
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(q.n, e1)
        if e2[2] < 0:
            e1, e2 = -e1, -e2
        if p.s in ("hal", "stal") and q.a > 25:
            r = [(FA[i].a, FA[i].schuur[0]) for i in p.fi if FA[i].schuur]
            # half het dakvlak zelf en half het hele pand: zo valt de zonkant van de foto er grotendeels uit
            kl = np.average([k for _, k in r], 0, [a for a, _ in r]) if r else p.kl
            kl = (kl + q.schuur[0]) / 2 if q.schuur else kl
            la, t = "golfplaat", tuple(np.clip(straatkleur(kl) / TM["golfplaat"], 0.2, 2))
        elif p.s == "schuur" and S_.pf < 0.35 and q.pitch < 28:
            la, t = "dakleer", (0.8, 0.8, 0.8)
        elif p.s == "kas, warenhuis":
            la, t = "golfplaat", (1.7, 1.8, 1.8)
        elif p.s in ("kerk", "Sint-Maartenskerk", "toren"):
            la, t = "pan_donker", (1.0, 1.02, 1.08)
        else:
            la, t = p.pan, p.pt
    else:
        e1 = np.array([1.0, 0, 0])
        e2 = np.array([0, 1.0, 0])
        kl = platdak.kleur(DAKEN, p, q)
        c = straatkleur(kl)
        v = kl.mean()
        if kl[1] - max(kl[0], kl[2]) > 0.03 and v < 0.5:
            la, t = "gras", (0.8, 0.8, 0.7)
        elif p.s == "tank":
            la, t = "beton", (0.8, 0.86, 0.8)
        else:
            la = "dakleer" if v < 0.62 else "beton"
            t = tuple(np.clip(c / TM[la], 0.35, 1.9))
    o = q.m
    R_ = Z - o
    uv = np.stack([R_ @ e1, R_ @ e2], 1)
    if not q.riet:
        BK.poly(Z, I, q.n, uv, LI[la], t, k=k)
    q.la, q.lt = la, t
    q.e1, q.e2 = e1, e2
# lichtplaten in stallen en loodsen
for p in PN:
    if p.s in ("hal", "stal"):
        nd += groot.daklicht(p, [FA[i] for i in p.fi if hasattr(FA[i], "la")], KEYS[p.i])
print("lichtplaten", nd)
# twee dakvlakken naast elkaar in een vlak: door het afronden op centimeters blijft daar een kier. Leg er een strook onder
for i in range(len(E)):
    if NB[i] < 0 or drop[i] > 0.28 or L[i] < 0.5:
        continue
    q, buur = FA[int(E[i, 6])], FA[NB[i]]
    if q.pitch > 11 and hasattr(q, "la") and not q.riet and q.n @ buur.n > 0.97:
        a, b, no = E[i, :2], E[i, 2:4], NO[i] * 0.14
        gx, gy = -q.n[0] / q.n[2], -q.n[1] / q.n[2]  # helling van het dak
        dz = (gx * no[0] + gy * no[1]) * 1.0
        za, zb = ZT[i] - drop[i] - 0.025
        V = ((*(a - no), za - dz), (*(b - no), zb - dz), (*(b + no), zb + dz), (*(a + no), za + dz))
        vlk = [(np.array(v) - q.m) for v in V]
        U_ = [(v @ q.e1, v @ q.e2) for v in vlk]
        BK.poly(V, [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]], q.n, U_, LI[q.la], q.lt, k=KEYS[PN[q.pi].i], fijn=True)
BD = np.where((drop > 0.28))[0]
for i in BD:
    q = FA[int(E[i, 6])]
    p = PN[q.pi]
    k = KEYS[p.i]
    S_ = p.st
    a, b = E[i, :2], E[i, 2:4]
    l = L[i]
    no = NO[i]
    u = U[i]
    za, zb = ZT[i]
    n = (*no, 0)
    if l < 0.25 or not hasattr(q, "la") or q.riet or getattr(p, "strak", False):
        continue
    tn = math.tan(math.radians(q.pitch))
    w3 = lambda s, o, z: (a[0] + u[0] * s + no[0] * o, a[1] + u[1] * s + no[1] * o, z)
    gc = S_.goot if p.s not in ("stal", "hal", "schuur") else ZINK
    # daken in een rij verspringen een klein stukje: daar loopt geen witte lijst maar gewoon pannen door
    if NB[i] >= 0 and drop[i] < 0.75 and p.s == "huis" and FA[NB[i]].pitch > 11 and abs(zb - za) >= 0.1 * l:
        gc = tuple(np.clip(np.asarray(q.lt) * TM[q.la] / TM["verf"], 0, 2)) if q.la in TM else gc
    klein = p.s == "schuur" or q.a < 9
    if q.pitch > 11:
        if abs(zb - za) < 0.1 * l:
            if q.n[:2] @ no > 0.05:  # goot
                ov = 0.10 if klein else 0.34 if p.s in ("huis", "stal", "eigen") else 0.22
                knik = (getattr(p, "o", None) or {}).get("mans")  # knik van een mansardekap: geen goot
                knik = bool(knik) and za > knik + 0.9
                if knik:
                    ov = 0.12
                z = za - ov * tn
                zz = zb - ov * tn
                e = 0.0 if klein else 0.1
                UV = [
                    ((np.array(w3(s, o, z_)) - q.m) @ q.e1, (np.array(w3(s, o, z_)) - q.m) @ q.e2)
                    for s, o, z_ in ((0, 0, za), (0, ov, z), (l, ov, zz), (l, 0, zb))
                ]
                BK.quad(
                    (w3(-e, 0, za), w3(-e, ov, z), w3(l + e, ov, zz), w3(l + e, 0, zb)),
                    UV,
                    LI[q.la],
                    q.lt,
                    n=tuple(q.n),
                    k=k,
                )
                if ov > 0.15:
                    BK.quad(
                        (w3(l + e, 0, zb - 0.02), w3(l + e, ov, zz - 0.1), w3(-e, ov, z - 0.1), w3(-e, 0, za - 0.02)),
                        ((0, 0), (0, ov), (l, ov), (l, 0)),
                        LI["verf"],
                        tuple(np.array(gc) * 0.9),
                        k=k,
                        ao=(0.55, 0.8, 0.8, 0.55),
                    )
                if knik:
                    continue
                BK.doos(
                    w3(-e, ov - 0.02, z - 0.11),
                    u * (l + 2 * e),
                    no * 0.13,
                    0.12,
                    LI["verf"],
                    gc,
                    faces="tnew" if not klein else "tn",
                    k=k,
                )
            continue
        if q.n[:2] @ no < -0.3 * np.hypot(*q.n[:2]) and abs(zb - za) < 0.1 * l:
            continue
        ov = 0.05 if klein else 0.13
        c = (np.array(w3(0, 0, za)) - q.m, np.array(w3(l, 0, zb)) - q.m)  # windveer
        BK.quad(
            (w3(0, 0, za + 0.03), w3(0, ov, za + 0.03), w3(l, ov, zb + 0.03), w3(l, 0, zb + 0.03)),
            (
                (c[0] @ q.e1, c[0] @ q.e2),
                (c[0] @ q.e1 + ov, c[0] @ q.e2),
                (c[1] @ q.e1 + ov, c[1] @ q.e2),
                (c[1] @ q.e1, c[1] @ q.e2),
            ),
            LI[q.la],
            q.lt,
            n=tuple(q.n),
            k=k,
        )
        BK.quad(
            (w3(0, ov, za - 0.18), w3(l, ov, zb - 0.18), w3(l, ov, zb + 0.04), w3(0, ov, za + 0.04)),
            ((0, 0), (l, 0), (l, 0.22), (0, 0.22)),
            LI["verf"],
            gc,
            n=n,
            k=k,
        )
        if not klein:
            BK.quad(
                (w3(l, 0, zb - 0.18), w3(l, ov, zb - 0.18), w3(0, ov, za - 0.18), w3(0, 0, za - 0.18)),
                ((0, 0), (ov, 0), (ov, l), (0, l)),
                LI["verf"],
                tuple(np.array(gc) * 0.8),
                k=k,
                ao=(0.6,) * 4,
            )
    else:
        if NB[i] >= 0 and SAME[i] and drop[i] < 0.5:
            continue
        hb = 0.16 if klein else 0.30
        ov = 0.05 if klein else 0.09
        m = (LI["verf"], gc) if S_.pf < 0.7 else (LI["hout_schutting"], (0.7, 0.62, 0.55))
        z = za
        BK.quad(
            (w3(-ov, ov, z - hb), w3(l + ov, ov, z - hb), w3(l + ov, ov, z + 0.05), w3(-ov, ov, z + 0.05)),
            ((0, 0), (l, 0), (l, hb + 0.05), (0, hb + 0.05)),
            *m,
            n=n,
            k=k
        )
        BK.quad(
            (w3(-ov, ov, z + 0.05), w3(l + ov, ov, z + 0.05), w3(l + ov, -0.08, z + 0.05), w3(-ov, -0.08, z + 0.05)),
            ((0, 0), (l, 0), (l, 0.17), (0, 0.17)),
            LI["verf"],
            ZINK,
            n=(0, 0, 1),
            k=k,
        )
        if not klein:
            BK.quad(
                (w3(l + ov, 0, z - hb), w3(l + ov, ov, z - hb), w3(-ov, ov, z - hb), w3(-ov, 0, z - hb)),
                ((0, 0), (ov, 0), (ov, l), (0, l)),
                m[0],
                m[1],
                n=(0, 0, -1),
                k=k,
                ao=(0.5,) * 4,
            )
# --- nok, schoorsteen, dakramen, zonnepanelen ---
RD_ = [
    (i, NB[i])
    for i in range(len(E))
    if NB[i] >= 0 and drop[i] < 0.12 and L[i] > 1.0 and abs(ZT[i, 0] - ZT[i, 1]) < 0.1 * L[i] and i < 1e9
]
seen = set()
nr = ns = nz = nv = 0
NOK = {}
for i, j in RD_:
    a = FA[int(E[i, 6])]
    b = FA[j]
    if a.pitch < 18 or b.pitch < 18 or a.n[:2] @ NO[i] > -0.2 or b.n[:2] @ NO[i] < 0.2:
        continue
    key = (round(MID[i, 0] * 2), round(MID[i, 1] * 2))
    if (
        key in seen
        or (key[0] + 1, key[1]) in seen
        or (key[0] - 1, key[1]) in seen
        or (key[0], key[1] + 1) in seen
        or (key[0], key[1] - 1) in seen
    ):
        continue
    seen.add(key)
    p = PN[a.pi]
    if getattr(p, "strak", False):
        continue
    z = ZT[i].max()
    u = U[i]
    no = NO[i]
    q0 = E[i, :2] - no * 0.13
    # nokvorst
    A, B_ = E[i, :2], E[i, 2:4]
    k = KEYS[p.i]
    lt = a.lt if hasattr(a, "lt") else (1, 1, 1)
    la = LI[a.la] if hasattr(a, "la") else LI["pan_donker"]
    d_ = 0.13
    if a.riet and b.riet:
        p.__dict__.setdefault("nok", []).append((A, B_))
    for s in () if a.riet and b.riet else (1, -1):
        o = no * s
        za = ZT[i]
        tn = math.tan(math.radians((b if s > 0 else a).pitch))
        c = (
            (*(A + o * d_), za[0] - d_ * tn + 0.05),
            (*(B_ + o * d_), za[1] - d_ * tn + 0.05),
            (*B_, za[1] + 0.07),
            (*A, za[0] + 0.07),
        )
        c = c if s > 0 else (c[1], c[0], c[3], c[2])
        BK.quad(c, ((0, 0), (L[i], 0), (L[i], 0.2), (0, 0.2)), la, tuple(np.array(lt) * 0.85), k=k)
    if L[i] > 2.0 and (p.i not in NOK or NOK[p.i][0] < L[i]):
        NOK[p.i] = (L[i], i, z)


def schoorsteen(p, c, u, n, z, h, rij):
    """gemetselde schoorsteen met betonnen dekplaat en pijp, midden op c, h meter boven het dak"""
    global ns
    w = (0.95 if p.schoor != 2 else 0.7) if rij else 0.62 if p.jaar > 1950 else 0.8
    o = c - u * w / 2 - n * 0.24
    m = (p.m, p.mt) if p.m.startswith("steen") else ("steen_oud", (1, 1, 1))
    m = (getattr(p, "boer", None) or {}).get("schoor", m)
    k = KEYS[p.i]
    BK.doos((*o, z - 0.5), u * w, n * 0.48, h + 0.5, LI[m[0]], m[1], faces="nesw", k=k)
    plaat = (*(o - u * 0.06 - n * 0.06), z + h)
    BK.doos(plaat, u * (w + 0.12), n * 0.6, 0.08, LI["beton"], (0.8, 0.8, 0.8), k=k, faces="tneswb")
    pijp = (*(c - u * 0.12 - n * 0.12), z + h + 0.08)
    BK.doos(pijp, u * 0.24, n * 0.24, 0.3, LI["steen_rood"], (1.1, 0.8, 0.7), k=k)
    ns += 1


with open(os.path.join(BRON, "schoorstenen.json"), encoding="utf-8") as f:  # schoorsteen.py
    SCHOOR = json.load(f)
for pi, (l, i, z) in NOK.items():
    p = PN[pi]
    S_ = p.st
    r = S_.r
    if p.s not in ("huis", "groot") and not getattr(p, "boer", None) or p.opp < 40:
        continue
    rij = p.gn > 2
    # wat gemeten is telt; alleen waar een boom over het dak hangt blijft het een schatting
    gemeten = SCHOOR.get(str(p.id)[-6:])
    if gemeten is None:
        geloot = p.schoor is None and p.jaar < 1996 and r.random() < 0.8
        # in een rij staat de schoorsteen op de muur met de buren: een per twee huizen (1) of bij elk huis (2)
        if not (geloot or p.schoor in (1, 2)) or rij and p.schoor != 2 and p.k % 2:
            continue
        links = np.array([-p.front[1], p.front[0]]) @ U[i] < 0
        e = (0.0 if links else l) if rij else l * r.choice([0.16, 0.84, 0.5], p=[0.4, 0.4, 0.2])
        c = E[i, :2] + U[i] * (e if rij else np.clip(e, 0.35, l - 0.35))
        schoorsteen(p, c, U[i], NO[i], z, 0.95 + r.random() * 0.35, rij)
        continue
    for x, y, h in gemeten:
        c = np.array((x, y))
        langs, dwars = (c - E[i, :2]) @ U[i], (c - E[i, :2]) @ NO[i]
        if abs(dwars) < 0.8 and -0.5 < langs < l + 0.5:
            c, zd = E[i, :2] + U[i] * np.clip(langs, 0.3, max(l - 0.3, 0.3)), z  # op de nok
        else:
            F = [FA[f] for f in p.fi if FA[f].n[2] > 0.2 and FA[f].poly.distance(Point(x, y)) < 0.3]
            if not F:
                continue
            zd = max(f.m[2] - f.n[:2] @ (c - f.m[:2]) / f.n[2] for f in F)
        # de kaart middelt over een halve meter, de echte top ligt iets hoger
        schoorsteen(p, c, U[i], NO[i], zd, min(max(h + 0.15, 0.6), 1.7), rij)


def opdak(q, cx, cy, w, h, naam, koz, k, dz=0.05):
    """rechthoek op dakvlak: cx langs de goot, cy omhoog, t.o.v. midden"""
    la, ce = RAAM[naam]
    P0 = q.m + q.n * dz
    f = lambda x, y: tuple(P0 + q.e1 * x + q.e2 * y)
    BK.quad(
        (f(cx - w / 2, cy - h / 2), f(cx + w / 2, cy - h / 2), f(cx + w / 2, cy + h / 2), f(cx - w / 2, cy + h / 2)),
        ((0, 0), (w, 0), (w, h), (0, h)),
        la,
        koz,
        n=tuple(q.n),
        par=(w, h),
        cel=ce,
        k=k,
    )


def dakkapel(q, p, f, w, z0, cel, h=1.36):
    """dakkapel op een schuin dak: voorkant rechtop, plat dakje terug tot het dakvlak"""
    af = q.n[:2] / np.linalg.norm(q.n[:2])  # richting omlaag langs het dak
    g = Gevel()
    g.n, g.u, g.k, g.p = af, np.array([-af[1], af[0]]), KEYS[p.i], p
    s = q.o[:, :2] @ g.u
    g.a = q.m[:2] + g.u * (s.min() - q.m[:2] @ g.u)
    g.L = float(s.max() - s.min())
    x = plekken_op(p, g, [(f, w)])[0][0]
    tn = math.tan(math.radians(q.pitch))
    z0 = max(z0, float(q.o[:, 2].min()) + 0.18)
    diep = (h + 0.1) / tn
    voet = q.m[:2] + g.u * (s.min() + x - q.m[:2] @ g.u) + af * (q.m[2] - z0) / tn
    kader = q.poly.buffer(0.25)
    for _ in range(5):  # smaller maken tot hij op het dakvlak past
        hoek = [voet + g.u * (k * w / 2) - af * d for k, d in ((-1, 0), (1, 0), (1, diep), (-1, diep))]
        if all(kader.contains(Point(c)) for c in hoek):
            break
        w *= 0.82
    else:
        return False
    g.a, g.L = voet - g.u * w / 2, w
    g.S, g.Z = np.array([0.0, w]), np.array([99.0, 99.0])
    g.zmin = g.zmax = 99.0
    m, t = p.kap or ("verf", WIT)
    z1 = z0 + h + 0.1
    b = lambda s, d, z: pt(g, s, z, -d)
    BK.quad(
        (b(0, 0, z0 - 0.06), b(w, 0, z0 - 0.06), b(w, 0, z1), b(0, 0, z1)),
        ((0, 0), (w, 0), (w, h), (0, h)),
        LI[m],
        t,
        n=(*af, 0),
        k=g.k,
    )
    for s_, sg in ((0.0, -1), (w, 1)):  # wangen
        onder, boven, achter = b(s_, 0, z0 - 0.06), b(s_, 0, z1), b(s_, diep, z1)
        c, uv = (
            ((onder, boven, achter), ((0, 0), (0, h), (diep, h)))
            if sg < 0
            else ((onder, achter, boven), ((0, 0), (diep, h), (0, h)))
        )
        BK.quad((*c, c[2]), (*uv, uv[2]), LI[m], t, n=(*(g.u * sg), 0), k=g.k)
    BK.doos(
        (*(voet - g.u * (w / 2 + 0.12) - af * diep), z1),
        g.u * (w + 0.24),
        af * (diep + 0.18),
        0.14,
        LI["verf"],
        p.st.goot,
        faces="tnewb",
        k=g.k,
    )
    n = max(1, round(w / ((p.kraam or ("", 2.3))[1])))
    b_ = (w - 0.16) / n
    for i in range(n):
        raam(g, cel, 0.08 + i * b_ + 0.03, z0 + 0.05, b_ - 0.06, h - 0.08, p.st.koz, None, 0.014)
    q.vol = p.dakkapel = True
    return True


nk = 0
for p in PN:
    lijst = (getattr(p, "o", None) or {}).get("kp")
    if not lijst or p.s != "huis" or getattr(p, "dakkapel", False) and not p.o.get("kpf"):
        continue
    c = [
        FA[i]
        for i in p.fi
        if 24 < FA[i].pitch < 72 and FA[i].a > 9 and FA[i].n[:2] @ p.front > 0.45 * np.hypot(*FA[i].n[:2])
    ]
    if not c:
        continue
    q = max(c, key=lambda q: q.a)
    for f, w, z0, cel in lijst:
        nk += dakkapel(q, p, f, w, z0, cel)
print("dakkapellen erbij", nk)
# elk zonnepaneel bij zijn dakvlak zoeken; op dakvlakken met een dakkapel erin past het vaak niet meer
ZON = {}
for p in PN:
    if getattr(p, "strak", False):  # op de kerk liggen leien en lood, de luchtfotolezer ziet die voor panelen aan
        continue
    for x, y, ligt in DAKEN.get(str(p.id)[-6:], {}).get("zon", ()):
        for i in p.fi:
            q = FA[i]
            if (
                hasattr(q, "e1")
                and not q.riet
                and 14 < q.pitch < 62
                and not getattr(q, "vol", False)
                and q.poly.contains(Point(x, y))
            ):
                z = q.m[2] - ((x - q.m[0]) * q.n[0] + (y - q.m[1]) * q.n[1]) / q.n[2]
                c = np.array([x, y, z]) - q.m
                ZON.setdefault(id(q), []).append(((c @ q.e1, c @ q.e2), (1.63, 0.96) if ligt else (0.96, 1.63)))
                break
for q in FA:  # panelen op stallen en hallen
    if q.schuur:
        for x, y, b, h in q.schuur[2] if hasattr(q, "e1") else ():
            nx, ny = schuurdak.panelen(b, h)
            for i, j in np.ndindex(nx, ny):
                c = (x + ((i + 0.5) / nx - 0.5) * b, y + ((j + 0.5) / ny - 0.5) * h)
                opdak(q, *c, b / nx - 0.03, h / ny - 0.03, "dak", (0.12, 0.13, 0.16), KEYS[q.pi], 0.09)
    elif PN[q.pi].s != "huis":
        for c, m in ZON.get(id(q), ()):
            opdak(q, *c, *m, "dak", (0.12, 0.13, 0.16), KEYS[q.pi], 0.09)
for q in FA:
    p = PN[q.pi]
    if getattr(q, "vol", False):
        continue
    if (
        p.s != "huis"
        or q.pitch < (14 if id(q) in ZON else 24)
        or q.pitch > 62
        or q.a < (7 if id(q) in ZON else 18)
        or not hasattr(q, "e1")
        or len(q.h)
        and id(q) not in ZON
    ):
        continue
    c = q.o - q.m
    x = c @ q.e1
    y = c @ q.e2
    W_ = x.max() - x.min()
    H_ = y.max() - y.min()
    r = p.st.r
    ok = lambda cx, cy, w, h, rand=0.35: q.poly.buffer(0.02 - rand).contains(
        Polygon(
            [
                (q.m + q.e1 * (cx + a * w / 2) + q.e2 * (cy + b * h / 2))[:2]
                for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))
            ]
        )
    )
    v = r.random()
    n_ = sum(ok(*c, *m, -0.1) for c, m in ZON.get(id(q), ()))
    if n_:
        for c, m in ZON[id(q)]:
            if ok(*c, *m, -0.1):
                opdak(q, *c, *m, "dak", (0.12, 0.13, 0.16), KEYS[p.i], 0.09)
        nz += 1
    elif len(q.h):
        pass
    elif (getattr(p, "o", None) or {}).get("dr"):
        if q.n[:2] @ p.front > 0.3 and q.a == max(FA[i].a for i in p.fi if FA[i].n[:2] @ p.front > 0.3):
            s_ = 1 if q.e1[:2] @ np.array([-p.front[1], p.front[0]]) > 0 else -1
            for f, g_ in p.o["dr"]:
                cx = (x.min() + x.max()) / 2 + s_ * (f - 0.5) * W_
                opdak(q, cx, y.min() + g_ * H_, 0.78, 1.0, "dak", (0.3, 0.3, 0.32), KEYS[p.i])
                nv += 1
    elif v > 0.74 and p.st.pan != "riet":
        for cx in ([0] if W_ < 6 else [-W_ * 0.22, W_ * 0.22] if r.random() < 0.5 else [W_ * 0.2]):
            if ok(cx, H_ * 0.05, 0.78, 1.18):
                opdak(q, cx, H_ * 0.05, 0.78, 1.18, "dak", (0.3, 0.3, 0.32), KEYS[p.i])
                nv += 1
riet.maak(KAPPEN, BK, LI, KEYS)
platdak.maak(BK, LI, PN, FA, RAAM, DAKEN)
for p in PN:
    gevelvul(p)
afwerking.maak(PN, KEYS)
print(
    "schoorstenen",
    ns,
    "zonnepanelen",
    nz,
    "dakramen",
    nv,
    "voordeuren",
    sum(p.deur is not None for p in PN if p.s == "huis"),
    "/",
    sum(p.s == "huis" for p in PN),
)
if __name__ == "__main__":
    os.makedirs(B + "dorp", exist_ok=True)
    BK.schrijf(B + "dorp")
import d1 as DEEL1

DEEL1.huizen(globals())

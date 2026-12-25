"""Leien voor het dak van de Dorpskerk, met een formule gemaakt en niet uit Blender.

python bouw/leien.py            maakt public/data/lagen_x.webp en drukt de gemiddelde kleur af voor bronnen/lagen.json

De grote stapel materialen (lagen_k, _h en _n) blijft zo ongemoeid. Het plaatje bestaat uit vier vakken van 512 punten: kleur,
holte, en de richting naar rechts en omhoog. motor.js legt het op plek 30 van de stapel.
"""

import cv2
import numpy as np
from paden import *

N = 512
MAAT = 2.0  # meter per tegel
RIJEN = 12  # rijen leien per tegel
PER = 8  # leien naast elkaar
STIJG = 3  # zoveel rijen klimt een rij over de breedte van de tegel: leien liggen niet waterpas
SPRING = 1 / 3  # elke rij verspringt een derde lei. STIJG en RIJEN zijn deelbaar door 3, dan sluit de tegel rondom aan
S = 4  # fijner rekenen, daarna verkleinen


def hak(p):
    """onderrand van een lei: rond aan de hiel links, daarna recht. p loopt van 0 tot 1 over de breedte, uitkomst in rijhoogtes"""
    x = np.clip(1 - p / 0.42, 0, 1)
    return 0.80 * (1 - np.sqrt(np.clip(1 - x**2.4, 0, 1)))


def ruis(n, stap, zaad):
    """naadloze zachte ruis, gemiddeld 0"""
    r = np.random.default_rng(zaad).standard_normal((n, n))
    f = np.fft.fft2(r)
    k = np.fft.fftfreq(n) * n
    q = np.hypot(*np.meshgrid(k, k, indexing="ij"))
    z = np.fft.ifft2(f * np.exp(-((q * stap / n) ** 2) * 8)).real
    return z / z.std()


def maak():
    n = N * S
    yy, xx = np.mgrid[0:n, 0:n]
    x = (xx + 0.5) / n  # 0..1 over de tegel, naar rechts
    y = 1 - (yy + 0.5) / n  # 0..1 omhoog
    b = y * RIJEN - x * STIJG  # rijnummer, langs een rij blijft dat gelijk
    rij = np.floor(b)
    q = b - rij  # hoe ver boven de onderrand, in rijhoogtes
    a = x * PER + rij * SPRING
    k = np.floor(a)
    p = a - k
    onder = q < hak(p)  # naast de hiel zie je de lei ernaast
    k = np.where(onder, k - 1, k)
    # vast nummer per lei, ook als hij over de rand van de tegel loopt: uit de plek van zijn hiel
    hx = (k - rij * SPRING) / PER
    hy = (rij + hx * STIJG) / RIJEN
    i = np.mod(np.round(hx * PER * 3).astype(int), PER * 3)
    j = np.mod(np.round(hy * RIJEN * PER).astype(int), RIJEN * PER)
    A, B_, C, D = (v[i, j] for v in np.random.default_rng(5).random((4, PER * 3, RIJEN * PER)))
    rh = MAAT / RIJEN  # rijhoogte in meters
    # een lei ligt op de rij eronder en wipt daar aan de onderkant iets op; elke lei ligt net anders
    h = np.where(onder, 0.0010, 0.0060 * (1 - 0.75 * q))
    h = h + (A - 0.5) * 0.0024 + (np.where(onder, 1.0, p) - 0.5) * (B_ - 0.5) * 0.0030 + ruis(n, 26, 1) * 0.00012
    # schaduwnaad: onder de rand van de rij erboven, en naast de hiel van de lei ernaast
    p2 = np.mod(x * PER + (rij + 1) * SPRING, 1.0)
    boven = (1 - q + hak(p2)) * rh
    naad = np.exp(-np.clip(boven, 0, 1) / 0.009)
    naad = np.maximum(naad, np.where(onder, np.exp(-(hak(p) - q) * rh / 0.010), 0))
    v = 0.84 + 0.34 * A + 0.05 * ruis(n, 60, 2) + 0.035 * ruis(n, 7, 3)
    # blauwgrijs, met hier en daar een groenige of bruinige lei en wat aanslag
    kl = np.stack([0.113 + 0.007 * (B_ - 0.5), 0.118 + 0.005 * (C - 0.5), 0.126 + 0.012 * (D - 0.5)], -1)
    bruin = np.clip((C - 0.86) / 0.14, 0, 1)[..., None]
    kl = kl * (1 - bruin * 0.4) + np.array([0.126, 0.113, 0.098]) * bruin * 0.4
    mos = np.clip(ruis(n, 90, 4) * 0.5 - 0.35, 0, 1)[..., None]
    kl = kl * (1 - mos * 0.3) + np.array([0.132, 0.135, 0.095]) * mos * 0.3
    kl = kl * v[..., None] * (1 - 0.82 * naad[..., None])
    hol = 1 - 0.66 * naad
    # richting uit de hoogte
    sch = n / MAAT
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * sch
    dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * 0.5 * sch  # omhoog is een kleiner rijnummer
    klein = lambda a: cv2.resize(a.astype(np.float32), (N, N), interpolation=cv2.INTER_AREA)
    dx, dy = klein(np.clip(dx, -1.2, 1.2)), klein(np.clip(dy, -1.2, 1.2))
    l = np.sqrt(1 + dx**2 + dy**2)
    return klein(kl), klein(hol), -dx / l, -dy / l


srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055)
if __name__ == "__main__":
    k, h, nx, ny = maak()
    b = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    u = np.zeros((2 * N, 2 * N, 3), np.uint8)
    u[:N, :N] = b(srgb(k))[..., ::-1]
    u[:N, N:] = b(h)[..., None]
    u[N:, :N] = b(nx * 0.5 + 0.5)[..., None]
    u[N:, N:] = b(ny * 0.5 + 0.5)[..., None]
    cv2.imwrite(SITE + "/lagen_x.webp", u, [cv2.IMWRITE_WEBP_QUALITY, 86])
    print(
        "leien",
        os.path.getsize(SITE + "/lagen_x.webp") // 1000,
        "kB, gemiddeld",
        [round(float(c), 4) for c in k.mean((0, 1))],
    )
    cv2.imwrite(WERK + "/leien.png", np.hstack([np.tile(u[:N, :N], (2, 2, 1)), np.tile(u[N:, N:], (2, 1, 1))]))

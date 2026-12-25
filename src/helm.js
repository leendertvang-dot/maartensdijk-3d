// Wat de vlieger van de F-35 in het vizier van zijn helm ziet: groene meters over het hele beeld.
import * as T from 'three';
import { t, huidig, getal } from './taal.js';

const GROEN = '#8dffa6',
  ROOD = '#ff5a46',
  graad = Math.PI / 180,
  klem = (v, a, b) => Math.max(a, Math.min(b, v)),
  // van het noorden af met de klok mee
  WIND = { nl: ['N', 'NO', 'O', 'ZO', 'Z', 'ZW', 'W', 'NW'], en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] };

export class Helm {
  constructor(doek, M) {
    this.doek = doek;
    this.x = doek.getContext('2d');
    this.M = M;
    this.a = new T.Vector3();
  }
  /** punt op het scherm van een richting in de wereld, of niets als die achter je ligt */
  punt(kijk, hoogte) {
    const { cam } = this.M,
      c = Math.cos(hoogte);
    this.a.set(-Math.sin(kijk) * c, Math.sin(hoogte), -Math.cos(kijk) * c).multiplyScalar(900);
    this.a.add(cam.position).applyMatrix4(cam.matrixWorldInverse);
    if (this.a.z > -1) return null;
    this.a.applyMatrix4(cam.projectionMatrix);
    return [((this.a.x + 1) / 2) * this.b, ((1 - this.a.y) / 2) * this.h];
  }
  lijn(...p) {
    const { x } = this;
    x.beginPath();
    p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    // eerst donker eronder, dan blijft het ook tegen een lichte lucht leesbaar
    const kleur = x.strokeStyle,
      dik = x.lineWidth;
    x.strokeStyle = '#00180a80';
    x.lineWidth = dik + 2.4;
    x.stroke();
    x.strokeStyle = kleur;
    x.lineWidth = dik;
    x.stroke();
  }
  tekst(s, a, b, maat, uit = 'center') {
    const { x } = this;
    x.font = `650 ${maat * this.u}px Overpass, sans-serif`;
    x.textAlign = uit;
    x.lineWidth = 3.4;
    const kleur = x.strokeStyle;
    x.strokeStyle = '#00180a90';
    x.strokeText(s, a, b);
    x.strokeStyle = kleur;
    x.fillText(s, a, b);
    x.lineWidth = 1.8;
  }
  /** lopende meetband met de waarde in een kader; kant -1 = links */
  band(mx, my, w, stap, kant, eenheid) {
    const { x, u } = this,
      half = 96 * u,
      schaal = (30 * u) / stap;
    x.save();
    x.beginPath();
    x.rect(mx - 90 * u, my - half, 180 * u, half * 2);
    x.clip();
    this.lijn([mx, my - half], [mx, my + half]);
    for (let q = Math.ceil((w - half / schaal) / stap) * stap; q <= w + half / schaal; q += stap) {
      const y = my + (w - q) * schaal;
      if (q < 0 || Math.abs(y - my) < 24 * u) continue;
      this.lijn([mx, y], [mx + kant * 9 * u, y]);
      this.tekst(String(q), mx + kant * 14 * u, y, 14, kant < 0 ? 'right' : 'left');
    }
    x.restore();
    const b = 70 * u,
      x0 = kant < 0 ? mx - b : mx;
    x.fillStyle = '#03140ab0';
    x.fillRect(x0, my - 16 * u, b, 32 * u);
    x.fillStyle = GROEN;
    x.strokeRect(x0, my - 16 * u, b, 32 * u);
    this.tekst(String(Math.round(w)), x0 + b / 2, my + 1, 23);
    this.tekst(eenheid, x0 + b / 2, my - half - 12 * u, 13);
  }
  /** v = de F-35; binnen = vanuit de cockpit of de neus: dan ook horizon en vliegrichting; doel = plek om heen te vliegen */
  teken(v, binnen, doel) {
    const { doek, x } = this,
      r = Math.min(2, devicePixelRatio || 1),
      b = (this.b = innerWidth),
      h = (this.h = innerHeight);
    if (doek.width !== Math.round(b * r) || doek.height !== Math.round(h * r)) {
      doek.width = Math.round(b * r);
      doek.height = Math.round(h * r);
    }
    x.setTransform(r, 0, 0, r, 0, 0);
    x.clearRect(0, 0, b, h);
    const u = (this.u = klem(Math.min(b / 760, h / 620), 0.68, 1.2)),
      mx = b / 2,
      my = h * (b < h ? 0.47 : 0.5),
      opzij = Math.min(b / 2 - 78 * u, 285 * u),
      kmh = v.snelheid * 3.6;
    x.lineWidth = 1.8;
    x.lineJoin = 'round';
    x.textBaseline = 'middle';
    x.strokeStyle = x.fillStyle = GROEN;
    this.band(mx - opzij, my, kmh, 50, -1, 'km/h');
    this.band(mx + opzij, my, v.pos.y, 20, 1, t('m hoog'));
    // onder de snelheid: Mach, g en motor
    const onder = my + 96 * u,
      links = mx - opzij,
      rechts = mx + opzij;
    this.tekst(`M ${(v.snelheid / 340).toFixed(2)}`, links, onder + 14 * u, 17, 'right');
    this.tekst(`G ${v.g_.toFixed(1)}`, links, onder + 35 * u, 17, 'right');
    // hoogte boven wat er recht onder je is, zoals de radar die meet
    const laag = v.boven < 30 && !v.staat;
    x.fillStyle = laag ? '#ffe14d' : GROEN;
    this.tekst(
      `R ${v.boven < 9.95 ? Math.max(0, v.boven).toFixed(1) : Math.round(v.boven)} m`,
      rechts,
      onder + 14 * u,
      17,
      'left',
    );
    x.fillStyle = GROEN;
    this.tekst(
      `${v.v.y < -0.5 ? '▼' : v.v.y > 0.5 ? '▲' : '='} ${Math.abs(Math.round(v.v.y))} m/s`,
      rechts,
      onder + 35 * u,
      15,
      'left',
    );
    // koers bovenaan
    const koers = (((-v.kijk / graad) % 360) + 360) % 360,
      ky = my - 142 * u,
      kb = Math.min(150 * u, opzij - 30 * u);
    x.save();
    x.beginPath();
    x.rect(mx - kb, ky - 26 * u, kb * 2, 50 * u);
    x.clip();
    for (let q = Math.ceil((koers - 40) / 5) * 5; q <= koers + 40; q += 5) {
      const a = mx + (q - koers) * 4.6 * u,
        g = (q + 360) % 360;
      this.lijn([a, ky + 2 * u], [a, ky + (q % 15 ? 7 : 12) * u]);
      if (g % 45 === 0) this.tekst(WIND[huidig()][g / 45], a, ky - 10 * u, 17);
      else if (g % 15 === 0) this.tekst(String(g).padStart(3, '0'), a, ky - 10 * u, 13);
    }
    x.restore();
    this.lijn([mx - 6 * u, ky + 24 * u], [mx, ky + 15 * u], [mx + 6 * u, ky + 24 * u]);
    // midden: motor, laagvliegen en flares
    const o = my + (binnen ? 100 : -80) * u,
      na = v.naduw > 0.3,
      kracht = Math.round(100 * v.toeren * (0.25 + 0.75 * v.duw)),
      mb = 60 * u;
    // met een doel voor je neus blijft het midden vrij
    if (!doel) {
      x.fillStyle = '#03140a80';
      x.fillRect(mx - mb, o, mb * 2, 7 * u);
      x.fillStyle = na ? '#ffb13d' : GROEN;
      x.fillRect(mx - mb, o, (mb * 2 * kracht) / 100, 7 * u);
      this.tekst(na ? t('NAVERBRANDER') : `${t('MOTOR')} ${kracht}%`, mx, o + 20 * u, 14);
      x.fillStyle = v.aantalFlares ? GROEN : ROOD;
      this.tekst(`FLARES ${v.aantalFlares}`, mx, o + 38 * u, 14);
    }
    x.fillStyle = GROEN;
    if (v.laag) {
      this.tekst(t('LAAG'), mx, o - 14 * u, 16);
      x.strokeRect(mx - 32 * u, o - 25 * u, 64 * u, 21 * u);
    }
    if (binnen) this.horizon(v, u);
    if (doel) this.wijs(v, doel, u);
    if (v.gevaar && v.tijd % 0.3 < 0.2) {
      x.fillStyle = x.strokeStyle = ROOD;
      this.tekst(t('OPTREKKEN'), mx, my + (binnen ? -52 : 0) * u, 34);
    }
  }
  /** hoeken om het doel, of een pijl langs de rand als het buiten beeld ligt */
  wijs(v, doel, u) {
    const { x, a, b, h } = this,
      { cam } = this.M,
      mx = b / 2,
      my = h / 2;
    a.set(doel.x, doel.y, doel.z);
    const ver = a.distanceTo(v.midden),
      afstand = ver < 995 ? `${Math.round(ver / 10) * 10} m` : `${getal(ver / 1000, 1)} km`;
    a.applyMatrix4(cam.matrixWorldInverse);
    const achter = a.z > -1,
      [rx, ry, diep] = [a.x, a.y, Math.max(1, -a.z)];
    a.applyMatrix4(cam.projectionMatrix);
    const px = ((a.x + 1) / 2) * b,
      py = ((1 - a.y) / 2) * h;
    x.save();
    x.fillStyle = x.strokeStyle = '#ffb13d';
    if (!achter && px > 30 && px < b - 30 && py > 30 && py < h - 30) {
      const r = Math.max(15 * u, ((doel.r * cam.projectionMatrix.elements[5]) / diep) * my + 8 * u),
        l = Math.min(12 * u, r * 0.5);
      // dichtbij zie je de ring zelf wel
      if (r < h * 0.3) {
        for (const i of [-1, 1])
          for (const j of [-1, 1])
            this.lijn([px + i * r, py + j * (r - l)], [px + i * r, py + j * r], [px + i * (r - l), py + j * r]);
        this.tekst(afstand, px, py + r + 13 * u, 14);
      }
    } else {
      const l = Math.hypot(rx, ry) || 1,
        ex = rx / l,
        ey = -ry / l,
        R = Math.min(b, h) * 0.24,
        [qx, qy] = [mx + ex * R, my + ey * R],
        punt = (n, z) => [qx + (ex * n - ey * z) * u, qy + (ey * n + ex * z) * u];
      x.lineWidth = 3;
      this.lijn(punt(-6, -15), punt(10, 0), punt(-6, 15));
      this.tekst(afstand, ...punt(-26, 0), 14);
    }
    x.restore();
  }
  /** lijnen die vastzitten aan de echte horizon, en een vogeltje waar je werkelijk heen vliegt */
  horizon(v, u) {
    const { x } = this;
    for (const g of [-30, -20, -10, 0, 10, 20, 30]) {
      const breed = g ? 0.07 : 0.2,
        gat = 0.045,
        p = [-breed, -gat, gat, breed].map((d) => this.punt(v.kijk - d, g * graad));
      // niet door de knoppen bovenaan of de motormeter heen
      if (p.some((q) => !q || q[1] < this.h * 0.14 || q[1] > this.h * 0.5 + 74 * u)) continue;
      x.setLineDash(g < 0 ? [7 * u, 5 * u] : []);
      this.lijn(p[0], p[1]);
      this.lijn(p[2], p[3]);
      x.setLineDash([]);
      if (g) this.tekst(String(Math.abs(g)), p[3][0] + 14 * u, p[3][1], 13);
    }
    if (v.snelheid < 15) return;
    const q = this.punt(Math.atan2(-v.v.x, -v.v.z), Math.atan2(v.v.y, v.snelheid));
    if (!q) return;
    const [a, b] = q,
      r = 7 * u;
    x.beginPath();
    x.arc(a, b, r, 0, 7);
    x.stroke();
    this.lijn([a - r * 2.6, b], [a - r, b]);
    this.lijn([a + r, b], [a + r * 2.6, b]);
    this.lijn([a, b - r], [a, b - r * 1.9]);
  }
}

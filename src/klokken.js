// De schermen in de cockpit en op het dashboard: een klein doek dat tien keer per seconde wordt bijgewerkt.
import * as T from 'three';

const LETTER = (n, d = 700) => `${d} ${n}px Overpass, sans-serif`;
export class Klokken {
  constructor(b, h, kaart, rand) {
    this.c = Object.assign(document.createElement('canvas'), { width: b, height: h });
    this.x = this.c.getContext('2d');
    this.kaart = kaart;
    this.rand = rand;
    const t = (this.t = new T.CanvasTexture(this.c));
    t.flipY = false;
    t.colorSpace = T.NoColorSpace;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    this.nu = 0;
  }
  tik(tijd, teken) {
    if (tijd < this.nu) return;
    this.nu = tijd + 0.1;
    teken(this.x);
    this.t.needsUpdate = true;
  }
  /** bewegende kaart, jij in het midden, neus omhoog */
  plattegrond(x, y, b, h, px, pz, kijk, schaal) {
    const c = this.x;
    c.save();
    c.beginPath();
    c.rect(x, y, b, h);
    c.clip();
    c.fillStyle = '#5b7040';
    c.fillRect(x, y, b, h);
    c.translate(x + b / 2, y + h * 0.62);
    c.rotate(kijk);
    c.scale(schaal, schaal);
    if (this.kaart.complete && this.kaart.naturalWidth) {
      c.globalAlpha = 0.92;
      const [west, zuid, oost, noord] = this.rand;
      c.drawImage(this.kaart, west - px, -(noord + pz), oost - west, noord - zuid);
      c.globalAlpha = 1;
    }
    c.restore();
    c.save();
    c.translate(x + b / 2, y + h * 0.62);
    c.beginPath();
    c.moveTo(0, -13);
    c.lineTo(9, 10);
    c.lineTo(0, 5);
    c.lineTo(-9, 10);
    c.closePath();
    c.fillStyle = '#00518f';
    c.strokeStyle = '#fff';
    c.lineWidth = 4;
    c.stroke();
    c.fill();
    c.restore();
  }
  heli(h, tekst) {
    this.tik(h.tijd, (c) => {
      const B = this.c.width / 2,
        H = this.c.height,
        kmh = h.snelheid * 3.6;
      c.fillStyle = '#05080b';
      c.fillRect(0, 0, B * 2, H);
      // links: kunstmatige horizon met snelheid en hoogte
      c.save();
      c.beginPath();
      c.rect(92, 10, B - 184, H - 20);
      c.clip();
      c.translate(B / 2, H / 2);
      c.rotate(h.rol);
      const p = (h.neig / Math.PI) * 180 * 5;
      c.fillStyle = '#2b7fc4';
      c.fillRect(-B, -H * 2 + p, B * 2, H * 2);
      c.fillStyle = '#7a5230';
      c.fillRect(-B, p, B * 2, H * 2);
      c.strokeStyle = c.fillStyle = '#fff';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-B, p);
      c.lineTo(B, p);
      c.stroke();
      c.font = LETTER(17);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.lineWidth = 2;
      for (const g of [-20, -10, 10, 20]) {
        const y = p - g * 5;
        c.beginPath();
        c.moveTo(-34, y);
        c.lineTo(34, y);
        c.stroke();
        c.fillText(Math.abs(g), 42, y + 1);
      }
      c.restore();
      c.strokeStyle = '#ffd21f';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(B / 2 - 74, H / 2);
      c.lineTo(B / 2 - 26, H / 2);
      c.lineTo(B / 2 - 14, H / 2 + 13);
      c.moveTo(B / 2 + 74, H / 2);
      c.lineTo(B / 2 + 26, H / 2);
      c.lineTo(B / 2 + 14, H / 2 + 13);
      c.stroke();
      this.band(8, kmh, 10, 'km/h', false);
      this.band(B - 88, h.pos.y, 10, 'm', true);
      // rechts: kaart, koers en toeren
      this.plattegrond(B + 10, 10, B - 20, H - 20, h.x, h.z, h.kijk, 0.62);
      c.fillStyle = '#05080bd0';
      c.fillRect(B + 10, 10, B - 20, 36);
      c.fillRect(B + 10, H - 46, B - 20, 36);
      c.font = LETTER(22);
      c.fillStyle = '#fff';
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      const koers = ((((-h.kijk * 180) / Math.PI) % 360) + 360) % 360;
      c.fillText(String(Math.round(koers) % 360).padStart(3, '0') + '°', B + 22, 30);
      c.textAlign = 'right';
      c.fillText(tekst || '', B * 2 - 22, 30);
      c.textAlign = 'left';
      c.fillText(h.soort === 'heli' ? 'ROTOR' : 'MOTOR', B + 22, H - 26);
      c.fillStyle = '#2d3a44';
      c.fillRect(B + 112, H - 35, B - 144, 16);
      c.fillStyle = h.toeren > 0.94 ? '#39b54a' : '#ffb400';
      c.fillRect(B + 112, H - 35, (B - 144) * h.toeren, 16);
    });
  }
  /** meetband met een venster in het midden */
  band(x, w, stap, eenheid, rechts) {
    const c = this.x,
      H = this.c.height;
    c.save();
    c.beginPath();
    c.rect(x, 10, 80, H - 20);
    c.clip();
    c.fillStyle = '#10181f';
    c.fillRect(x, 10, 80, H - 20);
    c.fillStyle = c.strokeStyle = '#b9c6cf';
    c.lineWidth = 2;
    c.font = LETTER(18, 600);
    c.textBaseline = 'middle';
    c.textAlign = rechts ? 'left' : 'right';
    for (let v = Math.ceil((w - 60) / stap) * stap; v < w + 60; v += stap) {
      if (v < 0) continue;
      const y = H / 2 - (v - w) * 2.6;
      c.beginPath();
      c.moveTo(rechts ? x : x + 80, y);
      c.lineTo(rechts ? x + 12 : x + 68, y);
      c.stroke();
      if (v % (stap * 2) === 0) c.fillText(v, rechts ? x + 18 : x + 62, y + 1);
    }
    c.fillStyle = '#000';
    c.fillRect(x, H / 2 - 21, 80, 42);
    c.strokeStyle = '#fff';
    c.strokeRect(x + 1, H / 2 - 20, 78, 40);
    c.fillStyle = '#fff';
    c.font = LETTER(28);
    c.textAlign = 'center';
    c.fillText(Math.round(w), x + 40, H / 2 + 2);
    c.fillStyle = '#b9c6cf';
    c.font = LETTER(14, 600);
    c.fillText(eenheid, x + 40, H - 22);
    c.restore();
  }
  /** a.wat.klok = { kmu, toeren }: hoe ver de wijzers gaan, de stap ertussen en waar het rood begint */
  auto(a, tekst) {
    const { kmu = [240, 40, 200], toeren = [8, 1, 7] } = a.wat.klok || {};
    this.tik(a.tijd, (c) => {
      const B = this.c.width,
        H = this.c.height / 2,
        kmh = Math.abs(a.v) * 3.6;
      c.fillStyle = '#040506';
      c.fillRect(0, 0, B, H * 2);
      // midden op het dashboard: de kaart (bovenste helft van het doek)
      this.plattegrond(6, 6, B - 12, H - 12, a.x, a.z, a.kijk, 1.05);
      if (tekst) {
        c.fillStyle = '#00518f';
        c.fillRect(6, H - 38, B - 12, 32);
        c.fillStyle = '#fff';
        c.font = LETTER(22);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(tekst, B / 2, H - 21);
      }
      // achter het stuur: snelheid links, toeren rechts
      const klok = (x, w, max, stap, rood, naam) => {
        const y = H + H * 0.6,
          R = H * 0.54,
          van = Math.PI * 0.86,
          tot = Math.PI * 2.14,
          h = (v) => van + (tot - van) * Math.min(1, v / max);
        c.lineWidth = 3;
        c.strokeStyle = '#44525c';
        c.beginPath();
        c.arc(x, y, R, van, tot);
        c.stroke();
        c.strokeStyle = '#d3222d';
        c.lineWidth = 6;
        c.beginPath();
        c.arc(x, y, R - 2, h(rood), tot);
        c.stroke();
        c.fillStyle = c.strokeStyle = '#fff';
        c.font = LETTER(15, 600);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        for (let v = 0; v <= max; v += stap) {
          const q = h(v),
            s = Math.sin(q),
            k = Math.cos(q);
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(x + k * R, y + s * R);
          c.lineTo(x + k * (R - 9), y + s * (R - 9));
          c.stroke();
          c.fillText(v, x + k * (R - 22), y + s * (R - 22));
        }
        const q = h(w);
        c.strokeStyle = '#ff4b3a';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(q) * (R - 12), y + Math.sin(q) * (R - 12));
        c.stroke();
        c.fillStyle = '#9fb0bb';
        c.font = LETTER(12, 600);
        c.fillText(naam, x, y + 24);
      };
      klok(B * 0.2, kmh, ...kmu, 'km/h');
      klok(B * 0.8, a.toeren / 1000, ...toeren, 'x 1000');
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.font = LETTER(56, 800);
      c.fillText(Math.round(kmh), B / 2, H * 1.42);
      c.font = LETTER(24);
      c.fillStyle = '#9fd0ff';
      c.fillText(a.v < -0.3 ? 'R' : a.versnelling, B / 2, H * 1.8);
    });
  }
}

// Rekenhulp voor vorm.py: afstand tot een veelhoek per plak, en hoeveel hemel een punt ziet (contactschaduw).
#include <math.h>
#include <stdlib.h>

// uit[x][y][z]: afstand (min = binnen) tot de gesloten veelhoek van die plak. poly: nx * np * (y, z)
void plakken(float *uit, int nx, int ny, int nz, float y0, float z0, float h, const float *poly, int np) {
#pragma omp parallel for schedule(dynamic, 4)
  for (int i = 0; i < nx; i++) {
    const float *P = poly + (size_t)i * np * 2;
    for (int j = 0; j < ny; j++)
      for (int k = 0; k < nz; k++) {
        float y = y0 + j * h, z = z0 + k * h, d = 1e9f;
        int in = 0;
        for (int a = 0, b = np - 1; a < np; b = a++) {
          float ay = P[a * 2], az = P[a * 2 + 1], by = P[b * 2], bz = P[b * 2 + 1];
          float ey = by - ay, ez = bz - az, wy = y - ay, wz = z - az, l = ey * ey + ez * ez;
          float t = l > 0 ? (wy * ey + wz * ez) / l : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          float qy = wy - ey * t, qz = wz - ez * t, q = qy * qy + qz * qz;
          if (q < d) d = q;
          if ((az > z) != (bz > z) && y < (by - ay) * (z - az) / (bz - az) + ay) in = !in;
        }
        d = sqrtf(d);
        uit[((size_t)i * ny + j) * nz + k] = in ? -d : d;
      }
  }
}

static inline float lees(const float *G, int nx, int ny, int nz, float x, float y, float z) {
  if (y < 0) y = -y; // links en rechts gelijk
  if (x < 0 || z < 0 || x >= nx - 1.001f || y >= ny - 1.001f || z >= nz - 1.001f) return 1e3f;
  int i = (int)x, j = (int)y, k = (int)z;
  float a = x - i, b = y - j, c = z - k;
  const float *g = G + ((size_t)i * ny + j) * nz + k;
  const size_t dy = nz, dx = (size_t)ny * nz;
  float p = (g[0] * (1 - c) + g[1] * c) * (1 - b) + (g[dy] * (1 - c) + g[dy + 1] * c) * b;
  float q = (g[dx] * (1 - c) + g[dx + 1] * c) * (1 - b) + (g[dx + dy] * (1 - c) + g[dx + dy + 1] * c) * b;
  return p * (1 - a) + q * a;
}

// zicht per punt: stralen door het afstandsveld volgen. grond: hoogte van de vloer (of -1e9), bereik in meters
void zicht(float *uit, const float *G, int nx, int ny, int nz, float ox, float oy, float oz, float h, const float *P,
           const float *N, int n, int stralen, float bereik, float grond) {
#pragma omp parallel for schedule(dynamic, 256)
  for (int q = 0; q < n; q++) {
    const float *p = P + q * 3, *m = N + q * 3;
    float tx = fabsf(m[0]) < .9f ? 1 : 0, ty = 1 - tx, ux = ty * m[2], uy = -tx * m[2], uz = tx * m[1] - ty * m[0];
    float l = sqrtf(ux * ux + uy * uy + uz * uz) + 1e-9f;
    ux /= l, uy /= l, uz /= l;
    float vx = m[1] * uz - m[2] * uy, vy = m[2] * ux - m[0] * uz, vz = m[0] * uy - m[1] * ux, som = 0;
    for (int s = 0; s < stralen; s++) {
      float r1 = (s + .5f) / stralen, a = s * 2.399963f, r = sqrtf(r1), c = sqrtf(1 - r1);
      float dx = ux * r * cosf(a) + vx * r * sinf(a) + m[0] * c, dy = uy * r * cosf(a) + vy * r * sinf(a) + m[1] * c,
            dz = uz * r * cosf(a) + vz * r * sinf(a) + m[2] * c;
      float t = h * 2.2f, open = 1;
      for (int i = 0; i < 48 && t < bereik; i++) {
        float x = p[0] + dx * t, y = p[1] + dy * t, z = p[2] + dz * t;
        float d = lees(G, nx, ny, nz, (x - ox) / h, (y < 0 ? -y : y) / h - oy / h, (z - oz) / h);
        if (z < grond) {
          open = .25f; // de straat kaatst wat licht terug
          break;
        }
        if (d < h * .35f) {
          open = 0;
          break;
        }
        t += d > 100 ? .12f : d < h ? h : d;
      }
      som += open;
    }
    uit[q] = som / stralen;
  }
}

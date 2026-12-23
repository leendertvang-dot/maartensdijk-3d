from paden import *
import gzip, json, numpy as np, math, sys
from shapely.geometry import LineString
from shapely.ops import linemerge, unary_union

D = json.load(gzip.open(BRON + "/open_data.json.gz", "rt"))
S = {}
for (n, *_), t, c in D["nwb"]:
    if n:
        S.setdefault(n, []).extend(
            LineString(np.array(q, float).reshape(-1, 2) / 100) for q in ([c] if t == "LineString" else c)
        )


def punt(n, f=0.5, om=0, zij=0.0):
    l = linemerge(S[n]) if len(S[n]) > 1 else S[n][0]
    l = max(l.geoms, key=lambda q: q.length) if l.geom_type != "LineString" else l
    s = l.length * f
    a = np.array(l.interpolate(s).coords[0])
    b = (
        np.array(l.interpolate(min(s + 4, l.length)).coords[0])
        if s + 4 < l.length
        else a + (a - np.array(l.interpolate(s - 4).coords[0]))
    )
    d = b - a
    if om:
        d = -d
    d /= np.hypot(*d)
    a = a + np.array([d[1], -d[0]]) * zij
    return [round(float(a[0]), 1), round(float(a[1]), 1), round(math.degrees(math.atan2(d[0], d[1])), 1)]


if __name__ == "__main__":
    for a in sys.argv[1:]:
        q = a.split(":")
        p = punt(
            q[0], float(q[1]) if len(q) > 1 else 0.5, int(q[2]) if len(q) > 2 else 0, float(q[3]) if len(q) > 3 else 0.0
        )
        print("%s,%s,%s,%s" % (*p, q[4] if len(q) > 4 else 1), end=" ")

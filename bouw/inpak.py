"""Het gebouwde dorp klaarzetten voor de site: blokken samenvoegen tot delen, kaarten en modellen kopieren."""

from paden import *
import cv2, json, os, shutil

B = WERK + "/"
P = SITE + "/"
os.makedirs(P, exist_ok=True)
cv2.imwrite(
    P + "bord.webp",
    cv2.resize(cv2.imread(B + "bord.png", -1), (512, 512), interpolation=cv2.INTER_AREA),
    [cv2.IMWRITE_WEBP_QUALITY, 88],
)
cv2.imwrite(
    P + "namen.webp",
    cv2.resize(cv2.imread(B + "namen.png"), None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA),
    [cv2.IMWRITE_WEBP_QUALITY, 88],
)
J = json.load(open(B + "dorp/dorp.json"))
for f in os.listdir(P):
    if f[0] in "bd" and f[1:3].isdigit() and f.endswith(".bin"):
        os.remove(P + f)
for f in os.listdir(B + "dorp"):
    if not (f[0] == "b" and f[1:5].isdigit()) and f != "dorp.json":
        shutil.copy(B + "dorp/" + f, P + f)
PK = {}
for q in J["blokken"]:
    PK.setdefault("d%d_%d" % (int(q[0][1:3]) // 6, int(q[0][3:5]) // 6), []).append(q)
J["delen"] = {}
for n, l in sorted(PK.items()):
    buf = b""
    u = []
    for q in l:
        d = open(B + "dorp/" + q[0], "rb").read()
        u.append([len(buf), len(d), q[7], round(q[1]), round(q[2])])
        buf += d
    open(P + n + ".bin", "wb").write(buf)
    J["delen"][n] = u
del J["blokken"]
json.dump(J, open(P + "dorp.json", "w"), separators=(",", ":"))
print("delen", len(PK), "grootste", max(os.path.getsize(P + n + ".bin") for n in PK) // 1000, "kB")
t = 0
for f in sorted(os.listdir(P)):
    z = os.path.getsize(P + f)
    t += z
    if not (f[0] == "d" and f[1:3].isdigit()):
        print(f, z // 1000, end="  ")
print("\ntotaal", round(t / 1e6, 2), "MB")

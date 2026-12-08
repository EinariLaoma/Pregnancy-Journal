"""孕妇睡姿示意图生成器：参数化人体骨架（侧面/俯视剖面），单位 cm。
身体轮廓按真人比例（约 165 cm，孕 20–24 周腹部），卡通脸，睡衣；枕头按真实尺寸。
"""
import math

# ───────── 颜色 ─────────
C = dict(
    line="#5E4A5C", skin="#F5D3BF", skin2="#E9BFA8", top="#E4DAF6", top2="#D3C5EE",
    pants="#CFE3F6", pants2="#B9D3EE", hair="#5A3E36", blush="#F4A3B4",
    pil="#FFFFFF", pil2="#EEF1F7", pilL="#B9C2D3", mint="#D8F2EA", mintL="#7CCBB5",
    butter="#FCEFD4", butterL="#E0B66A", lav="#ECE5FB", lavL="#A897DE", sky="#DDEEFA", skyL="#7DB6E0",
    bed="#F7F3F8", bedL="#E6DCE8",
)


def rot(v, deg):
    a = math.radians(deg)
    return (v[0] * math.cos(a) - v[1] * math.sin(a), v[0] * math.sin(a) + v[1] * math.cos(a))


def dirv(deg):
    a = math.radians(deg)
    return (math.cos(a), math.sin(a))


def add(*vs):
    return (sum(v[0] for v in vs), sum(v[1] for v in vs))


def mul(v, k):
    return (v[0] * k, v[1] * k)


def f2(x):
    s = f"{x:.1f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def cr_path(pts, closed=True, tension=0.5):
    """Catmull-Rom → 三次贝塞尔"""
    n = len(pts)
    if n < 2:
        return ""
    P = pts
    d = f"M{f2(P[0][0])} {f2(P[0][1])}"
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = P[(i - 1) % n] if (closed or i > 0) else P[i]
        p1 = P[i]
        p2 = P[(i + 1) % n]
        p3 = P[(i + 2) % n] if (closed or i + 2 < n) else P[(i + 1) % n]
        k = tension / 3 * 2
        c1 = (p1[0] + (p2[0] - p0[0]) * k / 2, p1[1] + (p2[1] - p0[1]) * k / 2)
        c2 = (p2[0] - (p3[0] - p1[0]) * k / 2, p2[1] - (p3[1] - p1[1]) * k / 2)
        d += f" C{f2(c1[0])} {f2(c1[1])} {f2(c2[0])} {f2(c2[1])} {f2(p2[0])} {f2(p2[1])}"
    if closed:
        d += "Z"
    return d


def seg_outline(P, ang, L, stations, frontsign):
    """沿骨段轴线的前/后轮廓偏移 → 闭合轮廓点"""
    d = dirv(ang)
    n = (-d[1], d[0]) if frontsign > 0 else (d[1], -d[0])
    fr, bk = [], []
    for t, f, b in stations:
        c = add(P, mul(d, t * L))
        fr.append(add(c, mul(n, f)))
        bk.append(add(c, mul(n, -b)))
    return fr + bk[::-1]


# ───────── 人体尺寸（cm） ─────────
TRUNK_L = 50
TRUNK = [  # s, 前, 后
    (-0.16, 4.5, 6.5), (-0.06, 8.0, 11.5), (0.05, 10.0, 12.6), (0.16, 13.2, 11.0),
    (0.27, 16.6, 8.6), (0.37, 17.2, 8.0), (0.47, 14.6, 8.4), (0.555, 12.4, 9.0),
    (0.635, 14.6, 9.6), (0.73, 12.8, 10.0), (0.84, 9.4, 9.6), (0.94, 6.6, 7.2), (1.02, 5.4, 5.6),
]
THIGH_L = 42
THIGH = [(-0.06, 8.6, 9.0), (0.10, 9.0, 8.6), (0.40, 8.0, 7.0), (0.74, 6.5, 5.5), (0.94, 5.4, 4.9), (1.04, 5.0, 4.9)]
SHANK_L = 40
SHANK = [(-0.05, 5.0, 5.0), (0.14, 4.6, 6.4), (0.31, 4.3, 7.0), (0.58, 3.6, 4.7), (0.86, 2.6, 3.0), (1.0, 2.6, 3.1)]
UARM_L = 29
UARM = [(-0.10, 5.0, 5.4), (0.18, 4.6, 4.8), (0.70, 3.8, 4.0), (1.03, 3.4, 3.4)]
FARM_L = 24
FARM = [(-0.03, 3.4, 3.4), (0.25, 3.7, 3.8), (0.75, 2.8, 3.0), (1.02, 2.4, 2.6)]
NECK_L = 9
NECK = [(-0.15, 5.6, 5.4), (0.5, 5.0, 4.9), (1.15, 5.2, 5.2)]
HEAD_R = 11.8


def foot_pts(A, shank_ang, foot_ang):
    """足：原点踝关节，u 指向脚尖，v 指向足底（= 小腿远端方向一侧）"""
    u = dirv(foot_ang)
    vd = dirv(shank_ang)
    # 让 v 指向足底：取与小腿方向同侧的法线
    v = (-u[1], u[0])
    if v[0] * vd[0] + v[1] * vd[1] < 0:
        v = (u[1], -u[0])
    loc = [(-3.6, 1.0), (-4.0, 4.0), (-2.4, 6.0), (4.0, 6.4), (12.5, 6.0), (17.6, 5.2), (19.6, 4.0),
           (18.6, 2.6), (13.0, 1.6), (7.0, 0.2), (2.6, -1.6), (-2.2, -2.2)]
    return [add(A, mul(u, a), mul(v, b)) for a, b in loc]


def hand_pts(W, ang, frontsign, curl=0.0, scale=1.0):
    u = dirv(ang)
    v = (-u[1], u[0]) if frontsign > 0 else (u[1], -u[0])
    loc = [(-0.6, -2.4), (5.5, -3.6), (11.0, -3.2), (15.6, -1.8), (17.2, 0.2), (15.8, 2.2),
           (11.0, 3.4), (7.4, 3.6), (6.0, 5.6), (3.4, 5.4), (1.6, 3.2), (-0.6, 2.6)]
    return [add(W, mul(u, a * scale), mul(v, b)) for a, b in loc]


class Body:
    """姿势参数：trunk 躯干方向角（髋→颈），neck 颈屈，以及左右腿/臂的关节角。"""

    def __init__(self, H, trunk, neck=0, legs=(), arms=(), front=1):
        self.H, self.trunk, self.neck, self.legs, self.arms, self.front = H, trunk, neck, legs, arms, front

    # 屏幕坐标里身体前方：front=+1 时用 (-dy,dx)
    def tn(self, ang):
        d = dirv(ang)
        return (-d[1], d[0]) if self.front > 0 else (d[1], -d[0])

    def trunk_shape(self):
        return seg_outline(self.H, self.trunk, TRUNK_L, TRUNK, self.front)

    def neck_head(self):
        N = add(self.H, mul(dirv(self.trunk), TRUNK_L))
        na = self.trunk + self.neck * self.front
        neck = seg_outline(N, na, NECK_L, NECK, self.front)
        E = add(N, mul(dirv(na), NECK_L))
        hc = add(E, mul(dirv(na), HEAD_R * 0.72), mul(self.tn(na), 2.4))
        return neck, hc, na

    def leg(self, flex, knee, ankle=0):
        # 躯干 → 大腿：伸直时与躯干反向；屈髋向身体前方转
        ta = self.trunk - 180 - flex * self.front
        K = add(self.H, mul(dirv(ta), THIGH_L))
        sa = ta + knee * self.front
        A = add(K, mul(dirv(sa), SHANK_L))
        fa = sa - (90 - ankle) * self.front
        return dict(thigh=seg_outline(self.H, ta, THIGH_L, THIGH, -self.front),
                    shank=seg_outline(K, sa, SHANK_L, SHANK, -self.front),
                    shank_up=seg_outline(K, sa, SHANK_L, [s for s in SHANK if s[0] <= 0.58] + [(0.6, 3.6, 4.7)], -self.front),
                    foot=foot_pts(A, sa, fa), K=K, A=A, ta=ta, sa=sa)

    def arm(self, shflex, elbow, wrist=0):
        S = add(self.H, mul(dirv(self.trunk), TRUNK_L * 0.86), mul(self.tn(self.trunk), -0.8))
        ua = self.trunk - 180 - shflex * self.front
        E = add(S, mul(dirv(ua), UARM_L))
        fa = ua - elbow * self.front
        W = add(E, mul(dirv(fa), FARM_L))
        return dict(uarm=seg_outline(S, ua, UARM_L, UARM, -self.front),
                    sleeve=seg_outline(S, ua, UARM_L, [s for s in UARM if s[0] <= 0.7] + [(0.74, 4.1, 4.3)], -self.front),
                    farm=seg_outline(E, fa, FARM_L, FARM, -self.front),
                    hand=hand_pts(W, fa - wrist * self.front, -self.front), S=S, E=E, W=W)


CTX = {"pre": "f", "defs": [], "ids": {}}


def pid(pts):
    d = cr_path(pts)
    if d not in CTX["ids"]:
        i = f'{CTX["pre"]}{len(CTX["ids"])}'
        CTX["ids"][d] = i
        CTX["defs"].append(f'<path id="{i}" d="{d}"/>')
    return CTX["ids"][d]


def P(pts, fill, extra=""):
    return f'<use href="#{pid(pts)}" fill="{fill}"{extra}/>'


def union_group(parts, sw=0.55, shade=False):
    """parts: [(pts, fill)] → 先描边全部，再无描边填充全部：得到合并的外轮廓"""
    o = "".join(P(p, f, f' stroke="{C["line"]}" stroke-width="{sw*2:.2f}" stroke-linejoin="round"') for p, f in parts)
    i = "".join(P(p, f) for p, f in parts)
    g = f"<g>{o}{i}</g>"
    if shade:
        g = f'<g filter="url(#dim)">{o}{i}</g>'
    return g


def head_svg(hc, na, front, r=HEAD_R, face="side"):
    """卡通头：圆脸 + 侧脸闭眼 + 腮红 + 盘发；脸朝身体前方"""
    d = dirv(na)  # 头顶方向
    n = (-d[1], d[0]) if front > 0 else (d[1], -d[0])  # 脸朝向
    def at(a, b):  # a 沿头顶方向, b 沿脸朝向
        return add(hc, mul(d, a), mul(n, b))
    out = []
    # 头发底层（后脑与头顶，比脸稍大）
    hair_back = [at(r * math.cos(t), r * math.sin(t)) for t in [x * math.pi / 18 for x in range(0, 37)]]
    out.append(f'<circle cx="{f2(hc[0])}" cy="{f2(hc[1])}" r="{f2(r)}" fill="{C["skin"]}" stroke="{C["line"]}" stroke-width="1.1"/>')
    # 头发：覆盖后脑半圆 + 额前刘海弧
    pts = []
    for k in range(0, 25):
        t = math.radians(-40 + k * (220 / 24))  # 从额头上方绕到后颈
        pts.append(at(r * 1.04 * math.cos(t), -r * 1.04 * math.sin(t)))
    pts.append(at(-r * 0.30, -r * 0.55))
    pts.append(at(r * 0.20, -r * 0.15))
    pts.append(at(r * 0.52, r * 0.30))
    pts.append(at(r * 0.80, r * 0.42))
    out.append(f'<path d="{cr_path(pts, closed=True, tension=0.4)}" fill="{C["hair"]}" stroke="{C["line"]}" stroke-width="1.1" stroke-linejoin="round"/>')
    # 发髻
    bun = at(r * 0.55, -r * 0.98)
    out.append(f'<circle cx="{f2(bun[0])}" cy="{f2(bun[1])}" r="{f2(r*0.36)}" fill="{C["hair"]}" stroke="{C["line"]}" stroke-width="1.1"/>')
    # 闭眼（向下弯的弧）
    e1, e2, e3 = at(r * 0.08, r * 0.46), at(-r * 0.05, r * 0.60), at(r * 0.08, r * 0.76)
    out.append(f'<path d="M{f2(e1[0])} {f2(e1[1])} Q{f2(e2[0])} {f2(e2[1])} {f2(e3[0])} {f2(e3[1])}" fill="none" stroke="{C["line"]}" stroke-width="1.1" stroke-linecap="round"/>')
    # 腮红
    b = at(-r * 0.30, r * 0.62)
    out.append(f'<ellipse cx="{f2(b[0])}" cy="{f2(b[1])}" rx="{f2(r*0.17)}" ry="{f2(r*0.11)}" fill="{C["blush"]}" opacity=".75" transform="rotate({f2(na+90)} {f2(b[0])} {f2(b[1])})"/>')
    # 小嘴
    m1, m2, m3 = at(-r * 0.52, r * 0.78), at(-r * 0.60, r * 0.86), at(-r * 0.52, r * 0.93)
    out.append(f'<path d="M{f2(m1[0])} {f2(m1[1])} Q{f2(m2[0])} {f2(m2[1])} {f2(m3[0])} {f2(m3[1])}" fill="none" stroke="{C["line"]}" stroke-width="0.9" stroke-linecap="round"/>')
    return "".join(out)


DEFS = f'''<defs>
<filter id="shadow" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur stdDeviation="1.6"/></filter>
<filter id="dim"><feColorMatrix type="matrix" values="0.9 0 0 0 0  0 0.9 0 0 0  0 0 0.92 0 0  0 0 0 1 0"/></filter>
<linearGradient id="pilG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E9EDF5"/></linearGradient>
<radialGradient id="bellyG" cx=".5" cy=".35" r=".6"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".55"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
</defs>'''


def pillow(cx, cy, w, h, ang=0, fill="url(#pilG)", stroke=None, r=None, seam=True, puff=0.10, n=3.4):
    """俯视的软枕：超椭圆 |x/a|^n+|y/b|^n=1（n≈3.4 像蓬松方枕）"""
    stroke = stroke or C["pilL"]
    a, b = w / 2, h / 2
    pts = []
    for k in range(36):
        t = 2 * math.pi * k / 36
        c, s_ = math.cos(t), math.sin(t)
        x = a * math.copysign(abs(c) ** (2 / n), c)
        y = b * math.copysign(abs(s_) ** (2 / n), s_)
        pts.append(add((cx, cy), rot((x, y), ang)))
    out = f'<path d="{cr_path(pts, tension=0.5)}" fill="{fill}" stroke="{stroke}" stroke-width="1.1"/>'
    if seam:
        inner = []
        for k in range(36):
            t = 2 * math.pi * k / 36
            c, s_ = math.cos(t), math.sin(t)
            x = (a - 3.2) * math.copysign(abs(c) ** (2 / n), c)
            y = (b - 3.2) * math.copysign(abs(s_) ** (2 / n), s_)
            inner.append(add((cx, cy), rot((x, y), ang)))
        out += f'<path d="{cr_path(inner, tension=0.5)}" fill="none" stroke="{stroke}" stroke-width="0.6" stroke-dasharray="1.6 1.6" opacity=".75"/>'
    return out


def tube(pts, dia, fill, stroke, closed=False):
    """U 型 / 长条抱枕：沿中心线的粗管（底层深色描边 + 上层浅色填充 + 高光）"""
    d = cr_path(pts, closed=closed, tension=0.5)
    return (f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{f2(dia+2.2)}" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="{fill}" stroke-width="{f2(dia)}" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="{f2(dia*0.28)}" stroke-linecap="round" stroke-linejoin="round" transform="translate(-0.8 -1.6)"/>')


def bolster(p1, p2, dia, fill, stroke):
    """长条圆柱抱枕（俯视）"""
    d = (p2[0] - p1[0], p2[1] - p1[1])
    L = math.hypot(*d)
    ang = math.degrees(math.atan2(d[1], d[0]))
    c = ((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2)
    return pillow(c[0], c[1], L, dia, ang, fill=fill, stroke=stroke, r=dia * 0.48, puff=0.06)


def badge(x, y, n, color):
    return (f'<g><circle cx="{f2(x)}" cy="{f2(y)}" r="4.6" fill="{color}" stroke="#fff" stroke-width="1.2"/>'
            f'<text x="{f2(x)}" y="{f2(y+1.75)}" font-size="5.2" font-weight="700" fill="#fff" text-anchor="middle" '
            f'font-family="Microsoft YaHei,PingFang SC,sans-serif">{n}</text></g>')


def start(pre):
    CTX.update(pre=pre, defs=[], ids={})


def svg_wrap(w, h, body, title):
    pre = CTX["pre"]
    defs = DEFS.replace('id="', f'id="{pre}').replace('url(#', f'url(#{pre}').replace("<defs>", "<defs>" + "".join(CTX["defs"]))
    body = body.replace('url(#', f'url(#{pre}')
    bx = CTX.get("box") or [0, 0, w, h]
    return (f'<svg class="pose-fig" viewBox="{" ".join(f2(v) for v in bx)}" role="img" aria-label="{title}" xmlns="http://www.w3.org/2000/svg">'
            f'{defs}{body}</svg>')


def _interp(st, t):
    for (t0, f0, b0), (t1, f1, b1) in zip(st, st[1:]):
        if t0 <= t <= t1:
            k = (t - t0) / (t1 - t0)
            return f0 + (f1 - f0) * k, b0 + (b1 - b0) * k
    return st[-1][1], st[-1][2]


def cut_pts(P, ang, L, st, fs, t):
    d = dirv(ang)
    n = (-d[1], d[0]) if fs > 0 else (d[1], -d[0])
    f, b = _interp(st, t)
    c = add(P, mul(d, t * L))
    return add(c, mul(n, f * 0.97)), add(c, mul(n, -b * 0.97)), d


def hem(P, ang, L, st, fs, t, bow=1.0, w=0.9):
    a, b, d = cut_pts(P, ang, L, st, fs, t)
    m = add(mul(add(a, b), 0.5), mul(d, bow))
    return (f'<path d="M{f2(a[0])} {f2(a[1])} Q{f2(m[0])} {f2(m[1])} {f2(b[0])} {f2(b[1])}" fill="none" '
            f'stroke="{C["line"]}" stroke-width="{w}" stroke-linecap="round" opacity=".8"/>')


def cut_st(st, t):
    f, b = _interp(st, t)
    return [s for s in st if s[0] < t] + [(t, f, b)]


def limb(P, ang, L, st, fs, t_cut=None):
    full = seg_outline(P, ang, L, st, fs)
    if t_cut is None:
        return full, None
    return full, seg_outline(P, ang, L, cut_st(st, t_cut), fs)


def draw_body(b, far_leg, near_leg, far_arm, near_arm, show_far_arm=True, sleeve=0.55, pant=0.55, dark_far=True):
    """返回分层 SVG：shadow / far / torso / near_leg / head / near_arm / details"""
    fs = -b.front
    L = {}
    # 腿
    def leg_parts(prm, dark):
        flex, knee = prm[0], prm[1]
        ankle = prm[2] if len(prm) > 2 else 0
        ta = b.trunk - 180 - flex * b.front
        K = add(b.H, mul(dirv(ta), THIGH_L))
        sa = ta + knee * b.front
        A = add(K, mul(dirv(sa), SHANK_L))
        fa = sa - (90 - ankle) * b.front
        thigh = seg_outline(b.H, ta, THIGH_L, THIGH, fs)
        shank, shank_p = limb(K, sa, SHANK_L, SHANK, fs, pant)
        foot = foot_pts(A, sa, fa)
        sk, pa = (C["skin2"], C["pants2"]) if dark else (C["skin"], C["pants"])
        parts = [(thigh, pa), (shank, sk), (shank_p, pa), (foot, sk)]
        det = hem(K, sa, SHANK_L, SHANK, fs, pant, bow=1.2)
        return parts, det, dict(K=K, A=A, ta=ta, sa=sa, thigh=thigh, shank=shank, foot=foot)

    def arm_parts(prm, dark):
        shflex, elbow = prm[0], prm[1]
        wrist = prm[2] if len(prm) > 2 else 0
        fk = prm[3] if len(prm) > 3 else 1.0      # 前臂+手的投影缩短（朝镜头/顺着身体表面时）
        S = add(b.H, mul(dirv(b.trunk), TRUNK_L * 0.86), mul(b.tn(b.trunk), -0.8))
        ua = b.trunk - 180 - shflex * b.front
        E = add(S, mul(dirv(ua), UARM_L))
        fa = ua - elbow * b.front
        W = add(E, mul(dirv(fa), FARM_L * fk))
        uarm, slv = limb(S, ua, UARM_L, UARM, fs, sleeve)
        farm = seg_outline(E, fa, FARM_L * fk, FARM, fs)
        hand = hand_pts(W, fa - wrist * b.front, fs, scale=0.55 + 0.45 * fk)
        sk, tp = (C["skin2"], C["top2"]) if dark else (C["skin"], C["top"])
        parts = [(uarm, sk), (slv, tp), (farm, sk), (hand, sk)]
        det = hem(S, ua, UARM_L, UARM, fs, sleeve, bow=1.0)
        return parts, det, dict(S=S, E=E, W=W, ua=ua, fa=fa)

    fl, fl_det, J_fl = leg_parts(far_leg, dark_far)
    nl, nl_det, J_nl = leg_parts(near_leg, False)
    fa_, fa_det, J_fa = arm_parts(far_arm, dark_far)
    na_, na_det, J_na = arm_parts(near_arm, False)
    neck_s, hc, nang = b.neck_head()
    trunk = b.trunk_shape()
    # 阴影：全部轮廓
    sh_parts = [p for p, _ in fl + nl + na_ + [(trunk, 0), (neck_s, 0)]] + ([p for p, _ in fa_] if show_far_arm else [])
    shadow = (f'<g filter="url(#shadow)" opacity=".16" transform="translate(1.4 2.6)">'
              + "".join(P(p, "#3A2440") for p in sh_parts)
              + f'<circle cx="{f2(hc[0])}" cy="{f2(hc[1])}" r="{HEAD_R}" fill="#3A2440"/></g>')
    far = union_group(fl) + fl_det + ((union_group(fa_) + fa_det) if show_far_arm else "")
    # 躯干组：近侧大腿 + 颈 + 躯干（合并轮廓）；上衣下摆盖住大腿根
    torso = union_group([(nl[0][0], C["pants"]), (neck_s, C["skin"]), (trunk, C["top"])])
    # 孕肚高光 + 领口 + 下摆
    bump = add(b.H, mul(dirv(b.trunk), 0.35 * TRUNK_L), mul(b.tn(b.trunk), 9.5))
    det = (f'<ellipse cx="{f2(bump[0])}" cy="{f2(bump[1])}" rx="11" ry="7.5" fill="url(#bellyG)" '
           f'transform="rotate({f2(b.trunk)} {f2(bump[0])} {f2(bump[1])})"/>')
    det += hem(b.H, b.trunk, TRUNK_L, TRUNK, b.front, -0.10, bow=-1.6)
    a1, a2, dd = cut_pts(b.H, b.trunk, TRUNK_L, TRUNK, b.front, 0.985)
    nk = add(mul(add(a1, mul(add(a1, a2), 0.5)), 0.5), mul(dd, -2.2))
    det += (f'<path d="M{f2(a1[0])} {f2(a1[1])} Q{f2(nk[0])} {f2(nk[1])} {f2((a1[0]+a2[0])/2)} {f2((a1[1]+a2[1])/2)}" '
            f'fill="none" stroke="{C["line"]}" stroke-width=".8" opacity=".7"/>')
    near_leg = union_group(nl[1:]) + nl_det
    head = head_svg(hc, nang, b.front)
    near_arm = union_group(na_) + na_det
    J = dict(fl=J_fl, nl=J_nl, fa=J_fa, na=J_na, hc=hc, nang=nang, bump=bump,
             N=add(b.H, mul(dirv(b.trunk), TRUNK_L)))
    return dict(shadow=shadow, far=far, torso=torso + det, near_leg=near_leg, head=head, near_arm=near_arm), J


def compose(layers, between):
    """between: {层名: 插在该层之前的内容}；顺序：shadow far torso near_leg head near_arm"""
    order = ["shadow", "far", "torso", "near_leg", "head", "near_arm"]
    return "".join(between.get(k, "") + layers[k] for k in order) + between.get("end", "")

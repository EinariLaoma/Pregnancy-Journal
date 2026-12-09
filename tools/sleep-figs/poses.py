import sys, json, math
sys.path.insert(0, "/home/claude/work")
from fig import *

W0, H0 = 215, 124


import os
BOX = json.load(open("./boxes.json")) if os.path.exists("./boxes.json") else {}
CUR = {"k": None}


def box():
    return CTX.get("box") or [0, 0, W0, H0]


def bed(w=None, h=None, x=None, y=None):
    bx, by, bw, bh = box()
    x, y, w, h = bx + 1, by + 1, bw - 2 + 2 * (bx + 1), bh - 2 + 2 * (by + 1)
    w, h = bx + bw - 1 + x, by + bh - 1 + y
    return '<g data-bg="1">' + _bed(x, y, bx + bw - 1, by + bh - 1) + '</g>'


def _bed(x0, y0, x1, y1):
    return (f'<rect x="{f2(x0)}" y="{f2(y0)}" width="{f2(x1-x0)}" height="{f2(y1-y0)}" rx="8" fill="{C["bed"]}" stroke="{C["bedL"]}" stroke-width="1"/>'
            + "".join(f'<path d="M{f2(x0+5)} {yy} H{f2(x1-5)}" stroke="{C["bedL"]}" stroke-width=".5" opacity=".55"/>'
                      for yy in range(int(y0 + 12), int(y1), 16)))


def _unused_bed(w=W0, h=H0, x=2, y=2):
    return (f'<rect x="{x}" y="{y}" width="{w-2*x}" height="{h-2*y}" rx="9" fill="{C["bed"]}" stroke="{C["bedL"]}" stroke-width="1"/>'
            + "".join(f'<path d="M{x+6} {yy} H{w-x-6}" stroke="{C["bedL"]}" stroke-width=".5" opacity=".55"/>'
                      for yy in range(int(y + 14), int(h - y), 16)))


def lbl(x, y, n, color):
    return badge(x, y, n, color)


def side_scene(front=1, H=(118, 72), trunk=182, neck=12, far_leg=(36, 70), near_leg=(50, 82),
               far_arm=(70, 100), near_arm=(-6, 112, 25, 0.45)):
    b = Body(H, trunk, neck=neck, front=front)
    layers, J = draw_body(b, far_leg, near_leg, far_arm, near_arm)
    return b, layers, J


# ───────── ① 左侧卧 · 三点支撑 ─────────
def pose_tri():
    b, layers, J = side_scene()
    hc = J["hc"]
    head_p = pillow(hc[0] + 2, hc[1] + 3, 46, 70, 0)
    towel = pillow(hc[0] + 2, hc[1] + 6, 30, 52, 0, fill="#F4FAFF", stroke="#A9CBE6", seam=False, n=6)
    bump = J["bump"]
    belly = pillow(bump[0] - 1, bump[1] - 9, 28, 14, -3, fill=C["mint"], stroke=C["mintL"], seam=False, n=3)
    K1, K2 = J["fl"]["K"], J["nl"]["K"]
    kc = ((K1[0] + K2[0]) / 2, (K1[1] + K2[1]) / 2)
    knee = pillow(kc[0] - 3, kc[1] + 4, 40, 26, -40, fill=C["butter"], stroke=C["butterL"])
    marks = lbl(hc[0] - 6, hc[1] + 30, 1, C["skyL"]) + lbl(bump[0] - 16, bump[1] - 13, 2, C["mintL"]) + lbl(kc[0] + 12, kc[1] - 14, 3, C["butterL"])
    body = compose(layers, {"shadow": head_p + towel, "torso": belly + knee, "end": marks})
    return svg_wrap(W0, H0, bed() + body, "左侧卧三点支撑")



# ───────── ② 30° 半侧卧（侧面看 + 横截面小图） ─────────
def side_bg(W=W0, H=H0):
    bx, by, bw, bh = box()
    x0, y0, x1, y1 = bx + 1, by + 1, bx + bw - 1, by + bh - 1
    return ('<g data-bg="1">'
            f'<rect x="{f2(x0)}" y="{f2(y0)}" width="{f2(x1-x0)}" height="{f2(y1-y0)}" rx="8" fill="#F6F4FA" stroke="{C["bedL"]}"/>'
            f'<rect x="{f2(x0)}" y="100" width="{f2(x1-x0)}" height="{f2(min(18, y1-100))}" rx="3" fill="{C["bed"]}" stroke="{C["bedL"]}"/>'
            f'<path d="M{f2(x0+4)} 100 H{f2(x1-4)}" stroke="{C["pilL"]}" stroke-width="1.2"/></g>')


def pose_tilt():
    b = Body((116, 89), 184, neck=12, front=1)
    layers, J = draw_body(b, (36, 76), (42, 82), (20, 70), (-12, 108, -70, 0.75), show_far_arm=False)
    hc = J["hc"]
    head_p = pillow(hc[0] + 3, 95, 50, 11, 0, seam=False, n=3)
    # 膝下叠两只枕头
    K = J["nl"]["K"]
    knee = (pillow(K[0] - 3, 93.5, 42, 13, 0, fill=C["butter"], stroke=C["butterL"], seam=False, n=3)
            + pillow(K[0] - 4, 81.5, 36, 12, 0, fill=C["butter"], stroke=C["butterL"], seam=False, n=3))
    # 右侧背下的长楔形枕（离镜头近的一侧，挡住一部分背）
    wedge = (f'<path d="M64 100 L66 93.5 Q67 91 71 91 L118 92 Q122 92.2 123 95 L124 100 Z" fill="{C["lav"]}" fill-opacity=".9" '
             f'stroke="{C["lavL"]}" stroke-width="1.1" stroke-linejoin="round"/>'
             f'<path d="M70 94.6 L118 95.4" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/>')
    ix, iy = 186, 42
    inset = (f'<g><rect x="{ix-28}" y="{iy-17}" width="56" height="42" rx="6" fill="#FFFFFF" stroke="{C["bedL"]}"/>'
             f'<text x="{ix}" y="{iy-9}" font-size="4.6" fill="{C["line"]}" text-anchor="middle" font-family="Microsoft YaHei,PingFang SC,sans-serif">从脚这头看（横截面）</text>'
             f'<path d="M{ix-24} {iy+18} H{ix+24}" stroke="{C["pilL"]}" stroke-width="1.2"/>'
             f'<path d="M{ix+4} {iy+18} L{ix+20} {iy+18} L{ix+20} {iy+9} Q{ix+20} {iy+6} {ix+16} {iy+7.5} Z" fill="{C["lav"]}" stroke="{C["lavL"]}" stroke-width=".9"/>'
             f'<ellipse cx="{ix-1}" cy="{iy+6.5}" rx="15" ry="8.5" fill="{C["top"]}" stroke="{C["line"]}" stroke-width=".9" transform="rotate(-30 {ix-1} {iy+6.5})"/>'
             f'<circle cx="{ix+3}" cy="{iy+1}" r="3.4" fill="#FFFFFF" fill-opacity=".5"/>'
             f'<path d="M{ix-22} {iy+18} A13 13 0 0 1 {ix-12} {iy+9.8}" fill="none" stroke="#E77AA3" stroke-width="1"/>'
             f'<text x="{ix-21}" y="{iy+14.5}" font-size="5" font-weight="700" fill="#E77AA3" font-family="Microsoft YaHei,PingFang SC,sans-serif">30°</text></g>')
    marks = lbl(hc[0] - 14, 92, 1, C["skyL"]) + lbl(92, 110, 2, C["lavL"]) + lbl(K[0] + 16, 84, 3, C["butterL"])
    body = compose(layers, {"shadow": head_p + knee, "near_leg": wedge, "end": marks + inset})
    return svg_wrap(W0, H0, side_bg() + body, "30度半侧卧")


# ───────── ③ 右侧卧（换边） ─────────
def pose_right():
    b, layers, J = side_scene(front=-1, H=(118, 54), near_arm=(0, 16))
    hc = J["hc"]
    head_p = pillow(hc[0] + 2, hc[1] - 3, 46, 70, 0)
    bump = J["bump"]
    belly = pillow(bump[0] - 1, bump[1] + 9, 28, 14, 3, fill=C["mint"], stroke=C["mintL"], seam=False, n=3)
    K1, K2 = J["fl"]["K"], J["nl"]["K"]
    kc = ((K1[0] + K2[0]) / 2, (K1[1] + K2[1]) / 2)
    knee = pillow(kc[0] - 3, kc[1] - 4, 40, 26, 40, fill=C["butter"], stroke=C["butterL"])
    marks = lbl(hc[0] - 6, hc[1] - 30, 1, C["skyL"]) + lbl(bump[0] - 16, bump[1] + 13, 2, C["mintL"]) + lbl(kc[0] + 12, kc[1] + 14, 3, C["butterL"])
    body = compose(layers, {"shadow": head_p, "torso": belly + knee, "end": marks})
    return svg_wrap(W0, H0, bed() + body, "右侧卧")


# ───────── ④ 前倾半俯卧 · 长抱枕 ─────────
def pose_front():
    b, layers, J = side_scene(H=(118, 78), far_leg=(14, 22), near_leg=(84, 92), far_arm=(90, 128), near_arm=(62, 78))
    hc = J["hc"]
    head_p = pillow(hc[0] + 2, hc[1] - 2, 46, 70, 0)
    # 长抱枕：沿身体前方，从胸口一直到小腿，上方的手臂和腿压在它上面
    body_p = tube([(70, 40), (110, 37), (150, 36), (186, 38)], 26, C["sky"], C["skyL"])
    marks = lbl(hc[0] - 6, hc[1] + 30, 1, C["skyL"]) + lbl(196, 26, 2, C["skyL"])
    body = compose(layers, {"shadow": head_p, "torso": body_p, "end": marks})
    return svg_wrap(W0, H0, bed() + body, "前倾半俯卧长抱枕")


# ───────── ⑤ U 型孕妇枕 ─────────
def pose_u():
    b, layers, J = side_scene(H=(128, 66), far_leg=(36, 70), near_leg=(50, 82), far_arm=(80, 118), near_arm=(50, 100, 0, 0.8))
    U = tube([(198, 31), (130, 30), (78, 30), (52, 40), (44, 64), (52, 88), (78, 100), (130, 101), (198, 99)], 25, "#FCE7F0", "#E7A3BE")
    hc = J["hc"]
    marks = lbl(36, 64, 1, "#E07AA3") + lbl(178, 18, 2, "#E07AA3") + lbl(178, 110, 3, "#E07AA3")
    body = compose(layers, {"torso": U, "end": marks})
    return svg_wrap(W0, H0, bed() + body, "U型孕妇枕侧卧")


# ───────── ⑥ 半坐卧斜坡（侧面看） ─────────
def pose_semi():
    W, H = W0, H0
    bg = side_bg()
    wedge = (f'<path d="M18 100 L18 63 Q18 60 21 61 L86 98 Q88 100 84 100 Z" fill="{C["lav"]}" stroke="{C["lavL"]}" stroke-width="1.2" stroke-linejoin="round"/>')
    b = Body((95, 89.5), 210, neck=14, front=1)
    layers, J = draw_body(b, (40, 42), (46, 46), (20, 70), (0, 93, -83, 0.51), show_far_arm=False)
    hc = J["hc"]
    bk = b.tn(J["nang"]); head_p = pillow(hc[0] - bk[0]*17, hc[1] - bk[1]*17 + 2, 46, 12, 30, fill="url(#pilG)", stroke=C["pilL"], seam=False, n=3)
    K = J["nl"]["K"]
    knee = (f'<ellipse cx="{f2(K[0]-2)}" cy="91" rx="12" ry="9" fill="{C["butter"]}" stroke="{C["butterL"]}" stroke-width="1.1"/>')
    marks = lbl(40, 92, 1, C["lavL"]) + lbl(hc[0] - 20, hc[1] - 4, 2, C["skyL"]) + lbl(K[0] - 2, 110, 3, C["butterL"])
    ang = (f'<path d="M58 100 A30 30 0 0 0 55.5 89" fill="none" stroke="#E77AA3" stroke-width="1"/>'
           f'<text x="48" y="97" font-size="5" font-weight="700" fill="#E77AA3" font-family="Microsoft YaHei,PingFang SC,sans-serif">30°</text>')
    body = compose(layers, {"shadow": wedge + head_p + ang, "far": knee, "end": marks})
    return svg_wrap(W, H, bg + body, "半坐卧斜坡")


# ───────── ⑦ C 型孕妇枕 ─────────
def pose_c():
    b, layers, J = side_scene(H=(122, 72), far_leg=(38, 74), near_leg=(52, 86), far_arm=(78, 112), near_arm=(48, 104, 0, 0.8))
    hc = J["hc"]
    # C 型：弯头托头 → 沿身前（肚子前面）→ 下端夹在两膝之间
    K1, K2 = J["fl"]["K"], J["nl"]["K"]
    kc = ((K1[0] + K2[0]) / 2, (K1[1] + K2[1]) / 2)
    Cp = tube([(hc[0] + 6, hc[1] + 16), (hc[0] - 10, hc[1] + 6), (hc[0] - 8, hc[1] - 14), (hc[0] + 12, hc[1] - 24),
               (92, 44), (124, 43), (kc[0] - 2, kc[1] + 3), (kc[0] + 12, kc[1] + 9)], 22, "#FFF1DD", "#E2B472")
    marks = lbl(hc[0] - 22, hc[1] + 2, 1, "#D99A45") + lbl(104, 30, 2, "#D99A45") + lbl(kc[0] + 22, kc[1] + 4, 3, "#D99A45")
    body = compose(layers, {"torso": Cp, "end": marks})
    return svg_wrap(W0, H0, bed() + body, "C型孕妇枕侧卧")


# ───────── ⑧ 侧卧抬腿（下肢水肿 / 抽筋） ─────────
def pose_elev():
    b, layers, J = side_scene(H=(112, 70), far_leg=(24, 34), near_leg=(34, 46), far_arm=(70, 100), near_arm=(-6, 112, 25, 0.45))
    hc = J["hc"]
    head_p = pillow(hc[0] + 2, hc[1] + 3, 46, 70, 0)
    # 小腿到脚下面的长枕（把小腿垫高 10–15 cm）
    A1, A2 = J["fl"]["A"], J["nl"]["A"]
    K1 = J["fl"]["K"]
    lp = pillow((K1[0] + A1[0]) / 2 + 6, (K1[1] + A1[1]) / 2 + 2, 56, 34, math.degrees(math.atan2(A1[1] - K1[1], A1[0] - K1[0])),
                fill=C["sky"], stroke=C["skyL"])
    K2 = J["nl"]["K"]
    kc = ((K1[0] + K2[0]) / 2, (K1[1] + K2[1]) / 2)
    knee = pillow(kc[0] - 2, kc[1] + 2, 26, 18, -20, fill=C["butter"], stroke=C["butterL"], seam=False)
    ix, iy = 180, 22
    inset = (f'<g><rect x="{ix-28}" y="{iy-16}" width="58" height="34" rx="6" fill="#FFFFFF" stroke="{C["bedL"]}"/>'
             f'<text x="{ix+1}" y="{iy-8.5}" font-size="4.6" fill="{C["line"]}" text-anchor="middle" font-family="Microsoft YaHei,PingFang SC,sans-serif">侧面看：小腿略高于膝</text>'
             f'<path d="M{ix-24} {iy+13} H{ix+26}" stroke="{C["pilL"]}" stroke-width="1.1"/>'
             f'<rect x="{ix+2}" y="{iy+3}" width="22" height="10" rx="4" fill="{C["sky"]}" stroke="{C["skyL"]}" stroke-width=".9"/>'
             f'<path d="M{ix-22} {iy+9} L{ix+2} {iy+5} L{ix+24} {iy-0.5}" fill="none" stroke="{C["skin2"]}" stroke-width="4.2" stroke-linecap="round"/>'
             f'<path d="M{ix-22} {iy+9} L{ix+2} {iy+5} L{ix+24} {iy-0.5}" fill="none" stroke="{C["line"]}" stroke-width=".6" stroke-linecap="round" opacity=".6"/>'
             f'<text x="{ix+13}" y="{iy+10.4}" font-size="4.2" fill="{C["skyL"]}" text-anchor="middle" font-family="Microsoft YaHei,PingFang SC,sans-serif">10–15 cm</text></g>')
    marks = lbl(hc[0] - 6, hc[1] + 30, 1, C["skyL"]) + lbl(A1[0] + 4, A1[1] + 16, 2, C["skyL"]) + lbl(kc[0] - 12, kc[1] - 12, 3, C["butterL"])
    body = compose(layers, {"shadow": head_p + lp, "torso": knee, "end": marks + inset})
    return svg_wrap(W0, H0, bed() + body, "侧卧抬腿")


# ───────── ⑨ 午休 · 沙发靠坐抬脚（侧面看） ─────────
def pose_nap():
    bx, by, bw, bh = box()
    x0, y0, x1, y1 = bx + 1, by + 1, bx + bw - 1, by + bh - 1
    bg = ('<g data-bg="1">'
          f'<rect x="{f2(x0)}" y="{f2(y0)}" width="{f2(x1-x0)}" height="{f2(y1-y0)}" rx="8" fill="#F6F4FA" stroke="{C["bedL"]}"/>'
          f'<path d="M{f2(x0+4)} 112 H{f2(x1-4)}" stroke="{C["pilL"]}" stroke-width="1.2"/></g>')
    sofa = (f'<path d="M30 112 L30 96 L112 96 L112 112 Z" fill="#DCD0EE" stroke="#B9A9D6" stroke-width="1.2" stroke-linejoin="round"/>'
            f'<path d="M30 98 L12 36 Q11 30 17 29 L24 28 Q29 28 30 33 L50 92 Z" fill="#E9E1F4" stroke="#B9A9D6" stroke-width="1.2" stroke-linejoin="round"/>'
            f'<rect x="42" y="86" width="68" height="13" rx="5" fill="#E9E1F4" stroke="#B9A9D6" stroke-width="1.2"/>'
            f'<rect x="148" y="88" width="40" height="24" rx="5" fill="#E9E1F4" stroke="#B9A9D6" stroke-width="1.2"/>')
    b = Body((70, 78), 238, neck=8, front=1)
    layers, J = draw_body(b, (58, 14), (64, 18), (20, 70), (6, 96, -70, 0.55), show_far_arm=False)
    hc = J["hc"]
    lumbar = pillow(52, 72, 22, 12, 58, fill=C["butter"], stroke=C["butterL"], seam=False, n=3)
    Nk = J["N"]; bkn = b.tn(b.trunk); neckp = pillow(Nk[0] - bkn[0] * 6.5, Nk[1] - bkn[1] * 6.5, 17, 10, 58, fill="#FFFFFF", stroke=C["pilL"], seam=False, n=3)
    marks = lbl(44, 66, 1, C["butterL"]) + lbl(Nk[0] - 18, Nk[1] - 2, 2, C["skyL"]) + lbl(168, 100, 3, "#9C87CC")
    body = compose(layers, {"shadow": sofa + lumbar + neckp, "end": marks})
    return svg_wrap(W0, H0, bg + body, "午休靠坐抬脚")



if __name__ == "__main__":
    figs = {}
    for k, fn in [("tri", pose_tri), ("tilt", pose_tilt), ("right", pose_right), ("front", pose_front), ("u", pose_u), ("semi", pose_semi), ("c", pose_c), ("elev", pose_elev), ("nap", pose_nap)]:
        start("p" + k + "_"); CTX["box"] = BOX.get(k)
        figs[k] = fn()
    html = "<html><body style='margin:0;background:#fff'>" + "".join(
        f"<div style='width:800px;margin:8px;border:1px solid #ddd'>{v.replace('class=\"pose-fig\"', 'style=\"width:100%\"')}</div>" for v in figs.values()) + "</body></html>"
    open("./preview.html", "w").write(html)
    json.dump(figs, open("./figs.json", "w"), ensure_ascii=False)

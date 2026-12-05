"""Gera as figuras dos documentos de design (curva de tensão e mapa esquemático).

Uso: python3 tools/docs_figures.py  -> docs/img/tension_curve.png, docs/img/map_desterro.png
"""
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import FancyBboxPatch, Polygon, Circle, Rectangle

OUT = Path(__file__).resolve().parent.parent / "docs" / "img"
OUT.mkdir(parents=True, exist_ok=True)

BG = "#0e1012"
FG = "#c9c4b8"
DIM = "#6d6a63"
ACCENT = "#d8a24a"  # amarelo-lanterna
LODO = "#3c4a3a"
MUD = "#3a3127"

plt.rcParams.update({
    "font.family": "DejaVu Serif",
    "text.color": FG,
    "axes.labelcolor": FG,
    "xtick.color": DIM,
    "ytick.color": DIM,
    "axes.edgecolor": DIM,
})


def tension_curve():
    # (min, tensão, rótulo, tipo)  tipo: T dread, P pico, R respiro
    pts = [
        (0, 2, "Prólogo", "T"), (1.3, 2.5, "", "T"), (2.7, 4, "Três piscadas", "T"),
        (5, 3, "", "T"), (8.5, 4, "", "T"), (11, 5, "Teto com lama", "T"),
        (13, 6, "", "T"), (14.5, 8, "1 · Silhueta", "P"), (16, 3, "", "R"),
        (19, 5, "Fita do pai", "T"), (21.5, 9, "2 · Paralisia 1994", "P"), (25, 3, "", "R"),
        (28, 6, "Rádio do Miro", "T"), (31, 7, "", "T"),
        (32.5, 9, "3 · O trinco", "P"), (35, 2, "", "R"), (37, 5, "Cemitério", "T"),
        (39.5, 7, "Reviravolta", "T"), (41.5, 6, "", "T"),
        (42.5, 10, "4 · O sótão", "P"), (44.5, 3.5, "", "R"), (47, 3, "", "R"),
        (50.5, 10, "Clímax · a cova", "P"),
        (53, 1, "Aurora", "R"), (55, 2, "Dormi.", "R"),
    ]
    x = np.array([p[0] for p in pts])
    y = np.array([p[1] for p in pts])
    xs = np.linspace(0, 55, 660)
    ys = np.interp(xs, x, y)
    # suaviza levemente
    k = np.exp(-np.linspace(-2, 2, 15) ** 2)
    k /= k.sum()
    ys = np.convolve(np.pad(ys, 7, mode="edge"), k, mode="valid")

    fig, ax = plt.subplots(figsize=(14, 5.2), dpi=150)
    fig.patch.set_facecolor(BG)
    ax.set_facecolor(BG)
    for a, b, name in [(0, 15, "ATO 1 · VAZANTE"), (15, 41, "ATO 2 · O FUNDO"), (41, 54, "ATO 3 · A CHEIA")]:
        ax.axvspan(a, b, color="#ffffff", alpha=0.02 if name.startswith("ATO 2") else 0.0)
        ax.text((a + b) / 2, 10.8, name, ha="center", va="bottom", fontsize=9, color=DIM)
        ax.axvline(b, color=DIM, lw=0.5, ls=":")
    ax.fill_between(xs, 0, ys, color=LODO, alpha=0.55)
    ax.plot(xs, ys, color=FG, lw=1.4)
    for (px, py, lab, t) in pts:
        if t == "P":
            ax.scatter([px], [py], s=46, color=ACCENT, zorder=5)
            ax.text(px, py + 0.35, lab, ha="center", fontsize=8.5, color=ACCENT)
        elif t == "R":
            ax.scatter([px], [py], s=18, color="#7fa0b8", zorder=5)
        elif lab:
            ax.text(px, py + 0.35, lab, ha="center", fontsize=7.5, color=FG, alpha=0.85)
    ax.set_xlim(0, 55)
    ax.set_ylim(0, 11.6)
    ax.set_xlabel("minutos de jogo (playthrough de referência)")
    ax.set_ylabel("tensão")
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    ax.scatter([], [], s=46, color=ACCENT, label="pico (susto grande / confronto)")
    ax.scatter([], [], s=18, color="#7fa0b8", label="respiro real (oratório, silêncio, insetos voltam)")
    leg = ax.legend(loc="upper left", bbox_to_anchor=(0.0, -0.13), ncol=2, frameon=False, fontsize=8)
    for t in leg.get_texts():
        t.set_color(FG)
    ax.set_title("VAZANTE — curva de tensão", loc="left", fontsize=13, color=FG, pad=18)
    fig.tight_layout()
    fig.savefig(OUT / "tension_curve.png", facecolor=BG)
    plt.close(fig)


def house(ax, x, y, w, h, label=None, color="#5b5449", roof=True, lw=0.8, fs=7):
    ax.add_patch(Rectangle((x, y), w, h, facecolor=color, edgecolor=FG if roof else DIM, lw=lw, ls="-" if roof else "--"))
    if label:
        ax.text(x + w / 2, y + h / 2, label, ha="center", va="center", fontsize=fs, color=FG)


def map_desterro():
    fig, ax = plt.subplots(figsize=(12, 10), dpi=150)
    fig.patch.set_facecolor(BG)
    ax.set_facecolor(BG)
    ax.set_xlim(0, 120)
    ax.set_ylim(0, 100)
    ax.set_aspect("equal")
    ax.axis("off")

    # margem alta (terra firme) ao norte
    ax.add_patch(Polygon([(0, 100), (120, 100), (120, 86), (90, 84), (60, 88), (30, 85), (0, 87)], color="#2a2a22"))
    # linha d'água atual (leito seco ao centro)
    ax.add_patch(Polygon([(0, 87), (30, 85), (60, 88), (90, 84), (120, 86), (120, 6), (0, 6)], color=MUD))
    # água remanescente ao sul (antigo leito do rio)
    ax.add_patch(Polygon([(0, 6), (120, 6), (120, 18), (95, 15), (70, 20), (45, 14), (20, 18), (0, 13)], color="#1d2a33"))
    ax.text(100, 9, "água remanescente (antigo rio Paraúna)", fontsize=7.5, color="#7fa0b8", ha="center")

    # guarita e carro da Lúcia
    house(ax, 92, 90, 6, 4, "Guarita", color="#4a4a40")
    ax.add_patch(Rectangle((83, 90.5), 4, 2, color="#6b6b60"))
    ax.text(85, 89, "carro da Lúcia", fontsize=6.5, color=DIM, ha="center")
    # estrada velha descendo
    ax.plot([95, 92, 84, 76, 66, 58], [90, 82, 74, 66, 60, 56], color="#8a7b64", lw=3, alpha=0.8)
    ax.text(86, 76, "estrada velha", fontsize=7.5, color=FG, rotation=-42)

    # paliteiro
    rng = np.random.default_rng(7)
    for _ in range(70):
        px, py = rng.uniform(70, 118), rng.uniform(22, 70)
        if np.hypot(px - 80, py - 60) < 8:
            continue
        ax.plot([px], [py], marker="|", ms=4, color="#d8d2c0", alpha=0.7)
    ax.text(104, 40, "paliteiro\n(árvores mortas)", fontsize=7.5, color=FG, ha="center")
    ax.add_patch(Rectangle((78, 47), 4, 1.6, color="#6a5d48", angle=20))
    ax.text(80, 44.5, "barcos encalhados", fontsize=6.5, color=DIM, ha="center")

    # Rua Direita (E-W)
    ax.add_patch(Rectangle((10, 52), 50, 5, color="#4d4234"))
    ax.text(35, 54.5, "RUA DIREITA  ·  bandeirinhas da Copa de 94", fontsize=7.5, color=ACCENT, ha="center", va="center")
    # casas norte
    house(ax, 12, 58, 7, 6, "casa")
    house(ax, 21, 58, 9, 7, "Venda do\nSeu Tonho", color="#6a5a44")
    house(ax, 32, 58, 6, 6, None, roof=False)
    house(ax, 40, 58, 8, 6, "Posto de\nsaúde", color="#55504a")
    house(ax, 50, 58, 7, 6, "casa")
    # casas sul
    house(ax, 12, 44, 6, 7, None, roof=False)
    house(ax, 20, 44, 8, 7, "Escola", color="#55504a")
    house(ax, 30, 45, 6, 6, "casa")
    house(ax, 38, 44, 6, 7, None, roof=False)
    ax.add_patch(Rectangle((46, 47.5), 5, 2.6, color="#7a6b58"))
    ax.text(48.5, 45.8, "Brasília", fontsize=6.5, color=DIM, ha="center")

    # igreja no fim oeste da rua
    house(ax, 0.5, 49, 8, 12, "Igreja\nMatriz", color="#6f6a5f", fs=7.5)
    ax.add_patch(Rectangle((2.5, 61), 4, 4, color="#8a857a", ec=FG, lw=0.8))
    ax.text(4.5, 66.5, "torre", fontsize=7, color=ACCENT, ha="center")

    # rua de cima e casa Valadares
    ax.plot([20, 28, 40], [65, 72, 76], color="#8a7b64", lw=2.2, alpha=0.8)
    ax.text(26, 73.5, "rua de cima", fontsize=7, color=FG, rotation=33)
    house(ax, 40, 74, 9, 7, "Casa dos\nValadares", color="#6a5a44")

    # cemitério no morrote
    ax.add_patch(Circle((18, 30), 9, color="#3d3a31", ec=DIM, lw=0.8))
    for i in range(14):
        a = i / 14 * 2 * np.pi
        ax.add_patch(Rectangle((18 + 5.5 * np.cos(a) - 0.6, 30 + 5.5 * np.sin(a) - 0.3), 1.2, 0.6, color="#1a1815"))
    ax.add_patch(Rectangle((17.2, 29.5), 1.6, 0.9, color="#bdb4a0"))
    ax.text(18, 27.2, "João Batista", fontsize=6.5, color=ACCENT, ha="center")
    ax.text(18, 40.5, "Cemitério velho", fontsize=7.5, color=FG, ha="center")
    house(ax, 25.5, 34, 3, 3, None, color="#6f6a5f")
    ax.text(29.5, 35, "capela", fontsize=6.5, color=DIM)

    # casa de Zilá, parte mais baixa, perto do antigo rio
    house(ax, 52, 22, 9, 8, "Casa de\nDona Zilá", color="#5d4f3c", lw=1.2)
    ax.text(56.5, 19.8, "porta pregada · sótão", fontsize=6.5, color=ACCENT, ha="center")

    # oratórios (saves)
    for (ox, oy) in [(90, 83), (62, 58.5), (9, 47), (36, 69), (30, 26), (66, 34)]:
        ax.plot([ox], [oy], marker="^", ms=7, color="#e6d7a6")
    # rota principal
    route = [(92, 90), (76, 66), (60, 56), (24, 57), (4.5, 62), (40, 77), (24, 57), (18, 30), (56, 26), (18, 30)]
    rx, ry = zip(*route)
    ax.plot(rx, ry, color=ACCENT, lw=0.9, ls=(0, (2, 3)), alpha=0.8)

    # postes e fiação da Rua Direita (ela atravessa a rua por eles)
    for px in (14, 24, 34, 44, 54):
        ax.plot([px], [57.4], marker="s", ms=2.5, color="#b8a98a")
        ax.plot([px], [51.6], marker="s", ms=2.5, color="#b8a98a")
        ax.plot([px, px], [51.6, 57.4], color="#b8a98a", lw=0.4, alpha=0.7)
    ax.plot([14, 54], [57.4, 57.4], color="#b8a98a", lw=0.4, alpha=0.6)
    ax.text(60.5, 51.2, "postes + fiação", fontsize=6.5, color=DIM)
    # cerca de mourão até a casa de Zilá e mangueira morta
    ax.plot([42, 47, 52, 55], [44, 38, 33, 30.2], color="#b8a98a", lw=0.8, ls=(0, (1, 1.5)))
    ax.text(48.5, 38.6, "cerca de mourão", fontsize=6.5, color=DIM, rotation=-48)
    ax.plot([61.8], [30.5], marker="*", ms=9, color="#9a8f78")
    ax.text(63.2, 30.6, "mangueira morta", fontsize=6.5, color=DIM)
    ax.plot([26.5], [37.6], marker="*", ms=8, color="#9a8f78")
    # trilha de tábuas da Lúcia
    ax.plot([45, 48, 50, 53], [43.5, 37, 33, 30], color=ACCENT, lw=1.6, alpha=0.45)
    ax.text(41.5, 34.5, "tábuas da Lúcia", fontsize=6.5, color=ACCENT, rotation=-60)
    # casas de pau a pique com chão de terra (seguras)
    for (hx, hy) in [(64, 64), (66, 44)]:
        ax.add_patch(Rectangle((hx, hy), 5, 4, facecolor="#7a6247", edgecolor="#c9a46a", lw=0.8))
    ax.text(66.5, 69.2, "pau a pique\n(chão de terra)", fontsize=6.3, color="#c9a46a", ha="center")
    # legenda
    ax.plot([4], [94], marker="^", ms=7, color="#e6d7a6")
    ax.text(6, 93.6, "oratório (salvar)", fontsize=7.5, color=FG)
    ax.add_patch(Rectangle((3, 89.6), 2.2, 1.6, facecolor="#5b5449", edgecolor=FG, lw=0.8))
    ax.text(6, 90, "casa com telhado (ela anda por cima)", fontsize=7.5, color=FG)
    ax.add_patch(Rectangle((3, 86.2), 2.2, 1.6, facecolor="#5b5449", edgecolor=DIM, lw=0.8, ls="--"))
    ax.text(6, 86.6, "ruína sem telhado", fontsize=7.5, color=FG)
    ax.plot([3, 5.2], [83.6, 83.6], color=ACCENT, lw=0.9, ls=(0, (2, 3)))
    ax.text(6, 83.2, "rota principal", fontsize=7.5, color=FG)
    ax.add_patch(Rectangle((3, 79.6), 2.2, 1.6, facecolor=MUD, edgecolor=FG, lw=0.6))
    ax.text(6, 80, "barro a céu aberto (ela não pisa)", fontsize=7.5, color=FG)
    ax.add_patch(Rectangle((3, 76.2), 2.2, 1.6, facecolor="#7a6247", edgecolor="#c9a46a", lw=0.8))
    ax.text(6, 76.6, "casa com chão de terra (segura)", fontsize=7.5, color=FG)

    ax.text(60, 97, "DESTERRO — leito seco da represa do Paraúna (esquemático, ~600 × 500 m)",
            fontsize=11, color=FG, ha="center")
    ax.text(118, 2, "N ↑", fontsize=9, color=DIM, ha="right")
    fig.tight_layout()
    fig.savefig(OUT / "map_desterro.png", facecolor=BG)
    plt.close(fig)


if __name__ == "__main__":
    tension_curve()
    map_desterro()
    print("ok:", sorted(p.name for p in OUT.iterdir()))

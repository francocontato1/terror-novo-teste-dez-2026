"""Converte pacotes 1K-JPG do ambientCG (CC0) em WebP leves para o jogo.
Uso: python3 tools/tex/convert_ambientcg.py <pasta_com_pastas_extraidas> public/tex
"""
import sys, os, glob
from PIL import Image

MATS = {  # nome no jogo: (asset ambientCG, tamanho cor, tamanho normal/rough)
    'mud': ('Ground054', 1024, 512),
    'mudcrack': ('Ground109', 1024, 512),
    'plaster': ('Plaster007', 1024, 512),
    'roof': ('RoofingTiles006', 1024, 512),
    'floorwood': ('Planks037A', 1024, 512),
    'planks': ('Planks040', 1024, 512),
    'rust': ('Rust009', 512, 512),
    'metal': ('Metal064', 512, 512),
    'tiles': ('Tiles139', 1024, 512),
    'stone': ('Bricks113A', 1024, 512),
    'concrete': ('Concrete034', 512, 512),
    'fabric': ('Fabric087', 512, 256),
}

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
total = 0
for name, (aid, cs, ns) in MATS.items():
    d = os.path.join(src, aid)
    def one(suffix):
        f = glob.glob(os.path.join(d, f'*_{suffix}.jpg'))
        return f[0] if f else None
    jobs = [('Color', 'c', cs, 'RGB', 80), ('NormalGL', 'n', ns, 'RGB', 85), ('Roughness', 'r', ns, 'L', 80)]
    for suf, tag, size, mode, q in jobs:
        f = one(suf)
        if not f:
            print('falta', aid, suf); continue
        im = Image.open(f).convert(mode).resize((size, size), Image.LANCZOS)
        out = os.path.join(dst, f'{name}_{tag}.webp')
        im.save(out, 'WEBP', quality=q, method=6)
        total += os.path.getsize(out)
print(f'total {total/1024:.0f} KiB')

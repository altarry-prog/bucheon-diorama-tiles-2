"""2048px 블록(b_i_j.jpg)을 512px 조각 피라미드로 자른다.
사용: python3 slice_tiles.py 블록폴더 출력폴더
출력: 출력폴더/{z}/{x}_{y}.jpg, 출력폴더/meta.json (z 가 클수록 자세함)"""
import json, os, sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
m = json.load(open(os.path.join(src, 'meta.json')))
T, B = m['tilePx'], m['blk']
nx, ny = m['nx'] * B, m['ny'] * B
zmax = 0
while (1 << zmax) < max(nx, ny):
    zmax += 1
BG = (236, 239, 243)
os.makedirs(out, exist_ok=True)

def save(im, z, x, y):
    d = os.path.join(out, str(z))
    os.makedirs(d, exist_ok=True)
    im.save(os.path.join(d, f'{x}_{y}.jpg'), quality=84)

# 가장 자세한 층
have = set()
for j in range(m['ny']):
    for i in range(m['nx']):
        f = os.path.join(src, f'b_{i}_{j}.jpg')
        if not os.path.exists(f):
            continue
        b = Image.open(f).convert('RGB')
        for v in range(B):
            for u in range(B):
                t = b.crop((u * T, v * T, (u + 1) * T, (v + 1) * T))
                x, y = i * B + u, j * B + v
                save(t, zmax, x, y)
                have.add((x, y))
# 아래 층: 네 조각을 하나로
cur = have
for z in range(zmax - 1, -1, -1):
    nxt = set()
    for (x, y) in {(a // 2, b // 2) for a, b in cur}:
        im = Image.new('RGB', (T * 2, T * 2), BG)
        for dy in (0, 1):
            for dx in (0, 1):
                k = (2 * x + dx, 2 * y + dy)
                if k in cur:
                    im.paste(Image.open(os.path.join(out, str(z + 1), f'{k[0]}_{k[1]}.jpg')), (dx * T, dy * T))
        save(im.resize((T, T), Image.LANCZOS), z, x, y)
        nxt.add((x, y))
    cur = nxt
m.update({'zmax': zmax, 'gw': nx, 'gh': ny, 'tiles': len(have)})
json.dump(m, open(os.path.join(out, 'meta.json'), 'w'), ensure_ascii=False)
print('zmax', zmax, 'tiles', len(have))

# 쪽마다 다른 공유 그림(1200x630)과 아이콘을 그린다. node src/build.mjs 다음에 돌린다.
#   python3 src/og.py            (pip install pillow fonttools)
#   python3 src/og.py --icons    public/ 의 아이콘만 다시 그린다
# 그릴 목록은 build.mjs 가 .cache/og-jobs.json 에 적어 둔다. 내용이 같은 그림은 .cache/og 에서 다시 쓴다.
import functools, hashlib, json, os, shutil, sys
from multiprocessing import Pool
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS, KEEP, OUT = os.path.join(ROOT, 'assets', 'fonts'), os.path.join(ROOT, '.cache', 'og'), os.path.join(ROOT, 'site', 'og')
W, H = 1200, 630
INK, DIM, LINE, WHITE, STEEL, BOARD, HOLE, RED, LED, SHADE = '#15191b', '#545e63', '#ccd3d5', '#ffffff', '#dfe4e5', '#1b2124', '#0c0e0f', '#d3281b', '#ffb52e', 0.86
PAPER = {'men': '#ffd94a', 'niku': '#ffa391', 'umi': '#93d5f3', 'meshi': '#ffffff', 'sake': '#badf76', 'yo': '#ffbc5a', 'cha': '#f4c0d5', 'yu': '#92e1d1'}
FILES = {'kb': 'IBMPlexSansKR-Bold.ttf', 'kr': 'IBMPlexSansKR-Regular.ttf', 'jb': 'IBMPlexSansJP-Bold.ttf'}


@functools.lru_cache(None)
def font(name, size): return ImageFont.truetype(os.path.join(FONTS, FILES[name]), size)


@functools.lru_cache(None)
def cmap(name): return frozenset(TTFont(os.path.join(FONTS, FILES[name]), lazy=True).getBestCmap())


def is_ja(ch): return '\u3000' <= ch <= '\u30ff' or '\u3400' <= ch <= '\u9fff' or '\uff00' <= ch <= '\uffef'


def runs(s, bold):
    # 한 글꼴에 한국어와 일본어가 다 있지 않아서, 글자마다 있는 글꼴을 골라 이어 붙인다
    out = []
    for ch in s:
        order = ['jb', 'kb'] if is_ja(ch) else ['kb' if bold else 'kr', 'jb']
        f = next((n for n in order if ord(ch) in cmap(n)), None)
        if not f: continue
        if out and out[-1][0] == f: out[-1][1] += ch
        else: out.append([f, ch])
    return out


def width(s, size, bold=True): return sum(font(f, size).getlength(t) for f, t in runs(s, bold))


def put(d, x, y, s, size, fill=INK, bold=True, right=False):
    # y 는 글자 밑줄 자리(baseline). right 면 x 가 오른쪽 끝이다
    if right: x -= width(s, size, bold)
    for f, t in runs(s, bold):
        d.text((x, y), t, font=font(f, size), fill=fill, anchor='ls')
        x += font(f, size).getlength(t)
    return x


def wrap(s, size, w):
    lines, cur = [], ''
    for word in s.split(' '):
        nxt = f'{cur} {word}'.strip()
        if width(nxt, size) <= w: cur = nxt; continue
        if cur: lines.append(cur)
        cur = ''
        for ch in word:
            if width(cur + ch, size) > w: lines.append(cur); cur = ch
            else: cur += ch
    return lines + [cur] if cur else lines


def fit(s, w, sizes, rows):
    # 큰 글자부터 넣어 보고, 낱말이 잘리지 않고 rows 줄에 들어가는 크기를 고른다. \n 자리에서는 꼭 줄을 바꾼다
    for size in sizes:
        lines = [ln for part in s.split('\n') for ln in wrap(part, size, w)]
        whole = all(width(word, size) <= w for word in s.replace('\n', ' ').split(' '))
        if len(lines) <= rows and whole: return size, lines
    size = sizes[-1]; lines = wrap(s.replace('\n', ' '), size, w)
    if len(lines) > rows:
        lines = lines[:rows]
        while lines[-1] and width(lines[-1] + '…', size) > w: lines[-1] = lines[-1][:-1]
        lines[-1] += '…'
    return size, lines


def dark(hex_, k=SHADE): return '#' + ''.join(f'{int(int(hex_[i:i + 2], 16) * k):02x}' for i in (1, 3, 5))


@functools.lru_cache(None)
def tile(w, h, fill, r=6, foot=0, ring=None):
    # 둥근 모서리는 네 배로 그려 줄인다. PIL 의 둥근 네모는 가장자리가 거칠다
    k, pad = 4, 8 if ring else 0
    im = Image.new('RGBA', ((w + pad * 2) * k, (h + pad * 2) * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if ring: d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), (r + 7) * k, fill=ring); d.rounded_rectangle((4 * k, 4 * k, im.width - 4 * k - 1, im.height - 4 * k - 1), (r + 3) * k, fill=BOARD)
    box = (pad * k, pad * k, (pad + w) * k - 1, (pad + h) * k - 1)
    d.rounded_rectangle(box, r * k, fill=dark(fill) if foot else fill)
    if foot: d.rounded_rectangle((box[0], box[1], box[2], box[3] - foot * k), r * k, fill=fill)
    return im.resize((w + pad * 2, h + pad * 2), Image.LANCZOS), pad


def box(im, x, y, w, h, fill, **kw):
    t, pad = tile(w, h, fill, **kw)
    im.paste(t, (x - pad, y - pad), t)


def brand(im, d, x, y, fill=INK):
    im.info['red'] = (x + 5, y + 23)
    box(im, x, y, 82, 46, RED, r=5)
    put(d, x + 11, y + 34, '食券', 30, WHITE)
    put(d, x + 98, y + 34, '식권 자판기', 32, fill)


def key(im, d, x, y, w, h, ko, ja, paper, ring=False):
    box(im, x, y, w, h, PAPER[paper], r=6, foot=9, ring=LED if ring else None)
    size, lines = fit(ko, w - 36, [44, 38, 34, 30, 26] if not ring else [60, 52, 44], 1)
    put(d, x + 18, y + 14 + int(size * 0.92), lines[0], size)
    s2, l2 = fit(ja, w - 36, [25, 22, 19], 1)
    put(d, x + 19, y + 24 + int(size * 0.92) + s2, l2[0] if l2 else '', s2)


def board(im, d, keys, lead):
    # 자판기 앞면을 오른쪽 아래가 잘린 채로 둔다
    box(im, 640, 56, 640, 640, BOARD, r=14)
    x0, y0, w, h, g = 664, 80, 250, 126, 14
    if lead and keys:
        key(im, d, x0, y0, w * 2 + g, h + 26, *keys[0], ring=True)
        keys, y0 = keys[1:], y0 + h + 26 + g + 4
    for i, k in enumerate(keys[:8]):
        x, y = x0 + (i % 2) * (w + g), y0 + (i // 2) * (h + g)
        if y < H: key(im, d, x, y, w, h, *k)


def draw(j):
    kind = j['kind']
    if kind in ('home', 'region'):
        im = Image.new('RGB', (W, H), STEEL); d = ImageDraw.Draw(im)
        brand(im, d, 60, 56)
        if kind == 'home':
            size, lines = fit(j['title'], 545, [100, 92, 84, 78, 72, 66], 2)
            y = 268
            for ln in lines: put(d, 57, y, ln, size); y += int(size * 1.24)
            size, lines = fit(j['sub'], 530, [36, 32], 2)
            y += 6
            for ln in lines: put(d, 60, y, ln, size, bold=False); y += int(size * 1.45)
        else:
            size, lines = fit(j['title'], 540, [132, 112, 96, 80, 68], 2)
            y = 160 + size
            for ln in lines: put(d, 55, y, ln, size); y += int(size * 1.12)
            y -= int(size * 1.12)
            s2, l2 = fit(j['ja'], 540, [54, 46, 38, 32], 1); y += s2 + 28; put(d, 60, y, l2[0], s2, DIM)
            y += 70; put(d, 60, y, j['sub'], 40)
            y += 50; s3, l3 = fit(j['foot'], 550, [32, 28, 25], 2)
            for ln in l3: put(d, 60, y, ln, s3, bold=False); y += int(s3 * 1.4)
        put(d, 60, 580, '출처 GenRank.com', 26, DIM, False)
        board(im, d, j['keys'], kind == 'region')
    elif kind == 'shop':
        im = Image.new('RGB', (W, H), HOLE); d = ImageDraw.Draw(im)
        x, y, w, h = 70, 44, 1060, 546
        d.rectangle((x, y, x + w, y + h - 12), fill=WHITE)
        d.rectangle((x, y, x + w, y + 84), fill=PAPER[j['paper']])
        for i in range(x, x + w, 20): d.rectangle((i, y + 82, i + 11, y + 85), fill=INK)
        n = w // 20
        for i in range(n): d.polygon([(x + i * 20, y + h - 12), (x + i * 20 + 20, y + h - 12), (x + i * 20 + 10, y + h)], fill=WHITE)
        put(d, x + 36, y + 57, '食券', 34); put(d, x + 126, y + 57, j['sub'], 38)
        two = bool(j['ja'])
        size, lines = fit(j['title'], w - 72, [100, 88, 76, 66, 58, 50, 44], 2)
        yy = y + 120 + size
        for ln in lines: put(d, x + 34, yy, ln, size); yy += int(size * 1.18)
        yy -= int(size * 1.18)
        if two: s2, l2 = fit(j['ja'], w - 72, [42, 36, 30, 26], 1); put(d, x + 37, yy + s2 + 26, l2[0], s2, DIM)
        d.rectangle((x + 36, y + h - 142, x + w - 36, y + h - 140), fill=INK)
        put(d, x + 36, y + h - 74, j['foot'], 38)
        brand(im, d, x + w - 36 - 98 - int(width('식권 자판기', 32)), y + h - 108)
    elif kind == 'dish':
        im = Image.new('RGB', (W, H), STEEL); d = ImageDraw.Draw(im)
        box(im, 52, 52, 526, 526, BOARD, r=14)
        box(im, 76, 76, 478, 478, PAPER[j['paper']], r=8, foot=20)
        size, lines = fit(j['title'], 420, [124, 108, 92, 80, 68, 58], 2)
        y = 116 + size
        for ln in lines: put(d, 104, y, ln, size); y += int(size * 1.16)
        s2, l2 = fit(j['ja'], 420, [54, 46, 38, 32], 1); put(d, 108, y - int(size * 1.16) + s2 + 34, l2[0], s2)
        brand(im, d, 640, 56)
        put(d, 640, 218, j['sub'], 42)
        y = 250
        for row in j['foot'].split('  '):
            if not row.strip(): continue
            name, n = row.rsplit(' ', 1)
            d.rectangle((640, y, 1140, y + 1), fill=INK if y == 250 else '#aab3b6')
            put(d, 640, y + 62, name, 46); put(d, 1140, y + 62, n, 40, bold=False, right=True)
            y += 92
        put(d, 640, 580, '출처 GenRank.com', 26, DIM, False)
    else:
        im = Image.new('RGB', (W, H), WHITE); d = ImageDraw.Draw(im)
        brand(im, d, 60, 56)
        put(d, 52, 290, j['title'], 150)
        size, lines = fit(j['sub'], 1080, [42, 38], 2)
        y = 368
        for ln in lines: put(d, 60, y, ln, size, bold=False); y += int(size * 1.4)
        # 답 한 편이 전등 하나. 72개씩 열한 줄
        d.rectangle((0, 420, W, H), fill=HOLE); on = set(j['at'])
        for i in range(j['all']):
            x, yy, r = 67 + (i % 72) * 15, 448 + (i // 72) * 15, 6 if i in on else 3
            d.ellipse((x - r, yy - r, x + r, yy + r), fill=LED if i in on else '#2b353b')
        put(d, W - 60, 90, '출처 GenRank.com', 26, DIM, False, right=True)
    # 색 수를 줄여 용량을 아낀다. 작은 면적의 빨강이 다른 색에 섞이면 색을 늘려 다시 줄인다
    for n in (40, 64, 96, 128, 200):
        out = im.quantize(n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        if max(abs(a - b) for a, b in zip(out.convert('RGB').getpixel(im.info['red']), im.getpixel(im.info['red']))) <= 6: break
    return out


SELF = hashlib.sha1(open(os.path.abspath(__file__), 'rb').read()).hexdigest()[:8]


def one(j):
    f = os.path.join(KEEP, hashlib.sha1((SELF + json.dumps(j, ensure_ascii=False, sort_keys=True)).encode()).hexdigest()[:20] + '.png')
    new = not os.path.exists(f)
    if new: draw(j).save(f, optimize=True)
    dst = os.path.join(OUT, j['out'] + '.png'); os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copyfile(f, dst)
    return new, os.path.getsize(f)


def icons():
    # 취출구에서 나오는 식권. 작은 크기에서는 흰 종이와 톱니만 보인다
    pub = os.path.join(ROOT, 'public'); os.makedirs(pub, exist_ok=True)
    f = TTFont(os.path.join(FONTS, FILES['jb'])); gs = f.getGlyphSet(); upm = f['head'].unitsPerEm
    pen = SVGPathPen(gs, ntos=lambda v: str(int(round(v)))); k = 236 / upm
    gs[f.getBestCmap()[ord('食')]].draw(TransformPen(pen, (k, 0, 0, -k, 138, 338)))
    teeth = ''.join(f'l{-20.5:g} {26 if i % 2 == 0 else -26}' for i in range(12))
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="{RED}"/><rect x="76" y="70" width="360" height="52" rx="14" fill="{HOLE}"/><path d="M133 96H379V404{teeth}Z" fill="#fff"/><path d="{pen.getCommands()}" fill="{INK}"/></svg>'
    open(os.path.join(pub, 'icon.svg'), 'w').write(svg)
    k = 4; im = Image.new('RGB', (512 * k, 512 * k), RED); d = ImageDraw.Draw(im)
    d.rounded_rectangle((76 * k, 70 * k, 436 * k, 122 * k), 14 * k, fill=HOLE)
    pts = [(133, 96), (379, 96), (379, 404)] + [(379 - 20.5 * (i + 1), 430 if i % 2 == 0 else 404) for i in range(12)]
    d.polygon([(x * k, y * k) for x, y in pts], fill=WHITE)
    d.text((138 * k, 338 * k), '食', font=ImageFont.truetype(os.path.join(FONTS, FILES['jb']), 236 * k), fill=INK, anchor='ls')
    for s in (180, 192, 512): im.resize((s, s), Image.LANCZOS).quantize(64, dither=Image.Dither.NONE).save(os.path.join(pub, f'icon-{s}.png'), optimize=True)
    print('public/icon.svg, icon-180.png, icon-192.png, icon-512.png')


if __name__ == '__main__':
    if '--icons' in sys.argv: icons(); sys.exit()
    os.makedirs(KEEP, exist_ok=True)
    jobs = json.load(open(os.path.join(ROOT, '.cache', 'og-jobs.json'), encoding='utf-8'))
    with Pool() as p: res = p.map(one, jobs, chunksize=16)
    used = sum(s for _, s in res)
    print(f'site/og/: {len(res)}장, 새로 그린 것 {sum(n for n, _ in res)}장, 한 장에 {used // len(res) // 1024}KB, 모두 {used // 1048576}MB')

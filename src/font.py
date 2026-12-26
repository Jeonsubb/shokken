# 사이트에 실제로 쓰인 글자만 남겨 글꼴을 줄인다. node src/build.mjs 다음에 돌린다.
#   python3 src/font.py            (pip install fonttools brotli)
# 원본: assets/fonts (IBM Plex Sans KR·JP, 갈무리11. 모두 SIL Open Font License 1.1). 고친 글꼴에는 원래 이름을 쓰지 않는다
import glob, hashlib, os, re, shutil
from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE, KEEP = os.path.join(ROOT, 'site'), os.path.join(ROOT, '.cache', 'font')
os.makedirs(KEEP, exist_ok=True); os.makedirs(os.path.join(SITE, 'fonts'), exist_ok=True)
chars = set(map(chr, range(0x20, 0x7f))) | set('·…‘’“”~‐–−＋×÷¥￥₩°©※①②③④⑤「」『』、。・ー')
for f in glob.glob(f'{SITE}/**/*.html', recursive=True) + glob.glob(f'{SITE}/data/find/*.json') + [f'{SITE}/app.js', f'{SITE}/data/regions.json', f'{SITE}/data/calendar.json']:
    chars |= set(open(f, encoding='utf-8').read())
ko = {c for c in chars if not ('\u3040' <= c <= '\u30ff' or '\u3400' <= c <= '\u9fff' or c < ' ')}
app = open(f'{SITE}/app.js', encoding='utf-8').read()
led = set(app) | set('食券をお求めください売切') | {c for c in ko if c < '\u2000'}
for f in ('index.html', 'facts/index.html'):  # 전등판의 글자
    led |= set(''.join(re.findall(r'&quot;led&quot;:&quot;(.*?)&quot;', open(f'{SITE}/{f}', encoding='utf-8').read())))
led = {c for c in led if not c < ' '}

def make(src, out, family, style, keep):
    key = hashlib.sha1((src + family + style + ''.join(sorted(keep))).encode()).hexdigest()[:16]
    cached = os.path.join(KEEP, f'{out}-{key}.woff2')
    if not os.path.exists(cached):
        o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'calt', 'tnum', 'ccmp', 'locl', 'mark']; o.name_IDs = [0, 13, 14]; o.notdef_outline = True
        font = subset.load_font(os.path.join(ROOT, 'assets', 'fonts', src), o)
        s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in keep]); s.subset(font)
        for i, v in {1: family, 2: style, 4: f'{family} {style}', 6: f'{family}-{style}'.replace(' ', '')}.items(): font['name'].setName(v, i, 3, 1, 0x409)
        subset.save_font(font, cached, o)
    shutil.copy(cached, os.path.join(SITE, 'fonts', f'{out}.woff2'))
    print(f'fonts/{out}.woff2 글자 {len(keep)}개 {os.path.getsize(cached) // 1024}KB')

make('IBMPlexSansKR-Regular.ttf', 'sans-regular', 'Shokken Sans', 'Regular', ko)
make('IBMPlexSansKR-Bold.ttf', 'sans-bold', 'Shokken Sans', 'Bold', ko)
make('Galmuri11.ttf', 'dot', 'Shokken Dot', 'Regular', led)

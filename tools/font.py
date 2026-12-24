# 화면에 쓰는 글자만 담은 글꼴 만들기: python3 -I tools/font.py <전체 Jua-Regular.ttf>
# 필요한 것: pip install fonttools brotli. 전체 글꼴은 https://github.com/google/fonts/tree/main/ofl/jua (SIL OFL 1.1)
import glob, os, re, subprocess, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = os.path.join(root, 'public/assets/jua.woff2')
from fontTools.ttLib import TTFont
have = set(TTFont(out).getBestCmap()); full = set(TTFont(sys.argv[1]).getBestCmap())
used = {ord(ch) for f in glob.glob(root + '/src/**/*.ts', recursive=True) for ch in re.sub(r'//.*|/\*.*?\*/', '', open(f, encoding='utf8').read())}
want = (used & full) | have; add = sorted(want - have)
print('새 글자:', ''.join(map(chr, add)) or '없음')
if add: subprocess.run([sys.executable, '-m', 'fontTools.subset', sys.argv[1], '--unicodes=' + ','.join(f'{c:X}' for c in sorted(want)), '--flavor=woff2', '--layout-features=*', '--output-file=' + out], check=True); print(os.path.getsize(out), '바이트')

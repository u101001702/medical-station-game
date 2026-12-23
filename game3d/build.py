#!/usr/bin/env python3
"""由 2D 版 ../game/index.html 產生 3D 版 index.html。

規則、模擬、存檔全部沿用 2D 版，這裡一行都不改，只在最後加掛 3D 顯示層。
2D 版改過之後重跑：      python3 build.py
只檢查有沒有同步：        python3 build.py --check
重新轉換 three.js：       python3 build.py --three <three.module.min.js>
"""
import re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / 'game' / 'index.html'
OUT = HERE / 'index.html'
JS = ['three.iife.js', 'kit.js', 'maps.js', 'tent.js', 'world.js', 'amb.js', 'people.js', 'fx.js', 'sound.js', 'view.js', 'intro.js']


def make():
    s = SRC.read_text(encoding='utf-8')
    title = '<title>急救站佈局挑戰</title>'
    assert s.count(title) == 1, '找不到標題，2D 版結構可能改過'
    s = s.replace(title, '<title>急救站佈局挑戰 3D</title>\n<link rel="stylesheet" href="view3d.css">')
    mark = '<!-- 流量統計 GoatCounter'
    assert s.count(mark) == 1, '找不到流量統計標記，2D 版結構可能改過'
    tags = '\n'.join(f'<script src="js/{f}"></script>' for f in JS)
    return s.replace(mark, f'<!-- 3D 顯示層（由 build.py 加入；規則與 2D 版相同） -->\n{tags}\n\n{mark}')


def convert_three(path):
    """ES module 轉成一般 script，雙擊檔案（file://）、沒網路時也能開。"""
    s = Path(path).read_text(encoding='utf-8')
    m = re.search(r'export\{([^{}]*)\};?\s*$', s)
    assert m, '找不到 export 區段'
    pairs = [p.strip().split(' as ') for p in m.group(1).split(',')]
    body = ','.join(f'{p[-1]}:{p[0]}' for p in pairs)
    lic = s[:s.index('*/') + 2]
    (HERE / 'js' / 'three.iife.js').write_text(
        f'{lic}\nwindow.THREE=(()=>{{{s[s.index("*/") + 2:m.start()]}\nreturn{{{body}}}}})();\n', encoding='utf-8')
    print(f'three.js 轉換完成，{len(pairs)} 個項目')


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['--three']:
        convert_three(a[1])
    elif a[:1] == ['--check']:
        same = OUT.exists() and OUT.read_text(encoding='utf-8') == make()
        print('已同步' if same else '3D 版落後 2D 版，請重跑 python3 build.py')
        sys.exit(0 if same else 1)
    else:
        OUT.write_text(make(), encoding='utf-8')
        print('已產生', OUT)

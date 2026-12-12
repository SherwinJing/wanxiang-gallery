"""运行 py -3 打包万相.py，将上级目录的万相回旋 打包为离线页面。"""
import base64
import gzip
import re
import subprocess
from pathlib import Path

room = Path(__file__).resolve().parents[1]
repo = room.parent
output = room / '游戏资源' / '万相回旋.html'
revision = subprocess.check_output(['git', '-C', repo, 'log', '-1', '--format=%H', '--', 'index.html', 'roam-rabbit.js', '*.bin', 'rabbit-coat.jpg'], text=True).strip()
html = (repo / 'index.html').read_text(encoding='utf-8')
js = (repo / 'roam-rabbit.js').read_text(encoding='utf-8')
tag = '<script defer src="./roam-rabbit.js"></script>'
loop = 'function loop(now){'
if html.count(tag) != 1 or js.count(loop) != 1 or '</script' in js.lower():
    raise ValueError('万相入口或主循环已变更，请检查衔接位置。')

# 保留原加载器拼接、解压的顺序，连同外廊、壁画和兔子一并内嵌。
names = re.findall(r"""['"](?:\./)?([\w-]+\.(?:bin|jpg))['"]""", js)
parts = {name: (repo / name).read_bytes() for name in names}
if len(parts) != len(names) or set(parts) != {p.name for p in repo.glob('*.bin')} | {'rabbit-coat.jpg'}:
    raise ValueError('模型分片与原加载器不一致。')
for prefix in ('model-', 'roam-zone-', 'lively-corridor'):
    data = b''.join(chunk for name, chunk in parts.items() if name.startswith(prefix))
    if prefix != 'roam-zone-':
        data = gzip.decompress(data)
    if data[:4] != b'glTF' or int.from_bytes(data[8:12], 'little') != len(data):
        raise ValueError(f'{prefix} 模型不完整。')

read_inline = """async function fetchBytes(url){
 const raw=atob(document.getElementById(url.slice(2)).textContent);
 const bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes.buffer;
}
"""
js = js[:js.index('async function fetchBytes(url)')] + read_inline + js[js.index('async function models()'):]
js = js.replace(loop, loop + '\n if(window.gallerySleeping){last=now;requestAnimationFrame(loop);return;}')

# 只改离线副本。跳跃图标亮起时，原地起跳就能通过。
def adapt(old, new):
    global js
    if js.count(old) != 1:
        raise ValueError(f'万相源码已变更，找不到唯一接入点 {old}')
    js = js.replace(old, new)

# 漩涡外沿在 z=-6.19。让人停在外沿前，避免按住前进穿过网格后看见背墙。
adapt('z>=-6.84 && Math.abs(x)', 'z>=-5.32 && Math.abs(x)')
adapt('const inside=p.z>=-6.84&&p.z<-6.23&&Math.abs(p.x)<1.12&&p.y>.24;',
      'const atPortal=p.z>=-5.32&&p.z<-4.92&&Math.abs(p.x)<1.43-BODY;const inside=atPortal&&p.y>.24;')
adapt('notice.hidden=!(p.z< -5.6 && Math.abs(p.x)<1.25);', 'notice.hidden=!atPortal;')

# 首帧加载时也不显示文字。保留原控件 ID，由衔接脚本设置图标和无障碍名称。
head, body = html.split('<body>')
body = re.sub(r'(?<=>)[^<]+(?=<)', '', body)
body = re.sub(r'<div id="(grab-hint|notice)" hidden></div>', r'<button id="\1" hidden></button>', body)
html = head + '<body>' + body
adapt("grabHint.textContent=ride?'触角回旋':touch?'点击抓住触角':'E 或点击 · 抓住触角';", '')
adapt('grabHint.hidden=!(canGrab()||ride);', 'grabHint.hidden=!canGrab();')
scripts = [f'<!-- https://github.com/SherwinJing/wanxiang-gallery/tree/{revision} · 离线分片与暂停适配 -->']
for name, chunk in parts.items():
    payload = base64.b64encode(chunk).decode('ascii')
    scripts.append(f'<script type="application/octet-stream" id="{name}">{payload}</script>')
scripts.append(f'<script>\n{js}\n</script>')
bridge = (room / '源文件' / '万相衔接.js').read_text(encoding='utf-8')
scripts.append(f'<script>\n{bridge}\n</script>')
output.write_bytes(html.replace(tag, '\n'.join(scripts)).encode('utf-8'))
print(f'{revision} · {len(parts)} 片 · {output.name} {output.stat().st_size} 字节')

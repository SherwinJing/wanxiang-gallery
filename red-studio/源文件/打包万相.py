"""运行 py -3 打包万相.py，将上级目录的万相回旋打包为离线页面。"""
import base64
import gzip
import re
from pathlib import Path

room = Path(__file__).resolve().parents[1]
repo = room.parent
output = room / '游戏资源' / '万相回旋.html'
html = (repo / 'gallery.html').read_text(encoding='utf-8')
js = (repo / 'roam-rabbit.js').read_text(encoding='utf-8')
bridge = (room / '源文件' / '万相衔接.js').read_text(encoding='utf-8')
portal = (room / '源文件' / '花心出口.js').read_text(encoding='utf-8')
music = (repo / 'between-vessels' / 'music.js').read_text(encoding='utf-8')
music_tag = '<script defer src="./between-vessels/music.js"></script>'
portal_tag = '<script defer src="./red-studio/源文件/花心出口.js" data-vessels="./between-vessels/index.html"></script>'
tag = '<script defer src="./roam-rabbit.js"></script>'
bridge_tag = '<script defer src="./red-studio/源文件/万相衔接.js"></script>'
if any(html.count(t) != 1 for t in (tag, bridge_tag, portal_tag, music_tag)) or '</script' in (js + bridge + portal + music).lower():
    raise ValueError('万相入口已变更，请检查衔接位置。')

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

scripts = ['<!-- https://github.com/SherwinJing/wanxiang-gallery · 离线版 -->']
for name, chunk in parts.items():
    payload = base64.b64encode(chunk).decode('ascii')
    scripts.append(f'<script type="application/octet-stream" id="{name}">{payload}</script>')
scripts.append(f'<script>\n{js}\n</script>')
html = html.replace(tag, '\n'.join(scripts)).replace(bridge_tag, f'<script>\n{bridge}\n</script>')
html = html.replace(portal_tag, f'<script data-vessels="../../between-vessels/index.html">\n{portal}\n</script>')
html = html.replace(music_tag, f'<script data-root="../../between-vessels/music.js">\n{music}\n</script>')
output.write_bytes(html.encode('utf-8'))
print(f'{len(parts)} 片 · {output.name} {output.stat().st_size} 字节')

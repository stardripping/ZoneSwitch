from pathlib import Path
Path('out').mkdir(exist_ok=True)
root=Path('src')
s=(root/'index.tmpl').read_text(encoding='utf-8')
for key,name in [('THEME','theme.js'),('CLOCK','time.js'),('SCENES','scenes.js'),('APP','app.js'),('CSS','style.css')]:
    s=s.replace('@@'+key+'@@',(root/name).read_text(encoding='utf-8'))
assert '@@' not in s
(root/'app/src/main/assets/index.html').write_text(s,encoding='utf-8')
Path('out/双城时间.html').write_text(s,encoding='utf-8')

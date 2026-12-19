from pathlib import Path
import base64, json
root = Path(__file__).resolve().parent.parent
f = root / 'fley'
def data(path, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode()
css = (f/'styles.css').read_text().replace('__FONT__', data(root/'assets/brand/RoundoCyr-Regular.woff2','font/woff2').split(',',1)[1]).replace('__HERO__',data(root/'assets/fley-hero.jpg','image/jpeg').split(',',1)[1])
avatars = {p.stem:data(p,'image/jpeg') for p in (root/'assets/photos/avatars').glob('*.jpg')}
assets = 'const AVATARS='+json.dumps(avatars,ensure_ascii=False)+';\nconst DUB_IMAGE='+json.dumps(data(root/'assets/photos/nominees/game-of-year/game-5.jpg','image/jpeg'))+';\n'
html = (f/'template.html').read_text().replace('__CSS__',css).replace('__DATA__',assets+(f/'data.js').read_text()).replace('__APP__',(f/'app.js').read_text())
(root/'index.html').write_text(html)
print('Built index.html:',len(html),'characters')

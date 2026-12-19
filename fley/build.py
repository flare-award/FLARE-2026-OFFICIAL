from pathlib import Path
import base64, json, urllib.parse
root = Path(__file__).resolve().parent.parent
f = root / 'fley'
def data(path, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode()
css = (f/'styles.css').read_text().replace('__AKIRA_FONT__', data(root/'assets/brand/ArchivoBlack-Regular.woff2','font/woff2').split(',',1)[1]).replace('__FONT__', data(root/'assets/brand/RoundoCyr-Regular.woff2','font/woff2').split(',',1)[1]).replace('__HERO__',data(root/'assets/fley-hero.jpg','image/jpeg').split(',',1)[1])
avatars = {p.stem:data(p,'image/jpeg') for p in (root/'assets/photos/avatars').glob('*.jpg')}
icons = ['crown','gamepad','layers','crosshair','soccer-ball','crossed-swords','laughing','sparkles','star','fire-flame','heart','user-group','prohibit','microphone-fley',None,'shield-fley','film-01','camera-fley','music-fley']
icon_data = {str(i+1):data(root/'assets/icons/nominations'/f'{name}.svg','image/svg+xml') for i,name in enumerate(icons) if name}
extra_images = {"Турнир 2v2 NJDC-2026":'event-of-year/event-4.jpg', "Взорвали дом Awal’a":'clip-of-year/clip-7.jpg'}
extra_images = {name:data(root/'assets/photos/nominees'/path,'image/jpeg') for name,path in extra_images.items()}
assets = 'const ICONS='+json.dumps(icon_data)+';\nconst EXTRA_IMAGES='+json.dumps(extra_images,ensure_ascii=False)+';\nconst AVATARS='+json.dumps(avatars,ensure_ascii=False)+';\nconst DUB_IMAGE='+json.dumps(data(root/'assets/photos/nominees/game-of-year/game-5.jpg','image/jpeg'))+';\n'
favicon = urllib.parse.quote('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="%231d38c2"/><text x="22" y="78" font-family="Arial,sans-serif" font-style="italic" font-weight="900" font-size="82" fill="white">F</text><circle cx="78" cy="72" r="7" fill="%23d7ff39"/></svg>'.replace('%23','#'), safe='')
html = (f/'template.html').read_text().replace('__FAVICON__',favicon).replace('__CSS__',css).replace('__DATA__',assets+(f/'data.js').read_text()).replace('__APP__',(f/'app.js').read_text())
(root/'index.html').write_text(html)
print('Built index.html:',len(html),'characters')

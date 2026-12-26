# Genera alberclima.html (un sol fitxer) a partir dels mòduls.
import base64, hashlib, pathlib, re, sys
r = lambda f: pathlib.Path(f).read_text(encoding='utf-8')
js = '\n'.join(r(f) for f in ['config.js', 'core.js', 'pdf.js', 'i18n.js', 'store.js', 'sync.js', 'app.js'])
js = js.replace("const ICON = 'icons/192.png';", "const ICON = 'data:image/png;base64," + base64.b64encode(pathlib.Path('icons/192.png').read_bytes()).decode() + "';")
assert '</script' not in js.lower()
js = '\n' + js + '\n'
h = base64.b64encode(hashlib.sha256(js.encode()).digest()).decode()
icon = 'data:image/png;base64,' + base64.b64encode(pathlib.Path('icons/192.png').read_bytes()).decode()
html = r('index.html')
html = html.replace("default-src 'self'; img-src 'self' data: blob:;", f"default-src 'none'; script-src 'sha256-{h}'; style-src 'unsafe-inline'; img-src data: blob:;")
html = re.sub(r'<link rel="(manifest|apple-touch-icon)"[^>]*>\n', '', html)
html = html.replace('href="icons/192.png"', f'href="{icon}"')
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + r('style.css') + '</style>')
html = html.replace('<script src="pwa.js"></script>\n', '')
html = re.sub(r'(<script src="[^"]+"></script>\n)+', lambda m: '<script>' + js + '</script>\n', html)
pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '../alberclima.html').write_text(html, encoding='utf-8', newline='\n')

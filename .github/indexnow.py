"""Avisa a IndexNow (Bing, y con eso ChatGPT y Copilot) de las paginas que
cambiaron en un push. Lo llama el workflow despues de cada push y espera a que
GitHub Pages publique la version nueva antes de avisar.

Uso: python3 .github/indexnow.py <landing|blog> [sha_anterior] [--dry-run]
"""
import email.utils
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

KEY = '52228c04413911c45ee983da854c55ef'
SITES = {
    'landing': 'https://vonoaweb.com',
    'blog': 'https://blog.vonoaweb.com',
}


def git(*args):
    return subprocess.run(['git', *args], capture_output=True, text=True, check=True).stdout


def changed_files(before):
    """Archivos agregados o modificados desde `before` (o en el ultimo commit)."""
    valid = before and set(before) != {'0'}
    if valid:
        try:
            git('cat-file', '-e', before + '^{commit}')
        except subprocess.CalledProcessError:
            valid = False
    rng = f'{before}..HEAD' if valid else 'HEAD~1..HEAD'
    out = git('diff', '--name-only', '--diff-filter=AM', rng)
    return [f for f in out.splitlines() if f]


def landing_urls(files, base):
    urls = []
    for f in files:
        if not f.endswith('.html') or f.startswith('qr/') or not os.path.exists(f):
            continue
        with open(f, encoding='utf-8') as fh:
            if re.search(r'<meta name="robots" content="[^"]*noindex', fh.read()):
                continue  # gracias, 404, paginas viejas que redirigen
        path = '/' + f
        if path.endswith('/index.html'):
            path = path[:-len('index.html')]
        urls.append(base + path)
    return urls


def post_url(md, base):
    with open(md, encoding='utf-8') as fh:
        m = re.search(r'^slug:\s*"?([^"\n]+)"?', fh.read(), re.M)
    slug = m.group(1).strip() if m else os.path.basename(md)[:-3]
    return f'{base}/posts/{slug}/'


def blog_urls(files, base):
    posts_dir = 'content/posts'
    post_files = [f for f in files if f.startswith(posts_dir + '/') and f.endswith('.md')]
    # Si cambio el diseno o la configuracion, cambian todas las paginas
    template_change = any(f.startswith(('layouts/', 'static/css/')) or f == 'hugo.toml' for f in files)
    if template_change:
        post_files = [os.path.join(posts_dir, f) for f in sorted(os.listdir(posts_dir)) if f.endswith('.md')]
    urls = [post_url(f, base) for f in post_files if os.path.exists(f)]
    if urls:
        urls.insert(0, base + '/')
    return urls


def pushed_at():
    """Hora del push, tomada del evento de GitHub Actions (None fuera de Actions)."""
    path = os.environ.get('GITHUB_EVENT_PATH')
    if not path or not os.path.exists(path):
        return None
    with open(path, encoding='utf-8') as fh:
        ts = json.load(fh).get('repository', {}).get('pushed_at')
    if isinstance(ts, (int, float)):
        return datetime.fromtimestamp(ts, timezone.utc)
    if isinstance(ts, str):
        return datetime.fromisoformat(ts.replace('Z', '+00:00'))
    return None


def live_since(url, since):
    """True si la URL ya responde 200 y su Last-Modified es posterior a `since`.
    GitHub Pages les pone a los archivos la hora en que los compila, que
    siempre es posterior al push."""
    req = urllib.request.Request(f'{url}?indexnow={int(time.time())}', method='HEAD',
                                 headers={'User-Agent': 'vonoaweb-indexnow'})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            lm = r.headers.get('Last-Modified')
    except Exception:
        return False  # 404 (pagina nueva aun no publicada), 5xx o sin red
    if not lm:
        return True  # sin fecha no se puede comparar: basta con que exista
    modified = email.utils.parsedate_to_datetime(lm)
    if modified.tzinfo is None:
        modified = modified.replace(tzinfo=timezone.utc)
    return modified >= since


def wait_until_live(urls, since, limit=None, every=20):
    """El 10-dic-2026 GitHub Pages tardo 10 minutos en publicar y el aviso salio
    antes de que existiera la pagina nueva. Antes de avisar, se espera a que
    cada URL ya muestre la version nueva; si en `limit` segundos no pasa, se
    avisa de todos modos."""
    if limit is None:
        limit = int(os.environ.get('INDEXNOW_WAIT_MAX', 1200))
    t0 = time.monotonic()
    pending = list(urls)
    while True:
        pending = [u for u in pending if not live_since(u, since)]
        waited = int(time.monotonic() - t0)
        if not pending:
            print(f'Publicado: las {len(urls)} URL(s) ya muestran la version nueva ({waited} s).')
            return True
        if waited >= limit:
            print(f'::warning::Tras {waited} s, {len(pending)} URL(s) aun no muestran la version nueva; se avisa de todos modos.')
            return False
        print(f'Esperando a GitHub Pages ({waited} s): faltan {len(pending)} URL(s).')
        time.sleep(every)


def main():
    site = sys.argv[1]
    before = next((a for a in sys.argv[2:] if not a.startswith('--')), '')
    dry = '--dry-run' in sys.argv
    base = SITES[site]
    files = changed_files(before)
    urls = landing_urls(files, base) if site == 'landing' else blog_urls(files, base)
    if not urls:
        print('Sin paginas nuevas o modificadas: no se avisa a IndexNow.')
        return
    payload = {
        'host': base.split('//')[1],
        'key': KEY,
        'keyLocation': f'{base}/{KEY}.txt',
        'urlList': urls[:10000],
    }
    print(f'{len(urls)} URL(s):', *urls, sep='\n  ')
    since = pushed_at()
    if since and not dry:
        wait_until_live(urls, since - timedelta(seconds=60))
    if dry:
        print(json.dumps(payload, indent=2))
        return
    req = urllib.request.Request(
        'https://api.indexnow.org/indexnow',
        data=json.dumps(payload).encode(),
        headers={'Content-Type': 'application/json; charset=utf-8'},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print('IndexNow respondio', r.status)
    except urllib.error.HTTPError as e:
        # 200 y 202 son exito; cualquier otra cosa se reporta pero no tumba el deploy
        print(f'::warning::IndexNow respondio {e.code}: {e.read()[:300]!r}')
    except urllib.error.URLError as e:
        print(f'::warning::No se pudo contactar a IndexNow: {e.reason}')


if __name__ == '__main__':
    main()

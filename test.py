from playwright.sync_api import sync_playwright
from pathlib import Path
import json
with sync_playwright() as w:
    b=w.chromium.launch(args=['--no-sandbox'])
    p=b.new_page(viewport=dict(width=1320,height=900),device_scale_factor=1.25)
    p.on('pageerror',lambda exc:print(exc))
    p.goto(Path('index.html').resolve().as_uri())
    results=p.evaluate('qs.map(q=>({q,...ask(q)}))')
    Path('results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
    for x in results:print(x['answer'],[(r['page'],r['id']) for r in x['refs'][:3]])
    p.fill('input',results[5]['q']);p.click('form button')
    p.screenshot(path='问答页面.png',full_page=True)
    b.close()

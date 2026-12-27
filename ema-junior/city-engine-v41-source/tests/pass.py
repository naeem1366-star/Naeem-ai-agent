"""Disposable demo only: use a blank, in-memory server for an acceptance run."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
URL=os.getenv('IMA_TEST_ORIGIN','http://127.0.0.1:5180/')
OUT=Path(os.getenv('IMA_SHOTS','data/browser-shots'))
OUT.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader'],proxy={'server':os.environ['http_proxy'],'bypass':'localhost,127.0.0.1'} if os.getenv('http_proxy') else None)
    q=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    q.set_default_timeout(55000)
    errors=[]
    q.on('pageerror',lambda e: errors.append(str(e)))
    q.add_init_script('''Object.defineProperty(window,'devicePixelRatio',{value:.66}); localStorage.setItem('ima.controls.4',JSON.stringify({render:'light',weather:'clear',clock:'day'}))''')
    def tap(s):q.locator(s).first.tap()
    def txt(s):q.get_by_text(s,exact=True).first.tap()
    def snap(n):
        q.wait_for_timeout(450)
        q.screenshot(path=str(OUT/(n+'.png')),timeout=80000)
        a=q.locator('#popup').evaluate('d=>[d.scrollWidth,d.clientWidth]');assert a[0]<=a[1]+1,a
        print('checked:',n,a,flush=True)
    def enter(k):tap('#pass');tap('[data-page='+k+']')
    def hub():txt('خانهٔ من و شهر')
    q.goto(URL);q.wait_for_selector('#credits:not(:empty)');tap('#pass');q.wait_for_selector('.passGrid');snap('start');tap('[data-page=daily]');snap('daily');tap('.lifeBox .soft');tap('.life .cta');q.wait_for_selector('text=تمرین مهمان');hub();tap('[data-page=bank]');txt('پس‌انداز');expect(q.locator('#credits')).to_have_text('۷۰',timeout=20000);snap('bank');hub();tap('[data-page=home]');txt('یاس');q.wait_for_selector('.room3d canvas');snap('room');hub();tap('[data-page=shop]');tap('.supply .soft');txt('تأیید می‌کنم');expect(q.locator('#credits')).not_to_have_text('۷۰',timeout=20000);snap('shop');hub();tap('[data-page=estate]');txt('سند');txt('خرید ملک');txt('تأیید می‌کنم');q.wait_for_selector('text=قیمت پیشنهادی');snap('deed');hub();tap('[data-page=team]');txt('کاشت');txt('تأیید می‌کنم');q.wait_for_selector('text=امروز یک بذر کاشتی');snap('team');hub();tap('[data-page=orders]');txt('سفارش می‌دهم');txt('تأیید می‌کنم');q.wait_for_selector('text=لغو');snap('order');txt('لغو');q.wait_for_selector('text=سفارش می‌دهم');hub();tap('[data-page=progress]');snap('progress');hub();tap('[data-page=guide]');txt('قدم بعد');q.wait_for_selector('text=زمین تو');snap('guide');tap('#close')
    enter('places');tap('[data-site=bank]');q.wait_for_selector('#popup',state='hidden');expect(q.locator('#interact span')).to_have_text('ورود',timeout=16000);tap('#interact');q.wait_for_selector('#popup[open] .passHero');expect(q.locator('#topic')).to_have_text('بانک سپیدار');print('bank doorway opens by touch',flush=True);tap('#close');enter('places');tap('[data-site=lab]');tap('#interact');tap('.lifeBox .cta');q.wait_for_selector('#shift');snap('target');tap('#shift');snap('mission');tap('#close');q.set_viewport_size(dict(width=882,height=476));snap('job');assert not errors,errors
    browser.close();print('PASS: emulated mobile city pass on a disposable demo')

"""Extended mobile control checks; only use a disposable guest server."""
import os
from playwright.sync_api import sync_playwright

url = os.getenv('IMA_TEST_ORIGIN', 'http://127.0.0.1:5180/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    errors=[]
    page.on('pageerror',lambda msg:errors.append(str(msg)))
    page.set_default_timeout(50000)
    page.add_init_script('''Object.defineProperty(window,'devicePixelRatio',{value:0.5});
        localStorage.setItem('ima.controls.4', JSON.stringify({render:'light', weather:'clear', clock:'day'}));''')
    c=page.context.new_cdp_session(page)
    def origin(sel):
        r=page.locator(sel).bounding_box()
        return (r['x']+r['width']/2, r['y']+r['height']/2)
    def send(kind,*pairs):
        c.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':[dict(id=i+1,x=x,y=y) for i,(x,y) in enumerate(pairs)]})
    def track(label,check):
        with page.expect_request(lambda r:r.url.endswith('/v1/sync') and check(r.post_data_json['pos']),timeout=18000) as r:
            page.wait_for_timeout(20)
        p=r.value.post_data_json['pos']
        print(label,p,flush=True)
        return p
    page.goto(url);page.wait_for_selector('#stick')
    x,y=origin('#stick')
    page.tap('#drive')
    send('Start',(x,y+40))
    first=track('Car reverse',lambda p:p['car'] and p['speed']< -0.3)
    send('Move',(x+26,y+35))
    turned=track('Car steering',lambda p:p['speed']<0 and abs(p['a']-first['a'])>.15)
    send('Start',(x+26,y+35),origin('#jump'))
    track('Car braking',lambda p:p['car'] and p['speed']==0)
    send('End');page.tap('#drive');page.tap('#radar');page.tap('[data-landmark="0"]')
    send('Start',(x,y+36));track('Before blur',lambda p:p['speed']>0)
    page.evaluate('window.dispatchEvent(new Event("blur"))');track('After blur',lambda p:p['speed']==0)
    send('End');send('Start',(x,y+36));track('Before menu',lambda p:p['speed']>0)
    page.evaluate('document.getElementById("settings").click()')
    page.wait_for_selector('#set-layout');send('End');page.tap('#close')
    track('After menu',lambda p:p['speed']==0)
    page.add_init_script('Object.defineProperty(window,"PointerEvent",{value:undefined,configurable:true})')
    page.reload();page.wait_for_selector('#stick')
    send('Start',(x,y));send('Move',(x-42,y));track('Touch-only fallback',lambda p:p['speed']>0 and p['x']<0)
    send('Cancel');track('Fallback cancel',lambda p:p['speed']==0)
    assert not errors,errors
    browser.close()
    print('PASS: Chromium emulation, not an Android device')

"""Optional E2E test. Run against a disposable demo server, NOT the production entry point."""
import os
from playwright.sync_api import sync_playwright

url = os.getenv('IMA_TEST_ORIGIN', 'http://127.0.0.1:5180/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':390, 'height':844}, is_mobile=True, has_touch=True)
    page.set_default_timeout(45000)
    errors = []
    page.on('pageerror', lambda msg: errors.append(str(msg)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type=='error' else None)
    # Lower only GL pixel density on the software renderer. Pointer values remain in CSS pixels.
    page.add_init_script('''Object.defineProperty(window,'devicePixelRatio',{value:0.50});
        localStorage.setItem('ima.controls.4',JSON.stringify({render:'light',weather:'clear',clock:'day'}));''')
    page.goto(url)
    page.wait_for_selector('#splash', state='hidden')
    page.wait_for_selector('#stick')
    client = page.context.new_cdp_session(page)

    def center(selector):
        box=page.locator(selector).bounding_box()
        return box['x']+box['width']/2, box['y']+box['height']/2

    def touch(event, fingers):
        points=[dict(id=i,x=x,y=y) for i,x,y in fingers]
        client.send('Input.dispatchTouchEvent',{'type':'touch'+event,'touchPoints':points})

    def sample(label, accept=lambda p:True):
        # Observe a fresh network position, not a stale sample captured before release.
        with page.expect_request(lambda r:r.url.endswith('/v1/sync') and accept(r.post_data_json['pos']),timeout=14000) as request:
            page.wait_for_timeout(5)
        pos=request.value.post_data_json['pos']
        print(label,pos,flush=True)
        return pos

    x,y=center('#stick')
    initial=sample('Stationary')
    touch('Start',[(1,x,y)])
    touch('Move',[(1,x,y-45)])
    first=sample('Forward',lambda p:p['speed']>0)
    second=sample('Holding')
    assert second['z'] < first['z'] < initial['z']
    touch('Move',[(1,x+46,y)])
    right=sample('Right',lambda p:p['x']>first['x']+.1)
    touch('Start',[(1,x+46,y),(2,*center('#run'))])
    run=sample('Running',lambda p:p['speed']>5)
    touch('Start',[(1,x+46,y),(2,*center('#run')),(3,190,292)])
    touch('Move',[(1,x+46,y),(2,*center('#run')),(3,271,292)])
    camera=sample('Third finger',lambda p: abs(p['a']-run['a'])>.1)
    assert camera['speed']>5
    touch('End',[])
    assert not page.locator('#stick').evaluate('n=>n.classList.contains("held")')
    stop=sample('Released')
    after=sample('Still')
    assert stop['speed']==after['speed']==0 and (stop['x'],stop['z'])==(after['x'],after['z'])
    touch('Start',[(1,x-42,y)])
    sample('Reverse',lambda p:p['speed']>0)
    touch('Cancel',[])
    assert sample('Cancel')['speed']==0
    page.tap('#radar')
    page.tap('[data-landmark="0"]')
    page.tap('#drive')
    assert sample('Car')['car']
    page.tap('#drive')
    assert not sample('Walk')['car']
    page.tap('#settings')
    page.select_option('#set-layout','right')
    page.tap('#close')
    assert center('#stick')[0]>200
    page.set_viewport_size({'width':844,'height':390})
    page.wait_for_timeout(700)
    x,y=center('#stick')
    touch('Start',[(1,x,y+38)])
    sample('Rotated',lambda p:p['speed']>0)
    touch('End',[])
    assert sample('Rotated release')['speed']==0
    page.tap('#buildTab')
    page.wait_for_selector('#builder')
    page.fill('#prompt','سه ستاره با یک سیبل بساز')
    page.tap('#plan')
    page.wait_for_selector('#commit')
    page.tap('#commit')
    page.wait_for_selector('#undo:enabled')
    page.tap('#walkTab')
    page.wait_for_selector('#raceBot')
    page.tap('#raceBot')
    page.wait_for_selector('#quest')
    print('Rival',page.inner_text('#quest'))
    assert not errors,errors
    browser.close()
    print('PASS: Chromium touch emulation, not a physical device test')

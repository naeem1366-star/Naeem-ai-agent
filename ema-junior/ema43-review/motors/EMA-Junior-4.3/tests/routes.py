"""Optional disposable-server UI checks for all nine itineraries and touch targets."""
from playwright.sync_api import sync_playwright
import os
url=os.getenv('IMA_TEST_ORIGIN','http://127.0.0.1:5180/')
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']);q=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);q.set_default_timeout(40000)
 q.add_init_script('''Object.defineProperty(window,'devicePixelRatio',{value:0.55});if(!localStorage.getItem('ima.controls.4'))localStorage.setItem('ima.controls.4',JSON.stringify({render:'light',weather:'clear',clock:'day'}))''')
 errors=[];q.on('pageerror',lambda s:(errors.append(str(s)),print(s)));q.on('console',lambda s:errors.append(s.text[:500]) if s.type=='error' else None)
 q.goto(url);q.wait_for_selector('#splash',state='hidden');q.wait_for_timeout(550)
 q.tap('#interact');q.wait_for_function("document.querySelector('#stampCount').textContent.startsWith('۱ ')");q.reload();q.wait_for_selector('#stick');q.wait_for_function("document.querySelector('#stampCount').textContent.startsWith('۱ ')");print('travel book persisted in session');
 q.tap('#settings');q.select_option('#set-diagnostic','on');q.select_option('#set-weather','rain');q.select_option('#set-layout','soloR');q.tap('#close');q.wait_for_timeout(1250);print('diagnostic',q.inner_text('#diagnostic'))
 for k in [1,3,0,2,4,6,7,8,5]:
  q.tap('#journey');q.tap(f'[data-trail="{k}"]');q.wait_for_selector('#routeHud');print('run',k,q.inner_text('#routeInfo'));q.tap('#stopRoute');q.wait_for_selector('#routeHud',state='hidden');
 q.tap('#drive');q.wait_for_selector('#run');
 for kind in ['storm','snow','fog','clear']:
  q.tap('#settings');q.select_option('#set-weather',kind);q.select_option('#set-clock','sunrise');q.tap('#close');q.wait_for_timeout(700);print(kind,q.inner_text('#cityTime'))
 q.tap('#settings');q.select_option('#set-layout','left');q.select_option('#set-diagnostic','off');q.tap('#close');q.wait_for_timeout(500)
 hide=[]
 for size in [(320,568),(360,760),(390,844),(412,915),(640,360),(844,390),(900,540),(1194,810)]:
  q.set_viewport_size(dict(zip(('width','height'),size)));q.wait_for_timeout(250)
  bad=q.evaluate('''()=>['#stick','#run','#jump','#interact','#drive','#tool','#settings','#buildTab','#journey','#talkTab','#walkTab','#radar'].filter(k=>{const n=document.querySelector(k),r=n.getBoundingClientRect();return !n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})''');print('HUD',size,bad);hide+=bad
 assert not hide and not errors,(hide,errors)
 b.close();print('PASS')

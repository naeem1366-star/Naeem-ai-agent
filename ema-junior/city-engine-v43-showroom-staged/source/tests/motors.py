"""Chromium mobile QA with synthetic login + synthetic settled receipt on a disposable loopback DB."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os, time, secrets, subprocess, requests
host='http://127.0.0.1:8359'
app,desk,settle=[secrets.token_hex(40) for _ in range(3)]
out=Path(os.getenv('IMA_SHOTS','data/motor-shots'));out.mkdir(exist_ok=True,parents=True)
server=subprocess.Popen(['node','server/main.mjs'],cwd=Path(__file__).resolve().parent.parent,env={**os.environ,'PORT':'8359','HOST':'127.0.0.1','IMA_DB':':memory:','IMA_LIFE':'4','IMA_MODE':'app','IMA_APP_KEY':app,'IMA_REVIEW_KEY':desk,'IMA_SETTLEMENT_KEY':settle,'IMA_OWNER_ID':'testEditor','IMA_ACADEMY':'1'})
def post(op,key,**payload):
 res=requests.post(host+'/v1/'+op,json=payload,headers={'Authorization':'Bearer '+key},timeout=15);assert res.ok,(op,res.status_code,res.text[:110]);return res.json()
who={'room':'beta','member':'learner'}
try:
 time.sleep(1)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader'],proxy={'server':os.environ['http_proxy'],'bypass':'localhost,127.0.0.1'} if os.getenv('http_proxy') else None)
  p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
  p.add_init_script("localStorage.setItem('ima.controls.4', JSON.stringify({render:'light',weather:'clear',clock:'day'}))")
  p.set_default_timeout(48000);errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda msg:errors.append(msg.text[:500]) if msg.type=='error' else None)
  def login():p.goto(host+'/?motors=1#ticket='+post('launch',app,**who,canBuild=True,canResearch=True)['ticket']);p.wait_for_selector('.turntable')
  def snap(name):
   p.wait_for_timeout(300);p.screenshot(path=str(out/(name+'.png')),timeout=60000)
   w=p.evaluate('''()=>{let b=document.querySelector('dialog[open]')||document.body;return [b.scrollWidth,b.clientWidth]}''');print('checked',name,w,flush=True);assert w[0]<=w[1]+1,w
  def tap(s):p.locator(s).first.tap()
  def wait(s):p.wait_for_selector(s)
  try:
   login();snap('start');tap('.mTrial');wait('.mRoad');snap('course');
   dev=p.context.new_cdp_session(p)
   def origin(s):
    r=p.locator(s).bounding_box();return (r['x']+r['width']/2,r['y']+r['height']/2)
   def send(kind,*pairs):dev.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':[dict(id=i+1,x=x,y=y) for i,(x,y) in enumerate(pairs)]})
   gas=origin('[data-pedal=ArrowUp]');send('Start',gas);p.wait_for_selector('.trialInfo',state='hidden',timeout=65000);send('End');print('TRIAL',p.locator('.trialTop span').text_content());tap('.toStore');wait('.motorList');
   tap('[data-filter=free]');assert p.locator('.motorItem').count()==4;tap('[data-model=hatch]');tap('[data-view=rear]');tap('[data-hue=gold]');snap('rear');tap('#driveChosen');wait('#motorHUD');snap('free');
   post('settle',settle,**who,sku='large',receipt=secrets.token_hex(20));tap('#motorHUD');wait('[data-filter=paid]');tap('[data-filter=paid]');assert p.locator('.motorItem').count()==10;tap('[data-model=viper]');tap('[data-hue=teal]');tap('#buyCar');snap('ask');tap('#confirmCar');wait('#driveChosen');expect(p.locator('#credits')).to_have_text('۱۵');snap('owner');
   tap('#driveChosen');wait('#motorHUD');x,y=origin('#stick');send('Start',(x,y+45));
   with p.expect_request(lambda r:r.url.endswith('/v1/sync') and r.post_data_json['pos']['car'] and r.post_data_json['pos']['speed']<-.35,timeout=60000) as req:p.wait_for_timeout(50)
   send('End');print('STREET',req.value.post_data_json['pos']);p.set_viewport_size({'width':934,'height':510});p.wait_for_timeout(1200);snap('street');tap('#motorHUD');wait('.motorItem');snap('landscape');tap('.toPlaza');wait('#interact');p.wait_for_timeout(1050);snap('door');tap('#interact');wait('.motorItem');tap('[data-filter=mine]');assert p.locator('.motorItem').count()==5;tap('.motorWallet');wait('text=خرید خودرو · شاهین V');snap('ledger');
   login();tap('[data-filter=mine]');assert p.locator('.motorItem').count()==5;expect(p.locator('.motorWallet')).to_have_text('۱۵ کردیت');tap('#close');tap('#avatar');wait('#f-car');assert p.locator('#f-car').input_value()=='viper';assert p.locator('#f-paint').input_value()=='teal';tap('#close');tap('#pass');wait('[data-page=motors]');tap('[data-page=motors]');wait('.turntable');assert not errors,errors;print('PASS: touch course, city movement, payment, ledger, rejoin, avatar, hub and showroom entrance')
  except Exception:
   print('errors',errors,flush=True);snap('error');raise
  finally: browser.close()
finally:server.terminate();server.wait(timeout=12)

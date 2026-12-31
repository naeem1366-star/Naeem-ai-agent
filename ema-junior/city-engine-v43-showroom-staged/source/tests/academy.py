"""In-memory office and child flow. Run after npm run build. No uploads or real accounts."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os, time, requests, secrets, subprocess, io
from PIL import Image
host='http://127.0.0.1:8298'
app,desk=secrets.token_hex(40),secrets.token_hex(40)
out=Path(os.getenv('IMA_SHOTS','data/browser-shots'));out.mkdir(exist_ok=True,parents=True)
server=subprocess.Popen(['node','server/main.mjs'],cwd=Path(__file__).resolve().parent.parent,env={**os.environ,'PORT':'8298','HOST':'127.0.0.1','IMA_DB':':memory:','IMA_LIFE':'4','IMA_MODE':'app','IMA_APP_KEY':app,'IMA_REVIEW_KEY':desk,'IMA_OWNER_ID':'testEditor','IMA_ACADEMY':'1'})
def post(op,key,payload):
 res=requests.post(host+'/v1/'+op,json=payload,headers={'Authorization':'Bearer '+key},timeout=15);assert res.ok,(op,res.status_code,res.text[:110]);return res.json()
def go(q,owner=False):
 if owner:q.goto(host+'/?desk=1#desk='+post('desk-launch',desk,dict(room='test',owner='testEditor'))['ticket'])
 else:q.goto(host+'/?school=1#ticket='+post('launch',app,dict(room='test',member='student',canResearch=True,canPhoto=True,canPublish=True))['ticket'])
body='در کتاب زمین‌شناسی خواندم که جریان آب، سنگ‌ها را حرکت می‌دهد و وقتی به هم برخورد می‌کنند، گوشه‌هایشان ساییده می‌شود. در نتیجه سنگ‌های رودخانه می‌توانند گردتر شوند.'
try:
 time.sleep(.8)
 with sync_playwright() as p:
  browser=p.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader'],proxy={'server':os.environ['http_proxy'],'bypass':'localhost,127.0.0.1'} if os.getenv('http_proxy') else None)
  q=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  q.set_default_timeout(40000)
  q.add_init_script('''Object.defineProperty(window,'devicePixelRatio',{value:.55});localStorage.setItem('ima.controls.4', JSON.stringify({render:'light',weather:'clear',clock:'day'}))''')
  def snap(n):
   q.wait_for_timeout(300);q.screenshot(path=str(out/(n+'.png')),timeout=60000)
   w=q.evaluate('''()=>{let b=document.querySelector('dialog[open]')||document.body;return [b.scrollWidth,b.clientWidth]}''');print('checked',n,w,flush=True);assert w[0]<=w[1]+1,w
  def tap(t):q.get_by_text(t,exact=True).first.tap()
  def click(s):q.locator(s).first.tap()
  def wait(s):q.wait_for_selector(s)
  try:
   go(q);wait('.scholar [data-slot="2"]');snap('school');click('[data-tab="motion"]');snap('move');click('[data-tab="daily"]');click('[data-slot="17"]');tap('شروع پژوهش');wait('textarea.acText');q.locator('textarea.acText').fill(body);tap('ذخیرهٔ متن');wait('[data-tab="notebook"].on');click('.acTopic');expect(q.locator('.acText')).to_have_value(body)
   buf=io.BytesIO();Image.new('RGB',(240,160),'#239991').save(buf,format='JPEG');q.locator('input[type=file]').set_input_files(dict(name='test.jpg',mimeType='image/jpeg',buffer=buf.getvalue()));wait('.acPhoto');
   for check in q.locator('.acCheck input').all():check.check()
   snap('note');tap('ارسال برای مدیر');wait('text=در صف مدیر');snap('pending');expect(q.locator('#credits')).to_have_text('۱');
   go(q,True);wait('.acOffice .acTopic');snap('queue');tap('فردا');q.locator('.priceLine select').first.select_option('50');tap('ثبت پاداش');wait('text=ثبت شد');snap('tomorrow');tap('صف بررسی');click('.acTopic');tap('مشاهدهٔ عکس خصوصی');wait('.acPhoto');q.set_viewport_size({'width':1100,'height':890});snap('desk');q.locator('.acCheck input').check();click('button:has-text("تأیید و واریز")');wait('text=ویرایش برای دانشگاه');snap('publish');q.locator('.acCheck input').check();tap('انتشار متن بی‌نام');wait('text=حذف از دانشگاه');tap('خروج امن');wait('text=جلسه بسته شد');
   q.set_viewport_size({'width':390,'height':844});go(q);wait('.scholar .acTopic');expect(q.locator('#credits')).to_have_text('۳۱');click('[data-tab="shelf"]');click('.acBook');wait('text=برگشت به قفسه');snap('article');tap('خانهٔ من و شهر');click('[data-page="bank"]');wait('text=پاداش مدیر مدرسه');snap('bank');tap('خانهٔ من و شهر');click('[data-page="places"]');click('[data-site="university"]');expect(q.locator('#interact span')).to_have_text('ورود');q.set_viewport_size({'width':882,'height':476});q.wait_for_timeout(1300);snap('campus');click('#interact');wait('.acBook');assert not errors,errors;print('PASS: mobile child > private evidence > human review > consent > university and receipt')
  except Exception:
   print('Page errors',errors);snap('error');raise
  finally: browser.close()
finally:server.terminate();server.wait(timeout=10)

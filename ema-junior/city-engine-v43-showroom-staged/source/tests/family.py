from playwright.sync_api import sync_playwright,expect
import requests,os,secrets,subprocess,time
out=os.getenv('IMA_SHOTS','data/browser-shots');os.makedirs(out,exist_ok=True)
api='http://127.0.0.1:8247'
app=secrets.token_hex(40);parent=secrets.token_hex(40)
server=subprocess.Popen(['node','server/main.mjs'],cwd=os.path.abspath(os.path.join(os.path.dirname(__file__),'..')),env={**os.environ,'IMA_MODE':'app','IMA_DB':':memory:','IMA_APP_KEY':app,'IMA_FAMILY_KEY':parent,'IMA_LIFE':'4','HOST':'127.0.0.1','PORT':'8247'})
def call(route,auth,body):
 res=requests.post(api+'/v1/'+route,headers={'Authorization':'Bearer '+auth},json=body);assert res.ok,(route,res.status_code);return res.json()
try:
 time.sleep(1)
 m={'member':'exampleChild','family':'exampleFamily','room':'test'}
 token=call('join','',{'ticket':call('launch',app,m)['ticket']})['token'];v=call('life',token,{'action':'state'})
 def submit(n):call('life',token,{'action':'report','key':secrets.token_hex(21),'data':{'day':v['day'],'task':v['list'][n],'report':1}})
 submit(0);submit(1)
 with sync_playwright() as p:
  b=p.chromium.launch(proxy={'server':os.environ['http_proxy'],'bypass':'localhost,127.0.0.1'} if os.getenv('http_proxy') else None,args=['--no-sandbox','--disable-dev-shm-usage']);q=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);q.set_default_timeout(10000)
  errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  ticket=call('family-launch',parent,m)['ticket'];q.goto(api+'/#family='+ticket);q.wait_for_selector('.family .lifeBox');q.screenshot(path=out+'/parent.png');assert '#' not in q.url
  q.get_by_text('تأیید و واریز',exact=True).first.tap();q.wait_for_selector('text=تأیید شد');q.locator('select').first.select_option('2');q.get_by_text('تأیید نمی‌کنم',exact=True).first.tap();q.wait_for_selector('text=تأیید نشد');q.screenshot(path=out+'/parent-result.png');q.get_by_text('خروج امن',exact=True).tap();q.wait_for_selector('text=از پنل خانواده خارج شدید.');b.close();assert not errors,errors
 d=call('life',token,{'action':'state'});print(d['pocket'],[(t['decision'],t['pay']) for t in d['rows']]);assert d['pocket']==80+sum(t['pay'] for t in d['rows'] if t['decision']=='yes');assert len([t for t in d['rows'] if t['decision']=='no'])==1
 print('PASS family portal + original HTTP child session / synthetic family')
finally:server.terminate();server.wait(timeout=8)

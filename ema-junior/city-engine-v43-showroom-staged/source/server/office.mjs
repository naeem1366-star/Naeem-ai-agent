// Dedicated local-only office. No staff key, role picker or staff endpoint is served by the game.
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {economy} from './economy.mjs';
import {check,Problem} from './rules.mjs';
const digest=x=>createHash('sha256').update(x).digest();
export function office(env,users,port){
 const money=economy(env);check(money&&users.length&&new Set(users.map(x=>x.id)).size===users.length&&new Set(users.map(x=>x.code)).size===users.length);
 for(const u of users)check(/^[a-zA-Z0-9_-]{2,36}$/.test(u.id)&&u.code.length>=32&&['finance','review','audit','owner'].includes(u.role));
 const tokens=new Map(),files={'/':['admin.html','text/html'],'/economy.css':['economy.css','text/css'],'/office.js':['office.js','text/javascript'],'/base.js':['base.js','text/javascript'],'/font.woff2':['../public/font.woff2','font/woff2']};
 const host='127.0.0.1:'+port;let since=Date.now(),fails=0;
 const srv=createServer(async(req,res)=>{
  const send=(status,x,type)=>{res.writeHead(status,{'Content-Type':type||'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; img-src 'self' data:; style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});res.end(type?x:JSON.stringify(x))};
  try{
   check(req.headers.host===host,'Local office only',403);
   if(req.method==='GET'&&Object.hasOwn(files,req.url)){const [file,type]=files[req.url];return send(200,readFileSync(new URL('../web/'+file,import.meta.url)),type)}
   check(req.method==='POST'&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json','Office only',403);
   let raw='';for await(const part of req){raw+=part;check(raw.length<6000)}const b=JSON.parse(raw);
   if(req.url==='/session'){
    if(Date.now()-since>60000){since=Date.now();fails=0}check(fails<10,'بعداً دوباره امتحان کنید.',429);
    let user=users.find(x=>typeof b.code==='string'&&timingSafeEqual(digest(x.code),digest(b.code)));if(!user)fails++;
    check(user,'کد اپراتور درست نیست.',403);const token=randomBytes(36).toString('base64url');
    tokens.set(token,{id:user.id,role:user.role,expires:Date.now()+15*60000});return send(200,{token});
   }
   const token=req.headers.authorization?.slice(7),s=tokens.get(token);check(s&&s.expires>Date.now(),'ورود دوباره لازم است.',401);
   if(req.url==='/logout'){tokens.delete(token);return send(200,{ok:true})}
   check(req.url==='/ops','Not found',404);return send(200,await money.run({staff:{id:s.id,role:s.role}},b));
  }catch(e){send(e.status||400,{error:e instanceof Problem?e.message:'درخواست معتبر نیست.'})}
 });srv.on('close',()=>money.close());return srv;
}
if(import.meta.url===new URL('file://'+process.argv[1]).href){
 const port=Number(process.env.OFFICE_PORT||5289);const users=JSON.parse(readFileSync(process.env.IMA_OPERATORS,'utf8'));
 office(process.env,users,port).listen(port,'127.0.0.1',()=>console.log('IMA office http://127.0.0.1:'+port));
}

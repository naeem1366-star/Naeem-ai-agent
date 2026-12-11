(()=>{'use strict';
const CFG={count:matchMedia('(max-width:700px)').matches?110000:200000,minCount:40000,loop:15,size:1.8,alpha:.4,rotate:.16,targetFps:60};
const ENV_KEYS=[[0,.09],[.8,.13],[1.8,.15],[2.05,.5],[2.2,.69],[2.45,.27],[2.8,.71],[3.2,.4],[3.7,.66],[4.1,.68],[4.5,.36],[5,.82],[5.35,.41],[5.8,.81],[6.2,.53],[6.7,.72],[7.15,.34],[7.65,.97],[7.9,.55],[8.2,.87],[8.55,.36],[9,.73],[9.45,.67],[10,.69],[10.5,.31],[11,.48],[11.5,.26],[12,.2],[12.5,.18],[13,.16],[13.5,.2],[14,.14],[15,.1]];
function envAt(t){let i=1;while(i<ENV_KEYS.length&&ENV_KEYS[i][0]<t)i++;const a=ENV_KEYS[Math.max(0,i-1)],b=ENV_KEYS[Math.min(i,ENV_KEYS.length-1)],k=(t-a[0])/Math.max(.0001,b[0]-a[0]);return a[1]+(b[1]-a[1])*Math.max(0,Math.min(1,k))}
const VS=[
'attribute vec3 aSeed;',
'uniform float uT,uMorph,uScatter,uShrink,uFade,uSize,uEnv;',
'uniform vec2 uScale,uTilt;',
'varying vec3 vCol; varying float vA;',
'float h(float n){return fract(sin(n)*43758.5453);}',
'void main(){',
'float th=6.2831853*aSeed.x;',
'float ph=acos(2.0*aSeed.y-1.0);',
'vec3 d=vec3(sin(ph)*cos(th),cos(ph),sin(ph)*sin(th));',
'float lobe=1.0+0.13*sin(d.x*3.2+uT*0.6)*sin(d.y*3.0-uT*0.5)*sin(d.z*3.4+uT*0.4);',
'float r=(0.93+0.07*aSeed.z)*lobe; vec3 base=d*r;',
'vec3 q=base*1.25; float k=0.55*uMorph;',
'for(int i=0;i<3;i++){float fi=float(i);q+=k*vec3(sin(q.y*(2.0+fi*0.4)+uT*0.33+fi*1.7),sin(q.z*(2.2+fi*0.3)-uT*0.27+fi*2.3),sin(q.x*(1.9+fi*0.5)+uT*0.37+fi*0.9));}',
'vec3 p=mix(base,q*0.6,uMorph); p*=1.0-0.32*uShrink;',
'vec3 rnd=vec3(h(aSeed.x*91.7),h(aSeed.y*57.3),h(aSeed.z*33.1))-0.5;',
'vec3 cloud=normalize(rnd+0.0001)*pow(h(aSeed.x+aSeed.y*3.1),0.5)*1.15;',
'cloud+=0.12*vec3(sin(uT*1.3+aSeed.x*40.0),cos(uT*1.1+aSeed.y*40.0),sin(uT*1.2+aSeed.z*40.0));',
'p=mix(p,cloud,uScatter);',
'float wave=sin(length(p)*9.0-uT*14.0)*0.5+0.5; p*=1.0+uEnv*(0.055+0.05*wave);',
'float a=uT*__ROTATE__+uTilt.x; float b=0.25+uTilt.y;',
'mat3 ry=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));',
'mat3 rx=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));',
'vec3 v=rx*ry*p; float w=4.5-v.z;',
'gl_Position=vec4(v.xy*2.9*uScale,v.z*0.1,w);',
'gl_PointSize=uSize*(4.5/w)*(1.0+0.6*uScatter+0.7*uEnv);',
'vec3 warm=vec3(1.0,0.5,0.26); vec3 cool=vec3(0.34,0.88,0.96);',
'float m=smoothstep(-0.55,0.55,(p.x*0.6-p.y*0.8)+0.15*sin(q.z*2.0));',
'vec3 ribbon=mix(warm,cool,m);',
'vec3 blob=mix(vec3(1.0,0.72,0.58),vec3(0.55,0.82,1.0),smoothstep(-0.8,0.9,d.y*-0.6+d.x*0.5));',
'vec3 col=mix(blob,ribbon,uMorph); col=mix(col,vec3(1.0,0.93,0.84),uScatter*0.8); col+=uEnv*0.08;',
'vCol=col; vA=uFade*(0.55+0.45*h(aSeed.z*17.0))*mix(1.0,0.75,uScatter)*(1.0+0.3*uEnv);','}'
].join('\n').replace('__ROTATE__',CFG.rotate.toFixed(3));
const FS=[
'precision mediump float; varying vec3 vCol; varying float vA; uniform float uAlpha;',
'void main(){vec2 c=gl_PointCoord-0.5;float d=dot(c,c);if(d>0.25)discard;gl_FragColor=vec4(vCol*1.1,smoothstep(0.25,0.0,d)*vA*uAlpha);}'
].join('\n');
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*x*(x*(x*6-15)+10)};
function phases(t){return{morph:ss(2,4.4,t)*(1-ss(13.6,15,t)),shrink:ss(6.6,7.75,t)*(1-ss(7.75,8.1,t)),scatter:ss(7.7,8.5,t)*(1-ss(9.7,11.9,t)),env:envAt(t)}}
function shader(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'Shader compile failed');return s}
function fallback(canvas){const c=canvas.getContext('2d');if(!c)return;const pts=Array.from({length:1700},()=>{const a=Math.random()*Math.PI*2,z=Math.random()*2-1;return[a,z,Math.sqrt(1-z*z),Math.random()*6.28]});let raf=0;const draw=now=>{raf=requestAnimationFrame(draw);const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,r.width,r.height);const t=now*.001,base=Math.min(r.width,r.height)*.34;pts.forEach(p=>{const a=p[0]+t*.16,rad=base*p[2]*(1+.04*Math.sin(t*2+p[3]));c.fillStyle=p[3]%1>.8?'rgba(255,157,91,.8)':'rgba(100,225,207,.8)';c.beginPath();c.arc(r.width/2+Math.cos(a)*rad,r.height/2+Math.sin(a)*rad*.86,1.1,0,Math.PI*2);c.fill()})};raf=requestAnimationFrame(draw);return()=>cancelAnimationFrame(raf)}
function mount(button){const canvas=button.querySelector('canvas');if(!canvas)return;const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,powerPreference:'high-performance'});if(!gl){fallback(canvas);return}
let program,drawCount=CFG.count,avg=1000/CFG.targetFps,last=0,envSm=0,raf=0,tx=0,ty=0,cx=0,cy=0,w=1,h=1,dpr=1,MIN=540;
try{program=gl.createProgram();gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,VS));gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,FS));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'Program link failed');gl.useProgram(program)}catch(e){console.warn('EMA particle WebGL fallback',e);fallback(canvas);return}
const seeds=new Float32Array(CFG.count*3);for(let i=0;i<seeds.length;i++)seeds[i]=Math.random();const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,seeds,gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,'aSeed');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);
const U={};['uT','uMorph','uScatter','uShrink','uFade','uSize','uEnv','uScale','uTilt','uAlpha'].forEach(n=>U[n]=gl.getUniformLocation(program,n));gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
function resize(){const r=canvas.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,1.6);w=Math.max(1,r.width);h=Math.max(1,r.height);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);gl.viewport(0,0,canvas.width,canvas.height);const asp=w/h;gl.uniform2f(U.uScale,asp>1?1/asp:1,asp>1?1:asp);MIN=Math.min(canvas.width,canvas.height);gl.uniform1f(U.uSize,CFG.size*Math.min(2.6,Math.max(.8,MIN/540)))}
function render(T,lt,dt){const p=phases(lt),k=p.env>envSm?1-Math.exp(-dt*60):1-Math.exp(-dt*9);envSm+=(p.env-envSm)*k;cx+=(tx-cx)*(1-Math.exp(-dt*5));cy+=(ty-cy)*(1-Math.exp(-dt*5));gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(U.uT,T);gl.uniform1f(U.uMorph,p.morph);gl.uniform1f(U.uScatter,p.scatter);gl.uniform1f(U.uShrink,p.shrink);gl.uniform1f(U.uEnv,envSm);gl.uniform1f(U.uFade,Math.min(1,T/.8));gl.uniform2f(U.uTilt,cx,cy);gl.uniform1f(U.uAlpha,CFG.alpha*1.6*Math.max(.15,Math.min(1,Math.pow(.31*MIN*MIN/drawCount,.8))));gl.drawArrays(gl.POINTS,0,drawCount)}
const start=performance.now();function frame(now){raf=requestAnimationFrame(frame);if(document.hidden)return;const dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;const T=(now-start)/1000;render(T,T%CFG.loop,dt);avg+=(dt*1000-avg)*.05;if(avg>1000/(CFG.targetFps*.9)&&drawCount>CFG.minCount)drawCount=Math.max(CFG.minCount,(drawCount*.96)|0)}
button.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();tx=((e.clientX-r.left)/r.width-.5)*.8;ty=((e.clientY-r.top)/r.height-.5)*.5},{passive:true});if('ResizeObserver'in window)new ResizeObserver(resize).observe(canvas);else addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!raf){last=performance.now();raf=requestAnimationFrame(frame)}else if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0}});resize();last=start;raf=requestAnimationFrame(frame)}
document.querySelectorAll('[data-ema-particle-orb]').forEach(mount);
})();
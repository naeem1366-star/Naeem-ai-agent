(()=>{'use strict';
const CFG={count:matchMedia('(max-width:700px)').matches?110000:200000,minCount:40000,loop:15,size:1.8,alpha:.4};
const ENV=[0,0.09,0.14,0.14,0.13,0.14,0.14,0.13,0.15,0.12,0.15,0.14,0.13,0.14,0.1,0.12,0.12,0.14,0.16,0.16,0.15,0.11,0.13,0.15,0.14,0.13,0.13,0.13,0.14,0.13,0.13,0.13,0.12,0.14,0.14,0.13,0.15,0.15,0.13,0.1,0.12,0.12,0.12,0.1,0.1,0.11,0.1,0.12,0.11,0.13,0.13,0.13,0.12,0.15,0.14,0.16,0.15,0.16,0.15,0.15,0.14,0.13,0.16,0.15,0.15,0.14,0.14,0.15,0.12,0.15,0.13,0.12,0.12,0.13,0.13,0.12,0.13,0.15,0.15,0.14,0.13,0.15,0.15,0.14,0.13,0.15,0.14,0.12,0.13,0.12,0.13,0.14,0.13,0.15,0.15,0.15,0.16,0.14,0.15,0.13,0.14,0.5,0.69,0.45,0.27,0.22,0.25,0.16,0.16,0.13,0.26,0.71,0.39,0.4,0.23,0.26,0.22,0.2,0.15,0.14,0.66,0.68,0.36,0.39,0.32,0.21,0.22,0.19,0.17,0.67,0.6,0.45,0.42,0.39,0.28,0.25,0.24,0.22,0.18,0.82,0.41,0.41,0.34,0.2,0.21,0.21,0.19,0.2,0.2,0.81,0.53,0.53,0.39,0.37,0.24,0.2,0.19,0.2,0.16,0.72,0.34,0.23,0.22,0.18,0.19,0.19,0.18,0.77,0.97,0.55,0.39,0.23,0.28,0.24,0.24,0.2,0.59,0.65,0.32,0.27,0.22,0.23,0.2,0.19,0.2,0.19,0.22,0.87,0.36,0.3,0.22,0.28,0.23,0.19,0.23,0.24,0.73,0.67,0.4,0.37,0.26,0.28,0.2,0.21,0.31,0.43,0.69,0.31,0.3,0.32,0.26,0.29,0.19,0.21,0.34,0.48,0.26,0.33,0.32,0.23,0.19,0.22,0.2,0.19,0.17,0.19,0.2,0.18,0.2,0.19,0.18,0.19,0.19,0.19,0.19,0.16,0.18,0.19,0.2,0.2,0.19,0.19,0.2,0.21,0.21,0.21,0.21,0.23,0.22,0.24,0.22,0.23,0.23,0.21,0.21,0.2,0.2,0.18,0.16,0.18,0.17,0.22,0.23,0.17,0.17,0.16,0.15,0.16,0.17,0.18,0.15,0.17,0.19,0.16,0.16,0.16,0.15,0.15,0.17,0.16,0.17,0.17,0.18,0.17,0.16,0.15,0.16,0.17,0.17,0.15,0.14,0.15,0.13,0.13,0.13,0.13,0.13,0.16,0.14,0.15,0.16,0.16,0.15,0.17,0.16,0.16,0.13,0.17,0.15,0.14,0.16,0.15,0.16,0.14,0.14,0.13,0.14,0.13,0.13,0.15,0.12,0.13,0.15,0.13,0.13,0.14,0.13,0.14,0.15,0.15,0.22,0.32,0.23,0.2,0.27,0.19,0.18,0.19,0.2,0.16,0.14,0.16,0.14,0.18,0.14,0.14,0.16,0.15,0.17,0.18,0.22,0.26,0.31,0.33,0.22,0.18,0.16,0.18,0.16,0.17,0.18,0.15,0.15,0.14,0.11,0.13,0.14,0.13,0.15,0.13,0.13,0.12,0.14,0.13,0.11,0.13,0.12,0.14,0.12,0.15,0.12,0.13,0.16,0.16,0.21,0.18,0.25,0.3,0.22,0.31,0.42,0.37,0.41,0.6,0.53,0.54,0.83,0.7,0.86,1,0.84,1,0.95,0.85,1,0.95,0.87,1,0.96,0.85,1,0.97,0.88,1,0.92,0.96,0.9,0.91,0.95,0.85,0.8,0.89,0.85,0.75,0.82,0.88,0.73,0.73,0.83,0.77,0.73,0.79,0.78,0.76,0.72,0.76,0.84,0.73,0.68,0.84,0.74,0.7,0.76,0.81,0.79,0.64,0.77,0.83,0.81,0.78,0.82,0.77,0.82,0.74,0.86,0.7,0.75,0.81,0.75,0.75,0.69,0.61,0.58,0.68,0.62,0.66,0.58,0.6,0.71,0.66,0.69,0.7,0.79,0.87,0.93,0.88,0.87,0.72,0.84,0.66,0.66,0.55,0.51,0.44,0.47,0.49,0.41,0.44,0.37,0.43,0.42,0.41,0.38,0.34,0.36,0.42,0.37,0.38,0.42,0.45,0.48,0.43,0.44,0.39,0.41,0.39,0.4,0.38,0.37,0.32,0.26,0.32,0.3,0.39,0.43,0.45,0.4,0.35,0.32,0.3,0.29,0.28,0.36,0.35,0.37,0.38,0.35,0.4,0.42,0.33,0.33,0.34,0.34,0.31,0.32,0.31,0.34,0.31,0.29,0.3,0.27,0.26,0.28,0.31,0.32,0.25,0.27,0.3,0.37,0.33,0.24,0.29,0.28,0.3,0.29,0.29,0.26,0.29,0.32,0.26,0.23,0.29,0.28,0.25,0.26,0.27,0.31,0.32,0.3,0.26,0.25,0.28,0.27,0.2,0.24,0.26,0.32,0.3,0.3,0.31,0.32,0.36,0.32,0.28,0.28,0.27,0.31,0.31,0.3,0.26,0.21,0.18,0.25,0.22,0.19,0.19,0.19,0.21,0.22,0.23,0.2,0.21,0.2,0.19,0.24,0.25,0.23,0.27,0.17,0.16,0.19,0.2,0.18,0.2,0.21,0.22,0.21,0.19,0.22,0.21,0.2,0.22,0.21,0.22,0.21,0.19,0.19,0.18,0.15,0.17,0.16,0.17,0.17,0.17,0.17,0.21,0.22,0.22,0.19,0.18,0.18,0.19,0.21,0.19,0.18,0.16,0.17,0.16,0.2,0.21,0.19,0.22,0.17,0.17,0.14,0.15,0.15,0.14,0.14,0.15,0.15,0.15,0.15,0.13,0.15,0.16,0.16,0.16,0.15,0.14,0.12,0.17,0.18,0.16,0.15,0.16,0.16,0.16,0.13,0.14,0.13,0.15,0.13,0.13,0.13,0.18,0.16,0.17,0.13,0.13,0.14,0.17,0.17,0.15,0.15,0.16,0.17,0.16,0.15,0.13,0.12,0.11,0.14,0.14,0.13,0.12,0.11,0.1,0.12,0.11,0.13,0.14,0.14,0.12,0.15,0.16,0.18,0.13,0.14,0.13,0.16,0.16,0.16,0.17,0.14,0.16,0.14,0.13,0.16,0.15,0.12,0.11,0.1,0.13,0.13,0.12,0.12,0.14,0.13,0.14,0.14,0.12,0.11,0.12,0.13,0.11,0.12,0.12,0.1,0.12,0.1];
const envAt=t=>{const f=t/.02,i=Math.floor(f),k=f-i,n=ENV.length-1,a=ENV[Math.min(i,n)]||0,b=ENV[Math.min(i+1,n)]||0;return a+(b-a)*k};
const VS=[
'attribute vec3 aSeed;',
'uniform float uT,uMorph,uScatter,uShrink,uFade,uSize,uEnv;',
'uniform vec2 uScale,uTilt;',
'varying vec3 vCol; varying float vA;',
'float h(float n){return fract(sin(n)*43758.5453);}',
'void main(){',
'float th=6.2831853*aSeed.x;float ph=acos(2.0*aSeed.y-1.0);',
'vec3 d=vec3(sin(ph)*cos(th),cos(ph),sin(ph)*sin(th));',
'float lobe=1.0+0.13*sin(d.x*3.2+uT*0.6)*sin(d.y*3.0-uT*0.5)*sin(d.z*3.4+uT*0.4);',
'float r=(0.93+0.07*aSeed.z)*lobe;vec3 base=d*r;',
'vec3 q=base*1.25;float k=0.55*uMorph;',
'for(int i=0;i<3;i++){float fi=float(i);q+=k*vec3(sin(q.y*(2.0+fi*0.4)+uT*0.33+fi*1.7),sin(q.z*(2.2+fi*0.3)-uT*0.27+fi*2.3),sin(q.x*(1.9+fi*0.5)+uT*0.37+fi*0.9));}',
'vec3 p=mix(base,q*0.6,uMorph);p*=1.0-0.32*uShrink;',
'vec3 rnd=vec3(h(aSeed.x*91.7),h(aSeed.y*57.3),h(aSeed.z*33.1))-0.5;',
'vec3 cloud=normalize(rnd+0.0001)*pow(h(aSeed.x+aSeed.y*3.1),0.5)*1.15;',
'cloud+=0.12*vec3(sin(uT*1.3+aSeed.x*40.0),cos(uT*1.1+aSeed.y*40.0),sin(uT*1.2+aSeed.z*40.0));',
'p=mix(p,cloud,uScatter);',
'float wave=sin(length(p)*9.0-uT*14.0)*0.5+0.5;p*=1.0+uEnv*(0.055+0.05*wave);',
'float a=uT*0.160+uTilt.x;float b=0.25+uTilt.y;',
'mat3 ry=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));',
'mat3 rx=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));',
'vec3 v=rx*ry*p;float w=4.5-v.z;',
'gl_Position=vec4(v.xy*2.35*uScale,v.z*0.1,w);',
'gl_PointSize=uSize*(4.5/w)*(1.0+0.6*uScatter+0.7*uEnv);',
'vec3 warm=vec3(0.70,0.54,1.0);vec3 cool=vec3(0.36,0.62,1.0);',
'float m=smoothstep(-0.55,0.55,(p.x*0.6-p.y*0.8)+0.15*sin(q.z*2.0));',
'vec3 ribbon=mix(warm,cool,m);',
'vec3 blob=mix(vec3(0.82,0.76,1.0),vec3(0.48,0.66,1.0),smoothstep(-0.8,0.9,d.y*-0.6+d.x*0.5));',
'vec3 col=mix(blob,ribbon,uMorph);col=mix(col,vec3(1.0,0.93,0.84),uScatter*0.8);col+=uEnv*vec3(0.035,0.045,0.12);',
'vCol=col;vA=uFade*(0.55+0.45*h(aSeed.z*17.0))*mix(1.0,0.75,uScatter)*(1.0+0.3*uEnv);','}'
].join('\n');
const FS=[
'precision mediump float;varying vec3 vCol;varying float vA;uniform float uAlpha;',
'void main(){vec2 c=gl_PointCoord-0.5;float d=dot(c,c);if(d>0.25)discard;float a=smoothstep(0.25,0.0,d)*vA*uAlpha;vec3 col=vCol*1.1;gl_FragColor=vec4(col*a,a);}'
].join('\n');
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*x*(x*(x*6-15)+10)};
const phases=t=>({morph:ss(2,4.4,t)*(1-ss(13.6,15,t)),shrink:ss(6.6,7.75,t)*(1-ss(7.75,8.1,t)),scatter:ss(7.7,8.5,t)*(1-ss(9.7,11.9,t)),env:envAt(t)});
function ParticleOrb(container,opts){
 opts=Object.assign({audio:null,audioOffset:0,count:CFG.count,minCount:CFG.minCount,loop:CFG.loop,size:CFG.size,alpha:CFG.alpha},opts||{});
 const cv=container.querySelector('canvas')||document.createElement('canvas');cv.setAttribute('aria-hidden','true');cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
 if(getComputedStyle(container).position==='static')container.style.position='relative';if(!cv.parentNode)container.appendChild(cv);
 const gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'high-performance'});
 if(!gl){cv.remove();return{restart(){},destroy(){}}}
 const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'Shader compile failed');return s};
 let pr,buffer,raf=0,alive=true,ro=null;
 try{pr=gl.createProgram();gl.attachShader(pr,compile(gl.VERTEX_SHADER,VS));gl.attachShader(pr,compile(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr)||'Program link failed');gl.useProgram(pr)}catch(e){console.warn('EMA particle orb WebGL error',e);cv.remove();return{restart(){},destroy(){}}}
 const seeds=new Float32Array(opts.count*3);for(let i=0;i<seeds.length;i++)seeds[i]=Math.random();
 buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,seeds,gl.STATIC_DRAW);
 const loc=gl.getAttribLocation(pr,'aSeed');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);
 const U={};['uT','uMorph','uScatter','uShrink','uFade','uSize','uEnv','uScale','uTilt','uAlpha'].forEach(n=>U[n]=gl.getUniformLocation(pr,n));
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 let MIN=540;
 function resize(){if(!alive)return;const d=Math.min(devicePixelRatio||1,2),w=Math.max(1,container.clientWidth),h=Math.max(1,container.clientHeight);cv.width=Math.round(w*d);cv.height=Math.round(h*d);gl.viewport(0,0,cv.width,cv.height);const asp=w/h;gl.uniform2f(U.uScale,asp>1?1/asp:1,asp>1?1:asp);MIN=Math.min(cv.width,cv.height);gl.uniform1f(U.uSize,opts.size*Math.min(2.6,Math.max(.8,MIN/540)))}
 ro=new ResizeObserver(resize);ro.observe(container);resize();
 let drawCount=opts.count,avg=1000/60,last=performance.now(),clock0=last,envSm=0;
 const au=opts.audio;
 const phaseTime=now=>au&&!au.paused&&au.readyState>2?((au.currentTime+opts.audioOffset)%opts.loop+opts.loop)%opts.loop:((now-clock0)/1000)%opts.loop;
 function render(T,lt,dt){const p=phases(lt);envSm+=(p.env-envSm)*(p.env>envSm?1-Math.exp(-dt*60):1-Math.exp(-dt*9));gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(U.uT,T);gl.uniform1f(U.uMorph,p.morph);gl.uniform1f(U.uScatter,p.scatter);gl.uniform1f(U.uShrink,p.shrink);gl.uniform1f(U.uEnv,envSm);gl.uniform1f(U.uFade,Math.min(1,T/.8));gl.uniform2f(U.uTilt,0,0);gl.uniform1f(U.uAlpha,opts.alpha*1.6*Math.max(.15,Math.min(1,Math.pow(.31*MIN*MIN/drawCount,.8))));gl.drawArrays(gl.POINTS,0,drawCount)}
 function frame(now){if(!alive)return;const dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;render((now-clock0)/1000,phaseTime(now),dt);avg+=(dt*1000-avg)*.05;if(avg>1000/54&&drawCount>opts.minCount)drawCount=Math.max(opts.minCount,(drawCount*.96)|0);raf=requestAnimationFrame(frame)}
 raf=requestAnimationFrame(frame);
 return{restart(){clock0=performance.now();if(au)au.currentTime=0},destroy(){if(!alive)return;alive=false;cancelAnimationFrame(raf);if(ro)ro.disconnect();if(buffer)gl.deleteBuffer(buffer);if(pr)gl.deleteProgram(pr);cv.remove();}};
}
document.querySelectorAll('[data-ema-particle-orb]').forEach(el=>{if(el.__emaParticleOrb)return;el.__emaParticleOrb=ParticleOrb(el)});
window.ParticleOrb=ParticleOrb;
})();
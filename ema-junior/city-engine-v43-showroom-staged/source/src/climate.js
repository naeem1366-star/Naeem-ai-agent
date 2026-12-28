import { T, clamp, random, vec, PI, TAU, material, put } from './core.js';
const skies=['clear','clear','rain','clear','fog','snow','clear','storm'];
const sunclock={day:13,sunrise:6.4,sunset:17.72,night:22};
export function cycle(sec,settings){
 const hour=sunclock[settings.hour]??((sec/30+15.5)%24);
 const a=TAU*(hour-6)/24,height=Math.sin(a),day=clamp(.5+height*3.8,0,1),warm=Math.pow(Math.max(0,1-Math.abs(height)*1.75),1.7);
 const weather=skies[Math.floor(sec/90)%skies.length];
 return {hour,day,warm,weather:settings.weather==='auto'?weather:settings.weather,angle:a,height};
}
export const climate={uTime:{value:0},uDay:{value:1},uWet:{value:0},uGust:{value:1},uHorizon:{value:new T.Color(0xb8e8ff)},uTop:{value:new T.Color(0x3796fc)},uSun:{value:vec(0,1,0)},uFoot:{value:vec(0,0,0)}};
const env=`uniform float uTime,uDay,uWet,uGust;uniform vec3 uTop,uHorizon,uSun,uFoot;
vec3 reflectWorld(vec3 rd,vec3 p){
 float h=clamp(rd.y*.93+.035,0.,1.);
 vec3 upper=mix(uHorizon,uTop,smoothstep(0.,.8,h));
 float block=floor(atan(rd.z,rd.x)*10.+p.x*.12+p.z*.08);
 float roof=.03+.12*fract(sin(block*542.48)*55.);
 upper=mix(uHorizon*vec3(.38,.5,.67),upper,smoothstep(roof-.014,roof+.014,rd.y));
 float light=max(0.,dot(rd,uSun));
 return upper+vec3(1.,.82,.56)*pow(light,80.)*1.55*uDay;
}`;
// Existing vertex colours encode window glass, lamps, and road strips. Keep one draw per prop.
// One shared physically-based material drives merged buildings, streets, props and foliage.
export function enrich() {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, climate);
    s.vertexShader =
      `attribute float sway;attribute float surfaceId;
       uniform float uTime,uGust;
       varying vec3 vStreet;varying float vFinish;varying float vSurface;\n` +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec3 q=(modelMatrix*vec4(position,1.)).xyz;
         float canopy=step(1.6,position.y)*sway;
         float blade=step(.05,position.y)*step(position.y,.42)*sway;
         float wind=sin(uTime*1.65+q.x*.45+q.z*.6)+.37*sin(uTime*3.25+q.z*.62);
         transformed.x+=(canopy*min(.17,position.y*.022)+blade*.07)*uGust*wind;
         transformed.z+=canopy*.025*uGust*cos(uTime*1.3+q.x*.4+q.z*.55);
         vStreet=q;
         vSurface=surfaceId;
         vFinish=0.;
         if(distance(color,vec3(.02122,.09084,.18782))<.002||distance(color,vec3(.03955,.25818,.45641))<.002)vFinish=1.;
         if(distance(color,vec3(.0185,.03434,.0648))<.002)vFinish=2.;
         if(distance(color,vec3(1.,.571,.10224))<.003)vFinish=3.;
         if(distance(color,vec3(.14126,.16827,.2462))<.002&&q.y<-.17)vFinish=4.;`,
      );
    const detail = `
      float imaHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float imaNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(imaHash(i),imaHash(i+vec2(1.,0.)),f.x),
                   mix(imaHash(i+vec2(0.,1.)),imaHash(i+vec2(1.,1.)),f.x),f.y);}
    `;
    s.fragmentShader =
      `uniform float uTime,uDay,uWet,uGust;uniform vec3 uTop,uHorizon,uSun,uFoot;
       varying vec3 vStreet;varying float vFinish;varying float vSurface;\n` +
      detail +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float macroGrain=imaNoise(vStreet.xz*.19);
           float fineGrain=imaNoise(vStreet.xz*3.7);
           float grain=(macroGrain-.5)*.11+(fineGrain-.5)*.055;
           if(vFinish>3.5){
             float asphalt=imaNoise(vStreet.xz*1.85)*.72+imaNoise(vStreet.xz*7.4)*.28;
             float crackA=abs(sin(vStreet.x*.13+sin(vStreet.z*.21)*.6));
             float crackB=abs(sin(vStreet.z*.16+sin(vStreet.x*.11)*.4));
             float cracks=smoothstep(.988,.999,max(crackA,crackB));
             diffuseColor.rgb*=(.91+asphalt*.14)*(1.-cracks*.17);
           }else if(vSurface>3.5&&vSurface<4.5){
             diffuseColor.rgb*=.94+fineGrain*.13;
           }else if(vSurface>4.5){
             diffuseColor.rgb*=.965+fineGrain*.07;
           }else if(vFinish<.5&&vSurface<.5){
             diffuseColor.rgb*=1.+grain;
           }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           float micro=imaNoise(vStreet.xz*5.2);
           float puddleNoise=imaNoise(vStreet.xz*.34)*.68+imaNoise(vStreet.xz*1.17)*.32;
           float puddle=vWet*smoothstep(.57,.82,puddleNoise)*step(3.5,vFinish);
           if(vSurface>3.5&&vSurface<4.5) roughnessFactor=clamp(roughnessFactor+.1+micro*.1,.7,1.);
           else if(vSurface>4.5) roughnessFactor=clamp(roughnessFactor-.48,.16,.42);
           else if(vSurface>2.5&&vSurface<3.5) roughnessFactor=clamp(roughnessFactor-.22,.2,.52);
           else if(vFinish>.5&&vFinish<2.5) roughnessFactor=clamp(roughnessFactor-.25,.12,.4);
           else roughnessFactor=clamp(roughnessFactor+(micro-.5)*.12,.2,.98);
           if(vFinish>3.5) roughnessFactor=mix(roughnessFactor,.105,puddle*.84);`,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
           if(vSurface>4.5) metalnessFactor=max(metalnessFactor,.62);
           else if(vSurface>2.5&&vSurface<3.5) metalnessFactor=max(metalnessFactor,.18);
           else if(vFinish>.5&&vFinish<1.5) metalnessFactor=max(metalnessFactor,.12);
           else metalnessFactor=min(metalnessFactor,.16);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `if(vFinish>.5){
             vec3 N=inverseTransformDirection(normal,viewMatrix);
             vec3 V=normalize(cameraPosition-vStreet);
             vec3 reflected=reflect(-V,N);
             float f=pow(1.-abs(dot(V,N)),3.);
             if(vFinish<2.5){
               vec3 mirror=reflectWorld(reflected,vStreet);
               outgoingLight=mix(outgoingLight,mirror*vec3(.58,.86,1.),.24+.48*f);
               float lit=step(.31,fract(sin(floor(vStreet.x*.42)*73.+floor(vStreet.z*.38)*41.+floor(vStreet.y*.32)*19.)*409.));
               if(vFinish<1.5)outgoingLight+=vec3(1.,.57,.13)*lit*(1.-uDay)*.97;
             }else if(vFinish<3.5){outgoingLight+=vec3(1.,.7,.28)*(1.-uDay)*1.6;}
             else {
               float wet=uWet*(.16+.2*imaNoise(vStreet.xz*.7));
               float ripple=sin(length(vStreet.xz-uFoot.xz)*15.-uTime*5.8)*exp(-length(vStreet.xz-uFoot.xz)*.34)*uWet;
               vec3 rippleN=normalize(N+vec3(ripple*.028,0.,ripple*.021));
               vec3 reflection=reflectWorld(reflect(-V,rippleN),vStreet);
               outgoingLight=mix(outgoingLight,reflection,puddle*(.18+.68*f)+wet*(.06+.22*f));
               float grit=imaNoise(vStreet.xz*12.);
               outgoingLight*=.97+grit*.035;
             }
           }
           if(vSurface>3.5&&vSurface<4.5){
             vec3 sunView=normalize(mat3(viewMatrix)*uSun);
             float backlit=pow(max(0.,dot(-normalize(normal),sunView)),1.7)*uDay;
             outgoingLight+=vec3(.11,.18,.035)*backlit*.34;
           }
           #include <opaque_fragment>`,
        );
  };
  material.needsUpdate = true;
}
// A tiny wave grid; edges follow the shoreline, plus an expanding ring at the player's feet.
export function water(g,kind,x=0,z=0){
 const pool=kind==='pool',pond=kind==='pond',radius=pond?2.61:2.30;
 const geo=(pool?new T.PlaneGeometry(7.04,4.86,22,15):new T.RingGeometry(.01,radius,36,12)).rotateX(-PI/2);
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...climate,shape:{value:pool?0:radius}},
 vertexShader:`uniform float uTime,uWet;uniform vec3 uFoot;varying vec3 p;varying vec2 loc;void main(){
 loc=position.xz; p=(modelMatrix*vec4(position,1.)).xyz;float r=length(p.xz-uFoot.xz);
 p.y+=.011*sin(p.x*4.+uTime*2.)+.01*cos(p.z*5.-uTime*3.)+.02*sin(r*11.-uTime*9.)*max(0.,1.-r*.35)*uFoot.y;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:env+`uniform float shape; varying vec3 p; varying vec2 loc;
 void main(){
 float d=shape==0.?1.-max(abs(loc.x)/3.52,abs(loc.y)/2.43):1.-length(loc)/shape;
 float r=length(p.xz-uFoot.xz); float wave=sin(12.*r-uTime*10.)*max(0.,1.-r*.34)*uFoot.y;
 vec3 n=normalize(vec3(.13*cos(p.x*3.+uTime*2.)+wave*.15,1.,.11*cos(p.z*4.-uTime*2.5)));
 vec3 v=normalize(cameraPosition-p);float f=pow(1.-max(0.,dot(n,v)),2.);
 vec3 rd=reflect(-v,n);vec3 c=mix(vec3(.08,.88,.72),vec3(.01,.34,.64),smoothstep(0.,.65,d))*(.3+.7*uDay);
 c=mix(c,reflectWorld(rd,p),.26+.58*f);
 c+=vec3(.44,.71,.8)*(smoothstep(.97,1.,sin(24.*d+uTime*2.+sin(p.z*4.)))*(1.-smoothstep(.05,.25,d))+.55*max(0.,wave)+step(.95,sin(p.x*6.+sin(uTime*2.+p.z*7.))*cos(p.z*3.+uTime))*.32);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`});
 const surface=put(g,new T.Mesh(geo,mat),x,pool?.489:pond?.33:.708,z);surface.userData.water=true;
}
export function weatherFX(scene){
 const r=random(121),n=900,xyz=new Float32Array(n*3),lines=new Float32Array(n*6),seed=Array.from({length:n},()=>[r()*42-21,r()*26,r()*42-21,r()]);
 const points=new T.BufferGeometry(),drops=new T.BufferGeometry();
 points.setAttribute('position',new T.BufferAttribute(xyz,3));drops.setAttribute('position',new T.BufferAttribute(lines,3));
 const snow=new T.Points(points,new T.PointsMaterial({size:.093,color:0xf5fbff,transparent:true,opacity:.88,depthWrite:false}));
 const rain=new T.LineSegments(drops,new T.LineBasicMaterial({color:0xc7e4ff,opacity:.51,transparent:true,depthWrite:false}));
 for(const fx of [rain,snow]){scene.add(fx);fx.frustumCulled=false}
 return (x,z,t,mode,eco)=>{
  rain.visible=['storm','rain'].includes(mode);snow.visible=mode==='snow';if(!rain.visible&&!snow.visible)return;
  const obj=rain.visible?rain:snow,s=mode==='storm'?1:.3;obj.position.set(x,0,z);
  const m=eco?340:mode==='storm'?n:680;
  for(let i=0;i<m;i++){
    let [a,b,c,k]=seed[i];const y=26-((b+t*(rain.visible?18+k*6:1.35+k))%26)-.3;
    a+=Math.sin(t*1.3+c)*.85-y*.17*s;
    if(rain.visible){const j=i*6;lines[j]=a;lines[j+1]=y;lines[j+2]=c;lines[j+3]=a+.17*s;lines[j+4]=y-.61;lines[j+5]=c+.05}
    else{xyz[i*3]=a;xyz[i*3+1]=y;xyz[i*3+2]=c+Math.cos(t+a)*.85}
  }
  obj.geometry.setDrawRange(0,rain.visible?m*2:m);obj.geometry.attributes.position.needsUpdate=true;
 };
}

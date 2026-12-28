import { T, clamp, random, vec } from './core.js';

// Procedural mountain relief: warped ridged fBm with erosion channels and snow accumulation.
function hash(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7 + 74.7) * 43758.5453;
  return n - Math.floor(n);
}
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function fbm(x, z) {
  let sum = 0, amp = 0.56, norm = 0;
  for (let i = 0; i < 5; i++) {
    sum += noise(x, z) * amp; norm += amp; x = x * 2.03 + 13.1; z = z * 2.03 - 7.7; amp *= 0.49;
  }
  return sum / norm;
}
function relief(x, z) {
  const warpX = fbm(x * 0.42 + 7, z * 0.42) - 0.5;
  const warpZ = fbm(x * 0.42, z * 0.42 + 19) - 0.5;
  const px = x + warpX * 1.8, pz = z + warpZ * 1.8;
  const broad = fbm(px * 0.72, pz * 0.72);
  const ridge = 1 - Math.abs(fbm(px * 1.7 + 11, pz * 1.7 - 5) * 2 - 1);
  const erosion = Math.pow(1 - Math.abs(fbm(px * 3.8, pz * 3.8) * 2 - 1), 5);
  return clamp(9 + broad * 25 + ridge * 48 - erosion * 8 + fbm(px * 5.2, pz * 5.2) * 3, 5, 92);
}
function rockTexture(srgb = true) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(256, 256), rnd = random(71291);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = srgb ? 184 + Math.floor(rnd() * 68) : 72 + Math.floor(rnd() * 82);
    img.data[i] = n; img.data[i + 1] = n; img.data[i + 2] = n; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 95; i++) {
    ctx.strokeStyle = 'rgba(20,25,31,' + (0.08 + rnd() * 0.2) + ')';
    ctx.lineWidth = 0.4 + rnd() * 1.8; ctx.beginPath();
    const x = rnd() * 256, y = rnd() * 256; ctx.moveTo(x, y);
    ctx.lineTo(x + rnd() * 38 - 19, y + rnd() * 38 - 19); ctx.stroke();
  }
  const tex = new T.CanvasTexture(canvas); tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(10, 4); tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; return tex;
}
function mountainRing(parent) {
  const segments = 192, rings = 42, positions = [], colors = [], uvs = [], indices = [];
  const rock = new T.Color(0x5b6570), slate = new T.Color(0x87919b), snow = new T.Color(0xe8f2f4), c = new T.Color();
  for (let j = 0; j <= rings; j++) {
    const f = j / rings, radius = 205 + f * 145;
    for (let i = 0; i <= segments; i++) {
      const a = i / segments * Math.PI * 2, x = Math.sin(a) * radius, z = Math.cos(a) * radius;
      const h = relief(x * 0.018, z * 0.018) * (0.74 + 0.26 * Math.sin(f * Math.PI));
      positions.push(x, h - 5, z); uvs.push(i / segments * 8, f * 3);
      const snowLine = clamp((h - 48) / 18, 0, 1);
      c.copy(rock).lerp(slate, clamp((h - 18) / 46, 0, 0.7)).lerp(snow, snowLine);
      const variation = 0.88 + noise(x * 0.15, z * 0.15) * 0.2;
      colors.push(c.r * variation, c.g * variation, c.b * variation);
      if (j < rings && i < segments) {
        const a0 = j * (segments + 1) + i, b0 = a0 + segments + 1;
        indices.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); geo.setIndex(indices); geo.computeVertexNormals();
  const material = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: rockTexture(), roughness: 0.94, metalness: 0.035, bumpMap: rockTexture(false), bumpScale: 0.12, flatShading: true });
  const mesh = new T.Mesh(geo, material); mesh.receiveShadow = true; mesh.frustumCulled = false; parent.add(mesh);
  const metal = new T.MeshStandardMaterial({ color: 0x858d91, metalness: 0.78, roughness: 0.58 });
  const rnd = random(4421);
  for (let i = 0; i < 7; i++) {
    const a = rnd() * Math.PI * 2, r = 238 + rnd() * 65, x = Math.sin(a) * r, z = Math.cos(a) * r;
    const h = relief(x * 0.018, z * 0.018) - 3;
    const mast = new T.Mesh(new T.CylinderGeometry(0.22, 0.38, 7 + rnd() * 7, 7), metal);
    mast.position.set(x, h + 4, z); mast.castShadow = true; parent.add(mast);
    const beam = new T.Mesh(new T.BoxGeometry(3.2, 0.22, 0.28), metal);
    beam.position.set(x, h + 6, z); beam.rotation.y = a; parent.add(beam);
  }
  return mesh;
}
function seaRing(parent) {
  const geo = new T.RingGeometry(350, 1120, 240, 12).rotateX(-Math.PI / 2);
  const mat = new T.MeshPhysicalMaterial({ color: 0x187d9c, metalness: 0.2, roughness: 0.22, clearcoat: 0.92, clearcoatRoughness: 0.12, side: T.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSeaTime = { value: 0 }; shader.uniforms.uSeaSun = { value: new T.Vector3(0, 1, 0) }; mat.userData.shader = shader;
    shader.vertexShader = 'uniform float uSeaTime; varying vec3 vSeaWorld;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float swell=sin(position.x*.018+uSeaTime*.62)*.72+cos(position.z*.026-uSeaTime*.48)*.42+sin((position.x+position.z)*.011+uSeaTime*.31)*.34;
      transformed.y+=swell;
      vSeaWorld=(modelMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader = 'uniform vec3 uSeaSun; varying vec3 vSeaWorld;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 seaN=normalize(cross(dFdx(vSeaWorld),dFdy(vSeaWorld)));
      vec3 seaV=normalize(cameraPosition-vSeaWorld);
      float fres=pow(1.-max(0.,dot(abs(seaN),seaV)),3.);
      float glint=pow(max(0.,dot(reflect(-seaV,seaN),normalize(uSeaSun))),54.);
      float foam=smoothstep(.86,1.,sin(vSeaWorld.x*.07+sin(vSeaWorld.z*.05)+uSeaTime*1.7))*0.09;
      outgoingLight=mix(outgoingLight,vec3(.24,.69,.79),.18+fres*.43)+vec3(.7,.87,1.)*(glint*.7+foam);
      #include <opaque_fragment>`);
  };
  const mesh = new T.Mesh(geo, mat); mesh.position.y = -1.6; mesh.receiveShadow = true; mesh.userData.sea = true; parent.add(mesh);
  return (t, sun) => { if (mat.userData.shader) { mat.userData.shader.uniforms.uSeaTime.value = t; mat.userData.shader.uniforms.uSeaSun.value.copy(sun); } };
}
const cloudVertex = `varying vec3 vCloudDir; void main(){vCloudDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const cloudFragment = `precision highp float;
uniform float uTime,uDensity,uSteps; uniform vec3 uCamera,uSun,uSky,uHorizon; varying vec3 vCloudDir;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float density(vec3 p){vec3 q=p*.026+vec3(uTime*.006,0.,uTime*.003);float n=n3(q)*.65+n3(q*2.03)*.25+n3(q*4.1)*.1;float shape=smoothstep(.47,.69,n);float base=smoothstep(68.,82.,p.y)*(1.-smoothstep(112.,128.,p.y));return shape*base*uDensity;}
void main(){
 vec3 rd=normalize(vCloudDir),ro=uCamera; if(rd.y<.025){gl_FragColor=vec4(0.);return;}
 float a=(70.-ro.y)/rd.y,b=(126.-ro.y)/rd.y;float start=max(0.,a),finish=min(540.,b);if(finish<=start){gl_FragColor=vec4(0.);return;}
 float trans=1.;vec3 light=vec3(0.);float steps=clamp(uSteps,5.,15.),stepLen=(finish-start)/steps;
 for(int i=0;i<15;i++){if(float(i)>=steps)break;vec3 p=ro+rd*(start+(float(i)+.5)*stepLen);float d=density(p);if(d>.01){float sunDot=max(0.,dot(rd,uSun));vec3 cloud=mix(uHorizon,uSky,.36)+vec3(1.,.79,.58)*pow(sunDot,5.)*.35;float alpha=1.-exp(-d*stepLen*.024);light+=trans*cloud*alpha;trans*=1.-alpha;if(trans<.035)break;}}
 float alpha=1.-trans;gl_FragColor=vec4(light,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function volumetricClouds(parent) {
  const mat = new T.ShaderMaterial({ uniforms: { uTime:{value:0},uDensity:{value:.92},uSteps:{value:10},uCamera:{value:new T.Vector3()},uSun:{value:vec(0,1,0)},uSky:{value:new T.Color(0x7db9e8)},uHorizon:{value:new T.Color(0xffb18a)} }, vertexShader:cloudVertex, fragmentShader:cloudFragment, transparent:true, depthWrite:false, side:T.BackSide, blending:T.NormalBlending });
  const mesh = new T.Mesh(new T.SphereGeometry(540,48,32),mat); mesh.renderOrder=2; parent.add(mesh);
  return (t,camera,sun,sky,horizon,quality=1)=>{mat.uniforms.uTime.value=t;mat.uniforms.uCamera.value.copy(camera);mat.uniforms.uSun.value.copy(sun);mat.uniforms.uSky.value.copy(sky);mat.uniforms.uHorizon.value.copy(horizon);mat.uniforms.uSteps.value=quality<.7?6:quality<.95?10:15;mat.uniforms.uDensity.value=quality<.7?.76:quality<.95?.9:.98;};
}
export function cinematicEnvironment(scene, background) {
  const mountains = mountainRing(background), seaUpdate = seaRing(background), cloudsUpdate = volumetricClouds(background);
  const sun = new T.Vector3(0,1,0);
  return { update(t,camera,sunDirection,sky,horizon,quality=1) {
    const localCamera = camera.position.clone().sub(background.position);
    sun.copy(sunDirection).normalize();
    seaUpdate(t,sun);
    cloudsUpdate(t,localCamera,sun,sky,horizon,quality);
    mountains.visible = true;
  }};
}

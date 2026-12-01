(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,99942,e=>{"use strict";let t,r;var i=e.i(43476),n=e.i(71645),o=e.i(75056),a=e.i(38408),s=e.i(31067),u=e.i(90072),v=e.i(98903);let l={uniforms:{tDiffuse:{value:null},h:{value:1/512}},vertexShader:`
      varying vec2 vUv;

      void main() {

        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

      }
  `,fragmentShader:`
    uniform sampler2D tDiffuse;
    uniform float h;

    varying vec2 vUv;

    void main() {

    	vec4 sum = vec4( 0.0 );

    	sum += texture2D( tDiffuse, vec2( vUv.x - 4.0 * h, vUv.y ) ) * 0.051;
    	sum += texture2D( tDiffuse, vec2( vUv.x - 3.0 * h, vUv.y ) ) * 0.0918;
    	sum += texture2D( tDiffuse, vec2( vUv.x - 2.0 * h, vUv.y ) ) * 0.12245;
    	sum += texture2D( tDiffuse, vec2( vUv.x - 1.0 * h, vUv.y ) ) * 0.1531;
    	sum += texture2D( tDiffuse, vec2( vUv.x, vUv.y ) ) * 0.1633;
    	sum += texture2D( tDiffuse, vec2( vUv.x + 1.0 * h, vUv.y ) ) * 0.1531;
    	sum += texture2D( tDiffuse, vec2( vUv.x + 2.0 * h, vUv.y ) ) * 0.12245;
    	sum += texture2D( tDiffuse, vec2( vUv.x + 3.0 * h, vUv.y ) ) * 0.0918;
    	sum += texture2D( tDiffuse, vec2( vUv.x + 4.0 * h, vUv.y ) ) * 0.051;

    	gl_FragColor = sum;

    }
  `},c={uniforms:{tDiffuse:{value:null},v:{value:1/512}},vertexShader:`
    varying vec2 vUv;

    void main() {

      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

    }
  `,fragmentShader:`

  uniform sampler2D tDiffuse;
  uniform float v;

  varying vec2 vUv;

  void main() {

    vec4 sum = vec4( 0.0 );

    sum += texture2D( tDiffuse, vec2( vUv.x, vUv.y - 4.0 * v ) ) * 0.051;
    sum += texture2D( tDiffuse, vec2( vUv.x, vUv.y - 3.0 * v ) ) * 0.0918;
    sum += texture2D( tDiffuse, vec2( vUv.x, vUv.y - 2.0 * v ) ) * 0.12245;
    sum += texture2D( tDiffuse, vec2( vUv.x, vUv.y - 1.0 * v ) ) * 0.1531;
    sum += texture2D( tDiffuse, vec2( vUv.x, vUv.y ) ) * 0.1633;
    sum += texture2D( tDiffuse, vec2( vUv.x, vUv.y + 1.0 * v ) ) * 0.1531;
    sum += texture2D( tDiffuse, vec2( vUv.x, vUv.y + 2.0 * v ) ) * 0.12245;
    sum += texture2D( tDiffuse, vec2( vUv.x, vUv.y + 3.0 * v ) ) * 0.0918;
    sum += texture2D( tDiffuse, vec2( vUv.x, vUv.y + 4.0 * v ) ) * 0.051;

    gl_FragColor = sum;

  }
  `},f=n.forwardRef(({scale:e=10,frames:t=1/0,opacity:r=1,width:i=1,height:o=1,blur:f=1,near:m=0,far:d=10,resolution:x=512,smooth:h=!0,color:p="#000000",depthWrite:g=!1,renderOrder:y,...U},D)=>{let M,j,b=n.useRef(null),w=(0,a.f)(e=>e.scene),S=(0,a.f)(e=>e.gl),P=n.useRef(null);i*=Array.isArray(e)?e[0]:e||1,o*=Array.isArray(e)?e[1]:e||1;let[A,E,R,T,C,I,z]=n.useMemo(()=>{let e=new u.qL(x,x),t=new u.qL(x,x);t.texture.generateMipmaps=e.texture.generateMipmaps=!1;let r=new u.CQ(i,o).rotateX(Math.PI/2),n=new u.kE(r),a=new u.QQ;a.depthTest=a.depthWrite=!1,a.onBeforeCompile=e=>{e.uniforms={...e.uniforms,ucolor:{value:new u.Es(p)}},e.fragmentShader=e.fragmentShader.replace("void main() {",`uniform vec3 ucolor;
           void main() {
          `),e.fragmentShader=e.fragmentShader.replace("vec4( vec3( 1.0 - fragCoordZ ), opacity );","vec4( ucolor * fragCoordZ * 2.0, ( 1.0 - fragCoordZ ) * 1.0 );")};let s=new u.Zg(l),v=new u.Zg(c);return v.depthTest=s.depthTest=!1,[e,r,a,n,s,v,t]},[x,i,o,e,p]),F=e=>{T.visible=!0,T.material=C,C.uniforms.tDiffuse.value=A.texture,C.uniforms.h.value=e/256,S.setRenderTarget(z),S.render(T,P.current),T.material=I,I.uniforms.tDiffuse.value=z.texture,I.uniforms.v.value=e/256,S.setRenderTarget(A),S.render(T,P.current),T.visible=!1},k=0;return(0,v.f)(()=>{P.current&&(1/0===t||k<t)&&(k++,M=w.background,j=w.overrideMaterial,b.current.visible=!1,w.background=null,w.overrideMaterial=R,S.setRenderTarget(A),S.render(w,P.current),F(f),h&&F(.4*f),S.setRenderTarget(null),b.current.visible=!0,w.overrideMaterial=j,w.background=M)}),n.useImperativeHandle(D,()=>b.current,[]),n.createElement("group",(0,s.f)({"rotation-x":Math.PI/2},U,{ref:b}),n.createElement("mesh",{renderOrder:y,geometry:E,scale:[1,-1,1],rotation:[-Math.PI/2,0,0]},n.createElement("meshBasicMaterial",{transparent:!0,map:A.texture,opacity:r,depthWrite:g})),n.createElement("orthographicCamera",{ref:P,args:[-i/2,i/2,o/2,-o/2,m,d]}))});e.i(46607);var m=e.i(40462),d=e.i(65747),x=e.i(13426);let h=new u.Pg(1,0).getAttribute("position"),p=Array.from({length:h.count/3},(e,t)=>{let[r,i,n]=[0,1,2].map(e=>new u.cE().fromBufferAttribute(h,3*t+e)),o=r.clone().add(i).add(n).divideScalar(3),a=i.clone().sub(r).cross(n.clone().sub(r)).normalize(),s=r.clone().sub(o).normalize();return{normal:a,center:o,up:s}}),g=(t=Array(p.length).fill(0),r=1,p.forEach((e,i)=>{if(t[i])return;let n=p.findIndex(t=>-.999>t.normal.dot(e.normal));t[i]=r,t[n]=21-r,r++}),t),y=Object.fromEntries(g.map((e,t)=>[e,t])),U=[[.5,.1],[.07,.85],[.93,.85]],D=[.5,(.95+.85)/3],M=new Float32Array(p.flatMap((e,t)=>U.flatMap(([e,r])=>[(t%5+e)/5,1-(Math.floor(t/5)+r)/4])));function j(e,t,r){var i;let n,o,a,s,v=r.position.clone().sub(t.getWorldPosition(new u.cE)).normalize(),l=new u.cE(0,1,0).applyQuaternion(r.quaternion);return i=p[y[e]],n=new u.as().setFromUnitVectors(i.normal,v),o=i.up.clone().applyQuaternion(n),a=l.clone().addScaledVector(v,-l.dot(v)).normalize(),s=Math.atan2(o.clone().cross(a).dot(v),o.dot(a)),new u.as().setFromAxisAngle(v,s).multiply(n)}let b=2*Math.PI,w=new u.Es("#d4a24c"),S=new u.Es("#b3261e");function P({roll:e,reduceMotion:t,onSettled:r,onRequestRoll:o}){let s=(0,n.useRef)(null),v=(0,n.useRef)(null),l=(0,a.f)(e=>e.camera),c=(0,a.f)(e=>e.invalidate),[f,h]=(0,n.useState)(!1);(0,x.f)(f);let p=(0,n.useMemo)(()=>{let e,t;return(e=document.createElement("canvas")).width=1280,e.height=1024,(t=e.getContext("2d")).fillStyle="#2a1410",t.fillRect(0,0,e.width,e.height),t.strokeStyle=t.fillStyle="#d4a24c",t.lineWidth=4,t.font="bold 80px Georgia, serif",t.textAlign="center",t.textBaseline="middle",g.forEach((e,r)=>{let i=256*Math.floor(r/5),n=r%5*256+256*D[0],o=i+256*D[1];for(let[e,r]of(t.beginPath(),U))t.lineTo(n+(e-D[0])*225.28,o+(r-D[1])*225.28);t.closePath(),t.stroke(),t.fillText(String(e),n,o),(6===e||9===e)&&t.fillRect(n-18,o+34,36,5)}),e},[]);return(0,n.useLayoutEffect)(()=>{s.current.quaternion.copy(j(20,s.current,l)),c()},[l,c]),(0,d.f)(()=>{if(!e)return;let i=s.current,n=new u.FS().setFromQuaternion(j(e.d20,i,l)),o=m.f.timeline({onUpdate:c,onComplete:r});t?o.set(i.rotation,{x:n.x,y:n.y,z:n.z}):(i.rotation.set(i.rotation.x%b,i.rotation.y%b,i.rotation.z%b),o.to(i.position,{y:1.2,duration:.35,ease:"power2.out"}).to(i.rotation,{x:n.x+2*b,y:n.y+b,z:n.z,duration:1.3,ease:"power3.out"},"<").to(i.position,{y:0,duration:.6,ease:"bounce.out"},"-=0.6"),(e.crit||e.fumble)&&(v.current.emissive.copy(e.crit?w:S),o.to(v.current,{emissiveIntensity:1.2,duration:.15,yoyo:!0,repeat:1})))},{dependencies:[e?.id]}),(0,i.jsxs)("mesh",{ref:s,onClick:o,onPointerOver:e=>{e.stopPropagation(),h(!0)},onPointerOut:()=>h(!1),children:[(0,i.jsx)("icosahedronGeometry",{args:[.8,0],children:(0,i.jsx)("bufferAttribute",{attach:"attributes-uv",args:[M,2]})}),(0,i.jsx)("meshStandardMaterial",{ref:v,roughness:.35,metalness:.3,emissive:"#000",emissiveIntensity:0,children:(0,i.jsx)("canvasTexture",{attach:"map",args:[p],colorSpace:u.nj,anisotropy:4})})]})}let A=Array.from({length:8},(e,t)=>t/8*Math.PI*2);function E({trigger:e,...t}){let r=(0,n.useRef)(null),o=(0,n.useRef)(null),s=(0,a.f)(e=>e.camera),u=(0,a.f)(e=>e.invalidate),v=Math.min(1,(0,a.f)(e=>e.viewport.width)/4.5,(0,a.f)(e=>e.size.height)/1e3);return(0,d.f)(()=>{t.reduceMotion||m.f.timeline({onUpdate:()=>u(),scrollTrigger:{trigger:e.current,start:"top top",end:"+=120%",pin:!0,scrub:1}}).from(s.position,{z:10,ease:"none"}).from(r.current,{intensity:0,ease:"none"},"<").from(o.current.rotation,{y:-Math.PI,ease:"none"},"<")},{dependencies:[t.reduceMotion],revertOnUpdate:!0}),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)("ambientLight",{intensity:.3}),(0,i.jsx)("directionalLight",{position:[2,4,5],intensity:1.5}),(0,i.jsx)("pointLight",{ref:r,position:[-2.5,1.5,2],intensity:25,color:"#ff8a3d"}),(0,i.jsxs)("group",{scale:v,"position-y":.25,children:[(0,i.jsx)(P,{...t}),(0,i.jsxs)("group",{ref:o,"position-y":-1.05,children:[(0,i.jsxs)("mesh",{"rotation-x":-Math.PI/2,children:[(0,i.jsx)("torusGeometry",{args:[1.25,.015,6,64]}),(0,i.jsx)(R,{})]}),(0,i.jsxs)("mesh",{"rotation-x":-Math.PI/2,children:[(0,i.jsx)("torusGeometry",{args:[1.45,.015,6,64]}),(0,i.jsx)(R,{})]}),A.map(e=>(0,i.jsxs)("mesh",{position:[1.35*Math.cos(e),0,1.35*Math.sin(e)],"rotation-y":-e,children:[(0,i.jsx)("boxGeometry",{args:[.05,.02,.14]}),(0,i.jsx)(R,{})]},e))]}),(0,i.jsx)(f,{"position-y":-1.1,opacity:.6,blur:2.5,scale:6,far:3})]})]})}function R(){return(0,i.jsx)("meshStandardMaterial",{color:"#d4a24c",emissive:"#d4a24c",emissiveIntensity:.6,metalness:.5,roughness:.4})}e.s(["default",0,function(e){return(0,i.jsx)("div",{className:"absolute inset-0",children:(0,i.jsx)(o.f,{frameloop:"demand",dpr:[1,2],camera:{position:[0,0,5.5],fov:40},children:(0,i.jsx)(E,{...e})})})}],99942)},3550,function(e){e.n(e.i(99942))}]);
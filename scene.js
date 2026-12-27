"use strict";
(() => {
  const frame = document.querySelector(".core-stage");
  const canvas = document.querySelector("#security-core");
  const control = document.querySelector("#motion-control");
  if (!frame || !canvas || !control) return;
  let ctx;
  try {ctx=canvas.getContext("2d",{alpha:true});} catch (_) {return;}
  if(!ctx) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let width=0,height=0,dpr=1,last=0,raf=0,inView=true,paused=reduce.matches;
  let pitch=0,yaw=0,targetX=0,targetY=0,t=0;
  const TAU=Math.PI*2;
  const shield=[[-.76,.58,0],[0,.92,0],[.76,.58,0],[.67,-.15,0],[.38,-.61,0],[0,-.86,0],[-.38,-.61,0],[-.67,-.15,0]];
  const stars=Array.from({length:72},(_,i)=>({a:i*2.39996,y:1-2*(i+.5)/72,r:1.62+(i%7)*.09}));
  function rot(p,rx,ry,rz=0){
    let [x,y,z]=p;
    let c=Math.cos(rx),s=Math.sin(rx);[y,z]=[y*c-z*s,y*s+z*c];
    c=Math.cos(ry);s=Math.sin(ry);[x,z]=[x*c+z*s,-x*s+z*c];
    c=Math.cos(rz);s=Math.sin(rz);[x,y]=[x*c-y*s,x*s+y*c];
    return [x,y,z];
  }
  function project(p){
    const [x,y,z]=p;
    const f=4.9/(4.9-z);
    const size=Math.min(width,height)*.227;
    return [width*.5+x*size*f,height*.48-y*size*f,z,f];
  }
  function view(p){return rot(p,pitch+.07,yaw-.12);}
  function line(points,color,lw=1,closed=false){
    if(points.length<2)return;
    ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);
    if(closed)ctx.closePath();
    ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.stroke();
  }
  function dot(p,r,color,glow=false){
    if(glow){ctx.shadowBlur=12;ctx.shadowColor="#19e8c0";}
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(p[0],p[1],r,0,TAU);ctx.fill();ctx.shadowBlur=0;
  }
  function face(points,fill,stroke){
    ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
    points.slice(1).forEach(p=>ctx.lineTo(p[0],p[1]));ctx.closePath();
    ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=1.4;ctx.stroke();
  }
  function paint(){
    if(!width||!height)return;
    ctx.clearRect(0,0,width,height);
    const cx=width*.5,cy=height*.48,R=Math.min(width,height)*.44;
    const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,R);
    glow.addColorStop(0,"rgba(19,140,125,.18)");glow.addColorStop(.50,"rgba(12,71,77,.16)");glow.addColorStop(1,"rgba(6,11,19,0)");
    ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
    // Actual 3D world: a shield extrusion and three differently oriented orbital rings.
    const trails=[];
    const orbit=(radius,rx,ry,rz,phase,color) => {
      const points=Array.from({length:97},(_,i)=>{
        const a=i/96*TAU; return project(view(rot([radius*Math.cos(a),radius*Math.sin(a),0],rx,ry,rz)));
      });
      for(let i=0;i<points.length-1;i++){
        let mid=(points[i][2]+points[i+1][2])/2;
        trails.push({p:[points[i],points[i+1]],z:mid,color,front:mid>0});
      }
      const a=phase;
      trails.push({sat:project(view(rot([radius*Math.cos(a),radius*Math.sin(a),0],rx,ry,rz))),z:project(view(rot([radius*Math.cos(a),radius*Math.sin(a),0],rx,ry,rz)))[2]});
    };
    orbit(1.46,.59,.90,.15,t*.39,"#2dbca6");
    orbit(1.67,1.05,-.42,-.62,-t*.25+2.3,"#52d8c2");
    orbit(1.83,.80,1.25,.90,t*.20+4,"#1c7e80");
    function renderTrail(back){
      for(const item of trails){
        if((item.z<=0)!==back)continue;
        if(item.sat){dot(item.sat,2.4*item.sat[3],back?"#4caaa2":"#bfffee",!back);continue;}
        ctx.globalAlpha=item.front ? .7 : .24;line(item.p,item.color,item.front?1.3:.9);ctx.globalAlpha=1;
      }
    }
    stars.map(s=>{const co=Math.sqrt(Math.max(0,1-s.y*s.y));return project(view([s.r*co*Math.cos(s.a),s.y*s.r,s.r*co*Math.sin(s.a)]))}).sort((a,b)=>a[2]-b[2]).forEach((p,i)=>dot(p,.7+p[3]*.45,p[2]>0?"rgba(128,246,225,.55)":"rgba(110,180,184,.23)",false));
    renderTrail(true);
    const coreRot=p=>view(rot(p,-.03,Math.sin(t*.28)*.16-.24,.02));
    const front=shield.map(([x,y])=>project(coreRot([x,y,.17])));
    const back=shield.map(([x,y])=>project(coreRot([x,y,-.23])));
    const sideFaces=shield.map((_,i)=>{const j=(i+1)%shield.length;let poly=[front[i],front[j],back[j],back[i]];return{poly,z:poly.reduce((s,p)=>s+p[2],0)/4}});
    sideFaces.sort((a,b)=>a.z-b.z);
    face(back,"rgba(8,28,38,.97)","#207e80");
    sideFaces.forEach((side,i)=>face(side.poly,i%2===0?"#0a3940":"#103037","#2b9994"));
    const grad=ctx.createLinearGradient(cx-R*.45,cy-R*.4,cx+R*.45,cy+R*.5);
    grad.addColorStop(0,"#276c68");grad.addColorStop(.45,"#0b2936");grad.addColorStop(1,"#091620");
    ctx.shadowBlur=22;ctx.shadowColor="rgba(22,210,181,.55)";face(front,grad,"#82f5d8");ctx.shadowBlur=0;
    const inner=shield.map(([x,y])=>project(coreRot([x*.83,y*.83,.19])));
    line(inner,"rgba(153,255,226,.30)",1.2,true);
    // Facet seams: front centre and edges. Abstract glyph only, no data readout.
    const center=project(coreRot([0,.035,.22]));
    [0,2,4,6].forEach(i=>line([inner[i],center],"rgba(79,160,154,.23)",1));
    const glyph=[[-.37,.02,.24],[-.11,-.23,.24],[.38,.25,.24]].map(coreRot).map(project);
    ctx.shadowBlur=13;ctx.shadowColor="#65fed1";ctx.lineCap="round";ctx.lineJoin="round";line(glyph,"#a5ffe4",5.2);ctx.shadowBlur=0;
    renderTrail(false);
  }
  function resize(){
    const box=canvas.getBoundingClientRect();width=Math.max(1,box.width);height=Math.max(1,box.height);
    dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);paint();
  }
  function loop(now){
    raf=0;
    if(paused||!inView||document.hidden)return;
    const dt=Math.min(50,now-last||16);
    if(now-last>=32){t+=dt*.001;pitch+=(targetY-pitch)*.09;yaw+=(targetX-yaw)*.09;last=now;paint();}
    raf=requestAnimationFrame(loop);
  }
  function update(){
    if(raf)cancelAnimationFrame(raf);raf=0;
    control.textContent=paused?"Play motion":"Pause motion";
    control.setAttribute("aria-pressed",String(paused));
    if(!paused&&inView&&!document.hidden){last=performance.now();raf=requestAnimationFrame(loop);}
    else {pitch=0;yaw=0;targetX=0;targetY=0;paint();}
  }
  try {
    frame.classList.add("has-scene");resize();
    if("ResizeObserver" in window)new ResizeObserver(resize).observe(canvas);
    else window.addEventListener("resize",resize,{passive:true});
    if("IntersectionObserver" in window)new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;update();},{threshold:.02}).observe(frame);
    frame.addEventListener("pointermove",e=>{if(paused||e.pointerType==="touch")return;const b=canvas.getBoundingClientRect();targetX=Math.max(-.3,Math.min(.3,((e.clientX-b.left)/b.width-.5)*.6));targetY=Math.max(-.22,Math.min(.22,((e.clientY-b.top)/b.height-.5)*-.44));},{passive:true});
    frame.addEventListener("pointerleave",()=>{targetX=0;targetY=0;});
    control.addEventListener("click",()=>{paused=!paused;update();});
    reduce.addEventListener?.("change",()=>{paused=reduce.matches;update();});
    document.addEventListener("visibilitychange",update);
    control.hidden=false;update();
  }catch(_){frame.classList.remove("has-scene");control.hidden=true;if(raf)cancelAnimationFrame(raf);}
})();

/* ---------------- "ทดนอกกล่อง" (user 27 Dec 2026, ทวทว) ----------------
   A tick button in the ✎ ทด box (both ⌨ พิมพ์ and ✍ เขียน). While it is on, the whole question page is a scratch sheet:
     เขียน = one finger / pen / left-drag draws anywhere · tap still picks a choice or presses a button
     พิมพ์  = tap (or drag a width) anywhere makes a text box · the A–E circle still picks the choice
     the page scrolls only with 2 fingers, wheel / touchpad or keyboard
   Kept after answering and next time the question is opened (per question + Phase, same as the ✎ ทด box; a Legendary paper has its own sheet, so an exam
   never shows marks from practice). Removed only by "ล้างนอกกล่อง" or "ทำข้อนี้ใหม่" (redoQ → oxWipe).
   Every stroke / text box is anchored to the nearest part of the question (stem, picture, each choice, each explanation section) — so it stays on that
   choice after the answer opens or on another screen size. Stored in `ink` under <ward>|out<phase>|<uid> = {s:[strokes],t:[text boxes],ts} (same sync as handwriting). */
const OX={on:false,mode:"type",tool:"pen",c:"red",key:"",hist:[],lay:null,nodes:{},bound:false};
const OXC={ink:"var(--ink)",red:"var(--wrong)",blue:"#2F6BD8"};
const oxK0=q=>view==="exam"&&P_().leg?`${ward}|outL${P_().leg.id}|${q.uid}`:view==="lrev"?`${ward}|outL${String(st.legSel).split("|").slice(2).join("|")}|${q.uid}`:`${ward}|out${isSess()?P_().sess.ph:ph()}|${q.uid}`;
const oxK=q=>view==="pq"?pqAs(()=>oxK0(q)):oxK0(q);
const oxHasK=k=>{const d=ink[k];return !!(d&&((d.s&&d.s.length)||(d.t&&d.t.length)));};
const oxHas=q=>oxHasK(oxK(q));
/* same question redrawn while the mode is on (e.g. a choice was picked) → the ✎ ทด box stays open */
const oxOpen=q=>OX.on&&OX.key===oxK(q);
/* data */
let oxT=null,oxTK="";
function oxFlush(){if(!oxT)return;clearTimeout(oxT);oxT=null;saveInk(oxTK);}
function oxSave(){const d=ink[OX.key];if(d)d.ts=now();if(oxT&&oxTK!==OX.key)oxFlush();clearTimeout(oxT);oxTK=OX.key;oxT=setTimeout(oxFlush,500);oxUI();}
addEventListener("pagehide",oxFlush);document.addEventListener("visibilitychange",()=>{if(document.hidden)oxFlush();});
const oxD=()=>{const d=ink[OX.key]||(ink[OX.key]={s:[],t:[],ts:now()});d.s=d.s||[];d.t=d.t||[];return d;};
const oxSnap=()=>{const d=ink[OX.key]||{};OX.hist.push(JSON.stringify({s:d.s||[],t:d.t||[]}));if(OX.hist.length>40)OX.hist.shift();};
function oxUndo(){oxBlur();if(!OX.hist.length)return;const o=JSON.parse(OX.hist.pop()),d=oxD();d.s=o.s;d.t=o.t;oxSave();oxPaint();}
function oxWipe(q){const k=oxK(q);if(!oxHasK(k))return;if(oxT&&oxTK===k){clearTimeout(oxT);oxT=null;}ink[k]={s:[],t:[],ts:now()};saveInk(k);if(OX.key===k)OX.hist=[];}
async function oxClear(){oxBlur();if(!oxHasK(OX.key)){toast("ข้อนี้ยังไม่มีอะไรทดไว้นอกกล่อง");return;}const k=OX.key;
  if(!await uiAsk("ล้างทุกอย่างที่พิมพ์และเขียนไว้นอกกล่องของข้อนี้?\n(ที่ทดไว้ในกล่องไม่หาย)",{ok:"ล้างนอกกล่อง"})||OX.key!==k)return;oxSnap();const d=oxD();d.s=[];d.t=[];oxSave();oxPaint();}
/* geometry: the layer covers the page width × #main; every position below is in layer px */
const oxMain=()=>$("main");
function oxFit(){const L=OX.lay,m=oxMain().getBoundingClientRect(),r=L.getBoundingClientRect(),W=document.documentElement.clientWidth;
  const x=-r.left,y=m.top-r.top;if(Math.abs(x)>.5)L.style.left=(parseFloat(L.style.left)||0)+x+"px";if(Math.abs(y)>.5)L.style.top=(parseFloat(L.style.top)||0)+y+"px";
  if(L._w!==W){L._w=W;L.style.width=W+"px";}const h=Math.round(m.height);if(L._h!==h){L._h=h;L.style.height=h+"px";}}
function oxAnch(){const M=oxMain(),lr=OX.lay.getBoundingClientRect(),o=[],add=(k,e)=>{if(!e)return;const r=e.getBoundingClientRect();if(r.width)o.push({k,x:r.left-lr.left,y:r.top-lr.top,w:r.width,h:r.height});};
  add("head",M.querySelector(":scope>.qhead"));add("tags",M.querySelector(":scope>.ttags"));add("stem",M.querySelector(":scope>.stem"));
  M.querySelectorAll(":scope>.stem-img .spr,:scope>.stem-img>img").forEach((e,i)=>add("img"+i,e));add("gray",M.querySelector(":scope>.gbox"));
  M.querySelectorAll(":scope>.opts>.opt").forEach(e=>add("o"+e.dataset.i,e));add("gap",M.querySelector(":scope>.oxgap"));
  add("v",M.querySelector(":scope>.exp>.verdict"));
  M.querySelectorAll(":scope>.exp>.sec").forEach(e=>{const h=e.querySelector("h3");add("s:"+(h?h.textContent:""),e);});return o;}
const oxNear=(A,y)=>{let b=null,bd=1e9;A.forEach(a=>{const d=y<a.y?a.y-y:y>a.y+a.h?y-a.y-a.h:0;if(d<=bd){bd=d;b=a;}});return b;};
/* same width as when it was made → exact place; other width → scaled, kept level with the same spot of that part */
function oxMap(a,o,cy){const same=Math.abs(a.w-o.w)<2,k=same?1:a.w/o.w,r=a.k==="gap"||!o.h?k:a.h/o.h;return {k,f:same?(x,y)=>[a.x+x,a.y+y]:(x,y)=>[a.x+x*k,a.y+cy*r+(y-cy)*k]};}
const oxCy=p=>{let a=1e9,b=-1e9;for(let i=1;i<p.length;i+=2){if(p[i]<a)a=p[i];if(p[i]>b)b=p[i];}return (a+b)/2;};
const oxR=v=>Math.round(v*2)/2;
function oxLine(p,c,w){const q=p.length===2?p.concat([p[0]+.6,p[1]]):p;let d="M"+q[0].toFixed(1)+" "+q[1].toFixed(1);for(let i=2;i<q.length;i+=2)d+="L"+q[i].toFixed(1)+" "+q[i+1].toFixed(1);
  return `<path d="${d}" style="stroke:${OXC[c]||OXC.ink};stroke-width:${w.toFixed(2)}"/>`;}
function oxStrokes(A){const by={};A.forEach(a=>by[a.k]=a);return ((ink[OX.key]||{}).s||[]).map((s,i)=>{const a=by[s.a];if(!a)return null;const m=oxMap(a,s,oxCy(s.p)),p=[];for(let j=0;j<s.p.length;j+=2){const z=m.f(s.p[j],s.p[j+1]);p.push(z[0],z[1]);}return {i,c:s.c,w:(s.z||2.6)*Math.max(.7,Math.min(1.2,m.k)),p};}).filter(Boolean);}
let oxRaf=0;const oxRq=()=>{if(!oxRaf&&OX.lay&&OX.lay.isConnected)oxRaf=requestAnimationFrame(()=>{oxRaf=0;oxPaint();});};
function oxPaint(){const L=OX.lay;if(!L||!L.isConnected)return;const d=ink[OX.key]||{},M=oxMain(),g=M.querySelector(":scope>.oxgap");
  /* marks made below the choices before answering: the explanation opens under them, not on top of them */
  if(g){let m=0;if(M.querySelector(":scope>.exp")){const gw=g.clientWidth,k=w=>Math.abs(gw-w)<2?1:gw/w;(d.s||[]).forEach(s=>{if(s.a==="gap")for(let i=1;i<s.p.length;i+=2)m=Math.max(m,s.p[i]*k(s.w));});(d.t||[]).forEach(t=>{if(t.a==="gap")m=Math.max(m,t.y*k(t.w)+(t.bh||30));});}
    const hh=m>20?Math.ceil(m-12):0;if(g._h!==hh){g._h=hh;g.style.height=hh+"px";}}
  oxFit();const A=oxAnch();L.firstElementChild.innerHTML=oxStrokes(A).map(s=>oxLine(s.p,s.c,s.w)).join("");
  const by={};A.forEach(a=>by[a.k]=a);const live={};
  (d.t||[]).forEach(t=>{const a=by[t.a];if(!a)return;live[t.id]=1;let n=OX.nodes[t.id];if(!n)n=oxNode(t);if(n._lift)return;n._t=t;if(n.ta.value!==t.v&&document.activeElement!==n.ta)n.ta.value=t.v;n.style.color=OXC[t.c]||OXC.ink;
    const m=oxMap(a,t,t.y+15),z=m.f(t.x,t.y);oxPlace(n,z[0],z[1],t.tw?t.tw*m.k:0);});
  Object.keys(OX.nodes).forEach(id=>{if(!live[id]){const n=OX.nodes[id];delete OX.nodes[id];n.remove();}});}
/* text boxes */
let oxCtx=null;
function oxPlace(n,x,y,tw){const W=OX.lay._w||innerWidth,ta=n.ta;x=Math.max(2,Math.min(x,W-(tw?Math.min(tw,120):90)));y=Math.max(0,y);n.style.left=x+"px";n.style.top=y+"px";
  if(!oxCtx)oxCtx=document.createElement("canvas").getContext("2d");const cs=getComputedStyle(ta);oxCtx.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const need=tw||Math.max(44,...ta.value.split("\n").map(l=>oxCtx.measureText(l).width+22));ta.style.width=Math.max(44,Math.min(need,W-x-6))+"px";ta.style.height="0px";ta.style.height=Math.max(28,ta.scrollHeight+2)+"px";}
function oxNode(t){const n=document.createElement("div");n.className="oxt";n.innerHTML=`<textarea rows="1" spellcheck="false" autocapitalize="off" aria-label="ข้อความที่ทดไว้นอกกล่อง"></textarea><button type="button" class="oxx" aria-label="ลบกล่องข้อความนี้">×</button>`;
  const ta=n.ta=n.firstElementChild;ta.value=t.v;ta.tabIndex=-1;n._t=t;OX.nodes[t.id]=n;OX.lay.appendChild(n);
  ta.addEventListener("focus",()=>{n.classList.add("ed");n._v=n._t.v;n._snap=JSON.stringify({s:oxD().s,t:oxD().t});});
  ta.addEventListener("input",()=>{const d=oxD(),o=d.t.find(x=>x.id===t.id);if(!o)return;o.v=ta.value;n._t=o;oxPaint();o.bh=n.offsetHeight;oxSave();});
  ta.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();ta.blur();}e.stopPropagation();});
  ta.addEventListener("blur",()=>{n.classList.remove("ed");const d=oxD();if(!ta.value.trim()){d.t=d.t.filter(x=>x.id!==t.id);if(n._new)OX.hist.pop();else if(n._snap)OX.hist.push(n._snap);oxSave();if(n.isConnected)oxPaint();}
    else if(!n._new&&n._v!==ta.value)OX.hist.push(n._snap);n._new=0;});
  return n;}
function oxBlur(){const a=document.activeElement;if(a&&a.closest&&a.closest(".oxt")){a.blur();return true;}return false;}
function oxNew(x,y,tw){const a=oxNear(oxAnch(),y+15);if(!a)return;oxSnap();const t={id:now().toString(36)+Math.random().toString(36).slice(2,5),a:a.k,w:oxR(a.w),h:oxR(a.h),x:oxR(x-a.x),y:oxR(y-a.y),c:OX.c,v:""};if(tw)t.tw=Math.round(tw);oxD().t.push(t);
  oxPaint();const n=OX.nodes[t.id];if(!n)return;n._new=1;n.ta.focus({preventScroll:true});}
function oxDel(n){const id=n._t.id;if(!oxD().t.some(x=>x.id===id))return;if(n._new)OX.hist.pop();else oxSnap();n._new=0;const d=oxD();d.t=d.t.filter(x=>x.id!==id);n.ta.value="x";if(document.activeElement===n.ta)n.ta.blur();d.t=d.t.filter(x=>x.id!==id);oxSave();oxPaint();}
/* page hook: called at the end of every question render (rQuiz0, rExam) */
function oxMount(q){oxInit();const M=oxMain(),k=oxK(q);if(OX.key!==k){oxFlush();OX.hist=[];OX.key=k;}OX.nodes={};
  const op=M.querySelector(":scope>.opts");if(op)op.insertAdjacentHTML("afterend",'<div class="oxgap" aria-hidden="true"></div>');
  const L=document.createElement("div");L.className="oxlay";L.innerHTML='<svg class="oxsvg" aria-hidden="true"></svg>';M.appendChild(L);OX.lay=L;oxPaint();oxUI();}
function oxLeave(){OX.on=false;oxFlush();oxUI();}
function oxToggle(on,mode){oxBlur();OX.on=on;if(mode)OX.mode=mode;if(on)OX.tool="pen";oxUI();}
function oxMode(m){oxBlur();OX.mode=m;st.noteMode=m;persist();const b=oxMain().querySelector(`.note[data-kind="pre"][data-bound] [data-nm="${m}"]`);if(b&&b.getAttribute("aria-pressed")!=="true")b.click();oxUI();}
/* button in the ✎ ทด box + small floating bar (the box is often off screen while drawing on the choices) */
function oxUI(){const M=oxMain(),live=!!(OX.on&&OX.lay&&OX.lay.isConnected),H=document.documentElement;H.classList.toggle("oxon",live);H.classList.toggle("oxtype",live&&OX.mode==="type");oxBind(live);
  M.querySelectorAll("[data-ox]").forEach(b=>{b.setAttribute("aria-pressed",OX.on);b.classList.toggle("has",oxHasK(OX.key));});
  M.querySelectorAll(".oxhint").forEach(h=>{h.hidden=!OX.on;h.innerHTML=OX.mode==="type"?"<b>แตะตรงไหนก็ได้</b>เพื่อพิมพ์ · เลือกช้อยให้แตะที่<b>วงกลม A–E</b> · กดค้างที่ข้อความเพื่อย้าย · เลื่อนจอด้วย <b>2 นิ้ว</b> ล้อเมาส์ หรือคีย์บอร์ด":"<b>ลากเพื่อเขียนตรงไหนก็ได้</b> · แตะช้อยเพื่อเลือกได้ตามปกติ · เลื่อนจอด้วย <b>2 นิ้ว</b> ล้อเมาส์ หรือคีย์บอร์ด";});
  let b=M.querySelector(":scope>.oxbar");if(!live){if(b)b.remove();return;}
  if(!b){b=document.createElement("div");b.className="oxbar";b.setAttribute("role","toolbar");b.setAttribute("aria-label","ทดนอกกล่อง");
    b.innerHTML=`<button type="button" data-xm="type" aria-label="พิมพ์" title="พิมพ์">⌨</button><button type="button" data-xm="draw" aria-label="เขียน" title="เขียน">✍</button><i></i>${["ink","red","blue"].map((c,i)=>`<button type="button" data-xc="${c}" aria-label="${["สีดำ","สีแดง","สีน้ำเงิน"][i]}"><span class="dot" style="background:${OXC[c]}"></span></button>`).join("")}<button type="button" data-xa="erase" aria-label="ยางลบ" title="ยางลบ">⌫</button><i></i><button type="button" data-xa="undo" aria-label="ย้อน" title="ย้อน">↶</button><button type="button" data-xa="clear" aria-label="ล้างนอกกล่อง" title="ล้างนอกกล่อง">🗑</button><button type="button" data-xa="off" aria-label="ปิดทดนอกกล่อง" title="ปิดทดนอกกล่อง">✕</button>`;
    b.onclick=e=>{const t=e.target.closest("button");if(!t)return;const s=t.dataset;if(s.xm){OX.tool="pen";oxMode(s.xm);}else if(s.xc){oxBlur();OX.c=s.xc;OX.tool="pen";oxUI();}
      else if(s.xa==="erase"){OX.tool=OX.tool==="erase"?"pen":"erase";oxUI();}else if(s.xa==="undo")oxUndo();else if(s.xa==="clear")oxClear();else oxToggle(false);};M.appendChild(b);}
  b.style.bottom=($("nav").offsetHeight||64)+10+"px";
  b.querySelectorAll("[data-xm]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.xm===OX.mode));b.querySelectorAll("[data-xc]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.xc===OX.c&&OX.tool==="pen"));
  const er=b.querySelector('[data-xa="erase"]');er.hidden=OX.mode==="type";er.setAttribute("aria-pressed",OX.tool==="erase");b.querySelector('[data-xa="undo"]').disabled=!OX.hist.length;}
/* pointer handling — listeners exist only while the button is on */
const G={t:new Map(),s:null,pan:null,wait:false,pen:0,last:0,lx:0,ly:0,kill:0,after:null,raf:0};
const oxBusy=()=>$("overlay").classList.contains("open")||!!document.querySelector(".mqdlg");
const OXNO=".bar,.nav,.overlay,.mqdlg,.toast,#stbar,.qbar,.legban,.oxbar,[role=dialog]";
const oxIn=t=>!!(t&&t.closest)&&!t.closest(OXNO)&&!t.closest(".note");
const oxAct=(t,draw)=>{if(t.closest("button,a,summary,input,select,textarea,label,[role=button]"))return true;const o=t.closest(".opt");return !!o&&o.getAttribute("aria-disabled")!=="true"&&(draw||!!t.closest(".bub"));};
const oxPt=e=>{const r=OX.lay.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
function oxDrop(){const s=G.s;if(!s)return;clearTimeout(s.hold);if(s.pv)s.pv.remove();if(s.lift){s.box._lift=0;s.box.classList.remove("lift");oxPaint();}if(s.er&&s.er.n)oxSave();else if(s.er)OX.hist.pop();G.s=null;}
/* run f for a finished tap: inside touchend for a finger / pen (iPad opens the keyboard only from there, and it stops the browser's own click), at once for a mouse */
function oxTap(e,f){G.kill=now();if(e.pointerType==="mouse"||!("ontouchend" in window)){f();return;}G.after=f;setTimeout(()=>{if(G.after===f){G.after=null;f();}},90);}
function oxDown(e){if(oxBusy())return;const t=e.target,touch=e.pointerType==="touch",pen=e.pointerType==="pen";cancelAnimationFrame(G.raf);G.kill=0;
  if(touch){if(!t.closest||t.closest(OXNO)||t.closest("canvas.ink"))return;if(G.s&&G.s.pen)return;
    if(now()-G.pen<700)return;   /* palm resting right after the pen */
    G.t.set(e.pointerId,[e.clientX,e.clientY]);if(G.t.size>=2){oxDrop();G.pan={y:oxMid(),v:0,at:now()};return;}if(G.wait)return;}
  if(e.button>0||!oxIn(t))return;
  if(G.s){if(!pen)return;oxDrop();}if(pen){G.pen=now();G.t.clear();G.pan=null;G.wait=false;}
  const had=oxBlurOut(t),[x,y]=oxPt(e),bx=t.closest(".oxt"),s=G.s={id:e.pointerId,pen,x0:e.clientX,y0:e.clientY,x,y,at:now(),t,had,p:[x,y],mv:false,draw:OX.mode==="draw"};
  if(bx){if(t.closest(".oxx")){s.del=bx;return;}if(bx.classList.contains("ed")){G.s=null;return;}s.box=bx;s.hold=setTimeout(()=>{if(G.s!==s||s.dead)return;s.lift=true;bx._lift=1;bx.classList.add("lift");s.bx=bx.offsetLeft;s.by=bx.offsetTop;try{navigator.vibrate&&navigator.vibrate(15);}catch(x){}},500);return;}
  if(s.draw&&OX.tool==="erase"){oxSnap();s.er={n:0,L:oxStrokes(oxAnch())};}}
const oxMid=()=>{let a=0;G.t.forEach(v=>a+=v[1]);return a/G.t.size;};
function oxBlurOut(t){const a=document.activeElement;if(a&&a.closest&&a.closest(".oxt")&&!a.closest(".oxt").contains(t)){a.blur();return true;}return false;}
function oxErase(s,x,y){const r=11,hit=s.er.L.filter(k=>{const p=k.p;for(let i=0;i<p.length;i+=2){const x1=p[i],y1=p[i+1],x2=i+2<p.length?p[i+2]:x1,y2=i+3<p.length?p[i+3]:y1,dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy,u=l?Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/l)):0;if(Math.hypot(x1+u*dx-x,y1+u*dy-y)<r)return true;}return false;});
  if(!hit.length)return;const d=oxD(),I=new Set(hit.map(k=>k.i));d.s=d.s.filter((_,i)=>!I.has(i));s.er.n+=hit.length;oxPaint();s.er.L=oxStrokes(oxAnch());}
function oxMove(e){if(e.pointerType==="touch"&&G.t.has(e.pointerId)){G.t.set(e.pointerId,[e.clientX,e.clientY]);
    if(G.pan&&G.t.size>=2){const y=oxMid(),dy=G.pan.y-y,n=now(),dt=Math.max(1,n-G.pan.at);G.pan.v=G.pan.v*.7+dy/dt*.3;G.pan.y=y;G.pan.at=n;scrollBy(0,dy);return;}}
  const s=G.s;if(!s||s.id!==e.pointerId)return;if(s.pen)G.pen=now();const dist=Math.hypot(e.clientX-s.x0,e.clientY-s.y0),[x,y]=oxPt(e);
  if(s.del)return;if(s.box){if(s.lift){oxPlace(s.box,s.bx+x-s.x,s.by+y-s.y,parseFloat(s.box.ta.style.width));s.mv=true;}else if(dist>8){s.dead=true;clearTimeout(s.hold);}return;}
  if(!s.mv){if(dist<(e.pointerType==="touch"?7:s.pen?3:4))return;s.mv=true;}
  if(!s.draw){if(!s.pv){s.pv=document.createElement("div");s.pv.className="oxpv";OX.lay.appendChild(s.pv);}s.pv.style.cssText=`left:${Math.min(x,s.x)}px;top:${Math.min(y,s.y)}px;width:${Math.abs(x-s.x)}px;height:${Math.max(30,Math.abs(y-s.y))}px`;return;}
  const ev=e.getCoalescedEvents?e.getCoalescedEvents():[];(ev.length?ev:[e]).forEach(v=>{const [a,b]=oxPt(v);if(s.er){oxErase(s,a,b);return;}const p=s.p;if(Math.abs(a-p[p.length-2])+Math.abs(b-p[p.length-1])>=1.5)p.push(a,b);});
  if(s.er)return;const g=OX.lay.firstElementChild;if(s.el)g.lastElementChild.remove();s.el=1;g.insertAdjacentHTML("beforeend",oxLine(s.p,OX.c,s.pen?2.1:2.6));}
function oxCommit(s){const a=oxNear(oxAnch(),oxCy(s.p));if(!a)return;oxSnap();oxD().s.push({c:OX.c,z:s.pen?2.1:2.6,a:a.k,w:oxR(a.w),h:oxR(a.h),p:s.p.map((v,i)=>oxR(v-(i%2?a.y:a.x)))});G.last=now();G.lx=s.p[s.p.length-2];G.ly=s.p[s.p.length-1];oxSave();oxPaint();}
function oxUp(e){const cancel=e.type==="pointercancel";
  if(e.pointerType==="touch"){G.t.delete(e.pointerId);
    if(G.pan){if(G.t.size<2){const v=now()-G.pan.at<80?G.pan.v:0;G.pan=null;G.wait=G.t.size>0;if(Math.abs(v)>.15)oxGlide(v);}G.kill=now();return;}
    if(G.wait){G.wait=G.t.size>0;G.kill=now();return;}}
  const s=G.s;if(!s||s.id!==e.pointerId)return;clearTimeout(s.hold);if(s.pen)G.pen=now();
  if(cancel){if(s.draw&&s.mv&&!s.er&&s.p.length>8){G.s=null;oxCommit(s);}else{oxDrop();oxPaint();}return;}
  if(s.del){G.s=null;oxTap(e,()=>oxDel(s.del));return;}
  if(s.box){const n=s.box;G.s=null;
    if(s.lift){n._lift=0;n.classList.remove("lift");oxTap(e,()=>{});const x=n.offsetLeft,y=n.offsetTop,a=oxNear(oxAnch(),y+15);if(s.mv&&a){oxSnap();const o=oxD().t.find(z=>z.id===n._t.id);if(o){Object.assign(o,{a:a.k,w:oxR(a.w),h:oxR(a.h),x:oxR(x-a.x),y:oxR(y-a.y)});oxSave();}}oxPaint();}
    else if(!s.dead)oxTap(e,()=>n.ta.focus({preventScroll:true}));return;}
  const quick=now()-s.at<250&&Math.hypot(e.clientX-s.x0,e.clientY-s.y0)<10&&oxCyR(s.p)<10;
  if(s.draw){
    if(s.er){if(!s.mv&&!oxAct(s.t,true)){oxErase(s,s.x,s.y);oxTap(e,()=>{});}else if(s.mv)oxTap(e,()=>{});oxDrop();return;}
    G.s=null;const near=now()-G.last<1000&&Math.hypot(s.x-G.lx,s.y-G.ly)<140;   /* a tap right after a stroke, close to it = a dot (i, 1.5), not picking a choice */
    if(!s.mv||(quick&&oxAct(s.t,true)&&!near)){if(oxAct(s.t,true)&&!near){if(s.mv)oxPaint();return;}s.p=[s.x,s.y];}
    oxTap(e,()=>{});oxCommit(s);return;}
  G.s=null;if(s.pv)s.pv.remove();
  if(s.mv&&!quick){const [x,y]=oxPt(e),w=Math.abs(x-s.x);oxTap(e,()=>oxNew(Math.min(x,s.x),Math.min(y,s.y),w>50?w:0));return;}
  if(oxAct(s.t,false))return;
  if(s.had){oxTap(e,()=>{});return;}   /* first tap outside only finishes the text being typed */
  oxTap(e,()=>oxNew(s.x-6,s.y-15,0));}
const oxCyR=p=>{let a=1e9,b=-1e9;for(let i=1;i<p.length;i+=2){a=Math.min(a,p[i]);b=Math.max(b,p[i]);}return b-a;};
function oxGlide(v){let t=performance.now();const f=n=>{const dt=Math.min(40,n-t);t=n;const y=scrollY;scrollBy(0,v*dt);if(Math.abs(v*dt)>1&&scrollY===y)return;v*=Math.pow(.996,dt);if(Math.abs(v)>.03)G.raf=requestAnimationFrame(f);};G.raf=requestAnimationFrame(f);}
const OXL=[["pointerdown",oxDown],["pointermove",oxMove],["pointerup",oxUp],["pointercancel",oxUp],
  ["touchmove",e=>{if((G.s||G.pan||G.wait)&&e.cancelable&&!oxBusy())e.preventDefault();}],
  ["touchend",e=>{const f=G.after;if(!f)return;G.after=null;if(e.cancelable)e.preventDefault();f();}],
  ["click",e=>{if(G.kill&&now()-G.kill<450&&e.detail!==0&&!(e.target.closest&&e.target.closest(OXNO))){G.kill=0;e.preventDefault();e.stopPropagation();}}],
  ["dragstart",e=>{if(oxIn(e.target))e.preventDefault();}],["contextmenu",e=>{if(G.s&&oxIn(e.target))e.preventDefault();}]];
function oxBind(on){if(on===OX.bound)return;OX.bound=on;OXL.forEach(([n,f])=>on?document.addEventListener(n,f,{capture:true,passive:false}):document.removeEventListener(n,f,{capture:true}));if(!on){oxDrop();G.t.clear();G.pan=G.after=null;G.wait=false;}}
/* the page was replaced by something without a question → mode's listeners and styles go; layout changes (pictures, typing, rotate) → marks follow */
function oxInit(){if(OX.init)return;OX.init=true;const M=oxMain();new MutationObserver(()=>{if(OX.lay&&!OX.lay.isConnected){OX.lay=null;OX.nodes={};oxUI();}}).observe(M,{childList:true});
  M.addEventListener("animationend",oxRq);if(window.ResizeObserver)new ResizeObserver(oxRq).observe(M);addEventListener("resize",oxRq);
  /* on-screen keyboard opened over the text box being typed in → bring it above the keyboard */
  const vv=window.visualViewport;if(vv)vv.addEventListener("resize",()=>{const e=document.activeElement;if(!e||!e.closest||!e.closest(".oxt"))return;const o=e.getBoundingClientRect().bottom-(vv.offsetTop+vv.height-16);if(o>0)scrollBy(0,o);});}

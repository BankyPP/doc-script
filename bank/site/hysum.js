/* ================= สรุป High-yield (Phase 2) — รูปแบบเดียวกับแท็บ "สรุปแนวข้อสอบ" ของคลัง MEQ Prevent Med =================
   ผู้ใช้สั่ง 20 ต.ค. 2026: ทุกวอร์ด ทุกชนิดข้อสอบ (MCQ / MEQ / OSCE เนื้อหาแยกกัน) ทั้งเว็บ MDCU และ SI
   ข้อมูล: <dir>/sum_<mcq|meq|osce>_<slug>.js → SUMM.push({tag, style?, title, intro, groups:[{title, sections:[{id, title, trend, asked[], flow[], pattern[], kw[], ddx[], pearls[], members[]}]}]})
     MEQ แยก Case / Short answer (ผู้ใช้สั่ง 20 ต.ค. 2026): style:"case" | "sa" — ไฟล์ sum_meq_case_<slug>.js / sum_meq_sa_<slug>.js · หน้าเว็บมีปุ่มสลับ (entry ที่ไม่มี style ใช้ได้ทั้งสองแบบ)
     flow = เคส/สถานีดำเนินไปอย่างไร (ข้อมูลที่ให้เพิ่ม → ถามอะไรต่อ) · kw = คำสำคัญที่ต้องเขียนถึงจะได้คะแนน · ddx = โรคที่ต้องแยก
     tag = แท็กหัวข้อ (MCQ = ชื่อแท็กใน tags.js เช่น "Hernia" · MEQ/OSCE = id ใน config meqTopics/osceTopics เช่น "gyn")
     members: MCQ "set|ro|orig" · MEQ/OSCE "set|ro|orig#k" (k = ข้อย่อยที่ k ของข้อนั้น นับ 1, 2, 3 … ทั้งข้อ)
   นับเฉพาะข้อใน Service round (ข้อสอบเก่าจริง ทั้งที่จดครบและที่ AI เติมแต่อยู่ในชุดข้อสอบเก่า) · rotation = ชุด (set + ro) ที่ไม่ซ้ำกัน
   ป้าย: ≥5 rotation 🔥 ออกบ่อยมาก · 3–4 ออกบ่อย · 2 ออกซ้ำ · 1 ออก 1 rotation
   real time: ตัวเลข/ป้าย/rotation คำนวณจาก members ตอนเปิดหน้า · ข้อที่ยังไม่อยู่ในเรื่องไหนของหัวข้อนั้น ขึ้นเองในกลุ่ม "ข้อใหม่ที่ยังไม่ได้สรุป"
   · หัวข้อที่ยังไม่มีไฟล์สรุป ขึ้นเป็นรายการข้อให้ก่อน */
const HS_LV=n=>n>=5?["hot","🔥 ออกบ่อยมาก"]:n>=3?["warm","ออกบ่อย"]:n===2?["rep","ออกซ้ำ 2 rotation"]:["one","ออก 1 rotation"];
const HS_ICON={todo:"○",ok:"✓",half:"◐",no:"✗",done:"●"};
const HS_STN={todo:"ยังไม่ทำ",ok:"ถูก / ได้เต็ม",half:"ได้บางส่วน",no:"ผิด / ไม่ได้",done:"ส่งแล้ว ยังไม่ให้คะแนน"};
function hsRot(q){return (String(q.set||"")+" "+String(q.ro||"")).trim();}
function hsShortRot(q){return hsRot(q).replace(/^(MDCU|SI)(\d+)/,"$2").replace(/\bRo/,"");}
/* base key set|ro|orig; shared by two questions → "@p<page>", further tie "~n" (same as tools/sumlib.js) */
function hsKeys(L){const c={};L.forEach(q=>{const b=q.set+"|"+(q.ro||"")+"|"+q.orig;c[b]=(c[b]||0)+1;});
  const m=new Map(),seen={};L.forEach(q=>{if(q.hk){m.set(q,q.hk);return;}let b=q.set+"|"+(q.ro||"")+"|"+q.orig;if(c[b]>1)b+="@p"+q.page;if(seen[b])b+="~"+(++seen[b]);else seen[b]=1;m.set(q,b);});return m;}
/* every Service-round item of a type: {key, q, s, tags, rot} */
function hsItems(type){const W=W_();if(!W)return [];
  if(type==="MCQ"){const K=hsKeys([...W.QB].sort((a,b)=>a.rid-b.rid));return W.QB.map(q=>{let t=qTags(q);if(!t.length){const tp=topicOf(W,q);t=tp&&tp!=="Others"?[tp]:[];}return {key:K.get(q),q,s:null,tags:t,rot:hsRot(q),sty:""};});}
  const L=mqL(ward,type),out=[],K=hsKeys(L);
  L.forEach(q=>q.subs.forEach(s=>{let t=(s.tags||[]).slice();if(!t.length&&q.topic)t=[q.topic];out.push({key:K.get(q)+"#"+(s._i+1),q,s,tags:t,xt:q.xt||null,rot:hsRot(q),sty:mqSa(q)?"sa":"case"});}));
  return out;}
function hsTopicNames(type){const W=W_();if(type==="MCQ")return null;const T=((type==="OSCE"?W.cfg.osceTopics:W.cfg.meqTopics)||[]).map(t=>Array.isArray(t)?t:[t.id,t.name]);return T;}
function hsStatus(type,it){const P=P_(),p=ph();
  if(type==="MCQ"){const a=lastA(P,p,it.q.uid);return !a?"todo":a[0]===it.q.ans?"ok":"no";}
  const K=type==="OSCE"?"osce":"meq",A=(P[K]&&P[K]["a"+p])||{},r=A[it.q.uid];
  if(!r||!mqSubDone(it.q,it.s,r))return "todo";const g=r.g?r.g[it.s._i]:undefined;return g===2?"ok":g===1?"half":g===0?"no":"done";}
function hsProg(type,its){let d=0,w=0;its.forEach(o=>{const t=hsStatus(type,o);if(t!=="todo")d++;if(t==="half"||t==="no")w++;});return {d,w,n:its.length};}
const hsProgTxt=p=>`<span class="sprog${p.n&&p.d===p.n&&!p.w?" full":""}">ทำแล้ว ${p.d}/${p.n}${p.w?` · <b class="sw">ไม่แม่น ${p.w}</b>`:""}</span>`;
function hsRef(type,o){const ss=hsStatus(type,o),q=o.q,lab=type==="MCQ"?"ข้อ "+q.id:esc(mqNum(q))+"."+(o.s._i+1);
  return `<button class="ref s-${ss}" type="button" data-hsu="${esc(q.uid)}" data-hsp="${o.s?o.s._p:""}" title="${esc(hsRot(q))} — ${HS_STN[ss]}"><span class="si">${HS_ICON[ss]}</span>${lab}<small>${esc(hsShortRot(q))}</small></button>`;}
function hsOpenRef(type,u,pi){HS_RET={w:ward,t:type};if(type==="MCQ")return openQ(u);
  const P=P_();P.type=type;mqVset({r:"service",set:"all",style:"all",status:"all",tg:Object.assign({},mqS().v.tg,{on:false})});mqOpen(u,pi===""||pi==null?undefined:+pi,"service");}
/* ▶ ทำโจทย์เซตนี้ (ผู้ใช้สั่ง 10 ธ.ค. 2026, ทวทว): ปุ่มในแต่ละเรื่อง (หัวข้อย่อย) — เอาเฉพาะข้อที่โชว์ในเรื่องนั้นมาทำต่อกันเป็นเซต
   MCQ = session "hy" (เหมือน round อื่น มีหน้าสรุปผล ทำข้อที่ผิดซ้ำได้) · MEQ / OSCE = รายการ v.hyl ใน meq.js (rk "hyset") ทำทีละเคส/สถานี ถัดไป-ก่อนหน้าวนในเซต
   ปุ่มที่สอง = เฉพาะข้อที่ยังไม่ทำ หรือยังไม่แม่น (ขึ้นเมื่อมีข้อที่ทำถูก/ได้เต็มแล้วอย่างน้อย 1 ข้อ) */
let HS_SETS={};
/* กลับจากโจทย์แล้วอยู่ที่เดิม (ผู้ใช้สั่ง 10 ธ.ค. 2026, ทวทว): จำตำแหน่งเลื่อนหน้าของหน้าสรุปไว้ทุกครั้งที่ออกจากหน้า (P.hyY ต่อชนิดข้อสอบ)
   แล้วพอกลับมา (ปุ่ม ←, ปุ่มกลับของเบราว์เซอร์/ปัดกลับ, หรือเปิดหน้าใหม่) เลื่อนไปที่เดิมแทนการเด้งขึ้นบนสุด
   HS_RET = เปิดโจทย์จากหน้าสรุป → หน้าโจทย์มีทางกลับมาหน้าสรุปโดยตรง (MCQ: ลิงก์บนหัวข้อ · MEQ/OSCE: ปุ่ม ←) */
let HS_CUR="MCQ",HS_RET=null;
function hsSaveY(){const P=P_();if(!P)return;P.hyY=P.hyY||{};P.hyY[HS_CUR]=Math.round(window.scrollY||0);save();}
function hsRestoreY(){const P=P_(),y=P&&(P.hyY||{})[HS_CUR];if(y==null)return false;window.scrollTo(0,y);requestAnimationFrame(()=>window.scrollTo(0,y));return true;}
function hsRetTo(type){return HS_RET&&HS_RET.w===ward&&HS_RET.t===type;}
function hsSetUids(type,subs,only){const out=[];subs.forEach(o=>{if(only&&hsStatus(type,o)==="ok")return;if(!out.includes(o.q.uid))out.push(o.q.uid);});return out;}
function hsSetBtns(type,id,title,subs){HS_SETS[id]={title,subs};const W=type==="OSCE"?"สถานี":type==="MCQ"||subs.some(o=>o.q.mst)?"ข้อ":"เคส",nA=hsSetUids(type,subs).length,nT=hsSetUids(type,subs,1).length;
  if(!nA)return "";
  return `<div class="hsset"><button class="tool hsgo" type="button" data-hsset="${esc(id)}">▶ ทำโจทย์เซตนี้ <span class="n">${nA} ${W}</span></button>${nT&&nT<nA?`<button class="chip" type="button" data-hsset="${esc(id)}" data-hsonly="1">เฉพาะที่ยังไม่ทำ / ไม่แม่น · ${nT}</button>`:""}</div>`;}
function hsStartSet(type,id,only){const S=HS_SETS[id];if(!S)return;const L=hsSetUids(type,S.subs,only);if(!L.length){toast("ไม่มีข้อที่เข้าเงื่อนไข");return;}
  const t="High-yield · "+String(S.title).replace(/<[^>]+>/g,"")+(only?" (ยังไม่ทำ / ไม่แม่น)":"");
  HS_RET={w:ward,t:type};
  if(type==="MCQ")return startSess("hy",t,L,{hyType:type});
  const P=P_();P.type=type;mqVset({r:"hyset",hyl:L,hyt:t});mqOpen(L[0],undefined,"hyset");}
/* สรุป MEQ ที่มาจากสรุป OSCE (tools/osce2meq.js, 17 ธ.ค. 2026): groups อ้าง id → เนื้อหาอยู่ที่ W.SUMM.MEQS · 2 มุมมอง vw "x" แบบข้อ (หัวข้อแบบ OSCE) / "m" เรื่อง medical */
const hsSec=x=>typeof x==="string"?(((W_().SUMM||{}).MEQS||{})[x]||{id:x,title:x,members:[]}):x;
const HS_VW=[["x","หัวข้อแบบ OSCE"],["m","ตามเรื่อง medical"]];
/* how many Service-round items are not yet in any summary section (shown on the Phase 2 button) */
function hsPendingN(type){const W=W_();if(!W)return 0;const its=hsItems(type);if(!its.length)return 0;const S=(W.SUMM||{})[type]||[],m=new Set();
  S.forEach(t=>t.groups.forEach(g=>g.sections.forEach(x0=>{const x=hsSec(x0);(x.members||[]).forEach(k=>m.add(k));})));return its.filter(o=>!m.has(o.key)).length;}
const HS_STY=[["case","Case"],["sa","Short answer"]];
/* 📊 ตารางสถิติ (ผู้ใช้สั่ง 9 พ.ย. 2026 — ทุกวอร์ด ทุกเว็บ): หัวข้อใหญ่ → หัวข้อเล็ก/หัตถการย่อย (OSCE) → เรื่องย่อย
   นับจำนวนข้อ/สถานี (ไม่ซ้ำ) + % ของข้อสอบเก่าทั้งหมด + คอลัมน์ปี (ปีใหม่สุดซ้ายสุด) กดหัวปีเพื่อแตกเป็นราย Ro · แถวเปิดปิดได้ */
function hsYr(q){return String(q.set||"—");}
function hsYrNum(y){const i=typeof TOPSET!=="undefined"?TOPSET.indexOf(String(y)):-1;if(i>=0)return 1e5-i;const m=String(y).match(/(\d+)/);return m?+m[1]:-1;}
function hsStatsHtml(type,its,TOP,OPEN){
  const caseW=type==="OSCE"?"สถานี":"ข้อ",uq=new Map();its.forEach(o=>{if(!uq.has(o.q.uid))uq.set(o.q.uid,o.q);});
  const TOT=uq.size;if(!TOT)return "";
  /* columns: year → Ro list */
  const Y={};uq.forEach(q=>{const y=hsYr(q),r=String(q.ro||"—");(Y[y]=Y[y]||new Set()).add(r);});
  const years=Object.keys(Y).sort((a,b)=>hsYrNum(b)-hsYrNum(a)||b.localeCompare(a));
  const SO=OPEN._st=OPEN._st||{y:{},r:{}};SO.y=SO.y||{};SO.r=SO.r||{};
  const cols=[];years.forEach(y=>{const ros=[...Y[y]].sort();if(SO.y[y]&&ros.length>1)ros.forEach(r=>cols.push({y,r,lab:r==="—"?"(ไม่ระบุ)":r,sub:1}));else cols.push({y,lab:y});});
  const yTot={};uq.forEach(q=>{const y=hsYr(q);yTot[y]=(yTot[y]||0)+1;});
  /* section titles per question (from the summary) */
  const secOf=new Map();TOP.forEach(t=>t.groups.forEach(g=>g.sections.forEach(({x,z})=>{if(x.auto)return;z.subs.forEach(o=>{const s=secOf.get(o.q.uid)||new Set();s.add(x.title);secOf.set(o.q.uid,s);});})));
  /* tree: L1 topic/tag → (OSCE: L2 sub → L3 เรื่อง) | (MCQ/MEQ: L2 เรื่อง) */
  const node=lab=>({lab,q:new Set(),ch:new Map()}),root=node("");
  const add=(n,path,q)=>{n.q.add(q);if(!path.length)return;const k=path[0];if(!n.ch.has(k))n.ch.set(k,node(k));add(n.ch.get(k),path.slice(1),q);};
  TOP.forEach(t=>{const qs=new Map();t.mine.forEach(o=>qs.set(o.q.uid,o.q));
    qs.forEach((q,u)=>{const secs=[...(secOf.get(u)||[])],L3=secs.length?secs:[type==="OSCE"?String(q.title||"(ไม่มีชื่อ)").replace(/<[^>]+>/g,""):"(ยังไม่ได้สรุปเป็นเรื่อง)"];
      L3.forEach(s=>{const path=type==="OSCE"?[t.title,(typeof osSubOf==="function"&&osSubOf(q))||"(ไม่ระบุหัวข้อเล็ก)",s]:[t.title,s];add(root,path,u);});});});
  const cnt=(n,c)=>{let k=0;n.q.forEach(u=>{const q=uq.get(u);if(q&&hsYr(q)===c.y&&(!c.sub||String(q.ro||"—")===c.r))k++;});return k;};
  const pct=n=>(n*100/TOT).toFixed(n*100/TOT<10?1:0);
  let rows="",rid=0;
  const walk=(n,lv,pid,vis)=>{const kids=[...n.ch.values()].sort((a,b)=>b.q.size-a.q.size||a.lab.localeCompare(b.lab));
    kids.forEach(c=>{const id=pid+"/"+c.lab,has=c.ch.size>0,open=!!SO.r[id],hid=!vis;
      if(has)hsStatIds.push(id);
      if(!hid)rows+=`<tr class="stl${lv}" data-stp="${esc(pid)}"><th scope="row">${has?`<button type="button" class="sttg" data-str="${esc(id)}" aria-expanded="${open}">${open?"▾":"▸"}</button>`:`<span class="stsp"></span>`}<span>${esc(c.lab)}</span></th>`+
        `<td class="stn">${c.q.size}</td><td class="stp">${pct(c.q.size)}%</td>`+cols.map(col=>{const k=cnt(c,col);return `<td class="stc${col.sub?" stro":""}${k?" sth"+Math.min(4,k):""}">${k||""}</td>`;}).join("")+`</tr>`;
      if(has)walk(c,lv+1,id,vis&&open);});};
  hsStatIds=[];walk(root,1,"",true);
  const head=`<tr><th class="st0">หัวข้อ / เรื่อง</th><th>${caseW}</th><th>%</th>`+cols.map(c=>{const nR=Y[c.y].size;
    if(c.sub)return `<th class="stro"><button type="button" class="styh" data-sty="${esc(c.y)}" title="ยุบกลับเป็นปี">${esc(c.y.replace(/^(MDCU|SI)/,""))}<br>${esc(c.lab)}</button></th>`;
    return `<th>${nR>1?`<button type="button" class="styh" data-sty="${esc(c.y)}" title="แตกเป็นราย rotation">${esc(c.y.replace(/^(MDCU|SI)/,""))} ▸<br><small>${nR} Ro</small></button>`:`${esc(c.y.replace(/^(MDCU|SI)/,""))}<br><small>${esc([...Y[c.y]][0]==="—"?"":[...Y[c.y]][0])}</small>`}</th>`;}).join("")+`</tr>`;
  const foot=`<tr class="sttot"><th scope="row">รวมทั้งคลัง</th><td class="stn">${TOT}</td><td class="stp">100%</td>`+cols.map(c=>{let k=0;uq.forEach(q=>{if(hsYr(q)===c.y&&(!c.sub||String(q.ro||"—")===c.r))k++;});return `<td class="stc${c.sub?" stro":""}">${k}</td>`;}).join("")+`</tr>`;
  return `<details class="sumt sumstat" data-k="stat" ${OPEN.stat?"open":""}><summary><span class="st-name">📊 Stats — ออกเยอะแค่ไหน ปีไหนบ้าง</span><span class="st-meta">${TOT} ${caseW} · ${years.length} รุ่น</span></summary>`+hsLz(OPEN.stat,`
    <div class="stbody"><p class="hint">นับจาก${type==="OSCE"?"สถานี":"ข้อ"}สอบเก่าทั้งหมดในคลัง (Service round) · ตัวเลข = จำนวน${caseW}ที่ออกเรื่องนั้น · % เทียบกับ${caseW}ทั้งหมด ${TOT} ${caseW}${type==="MCQ"?" (ข้อหนึ่งติดได้หลายหัวข้อ จึงรวมเกิน 100% ได้)":""} · คอลัมน์ปีใหม่สุดอยู่ซ้ายสุด แตะหัวปีที่มี ▸ เพื่อแยกราย rotation · แตะ ▸ หน้าแถวเพื่อเปิด${type==="OSCE"?"หัวข้อเล็ก / หัตถการย่อย และเรื่องย่อย":"เรื่องย่อย"}</p>
    <div class="sum-tools"><button class="chip" type="button" id="stOpenAll">เปิดทุกแถว</button><button class="chip" type="button" id="stCloseAll">ปิดทุกแถว</button><button class="chip" type="button" id="stRoAll">แยกทุกปีเป็นราย Ro</button><button class="chip" type="button" id="stRoNone">รวมเป็นรายปี</button></div>
    <div class="stwrap"><table class="sttab"><thead>${head}</thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div></div>`)+`</details>`;}
/* 18 Nov 2026 (หน้า High-yield ค้างตอนเปิด/ปิดกล่อง และรีเฟรชแล้วจอว่าง — iPad และมือถือ): the page used to build every box's
   content up front, closed or not — Gen Sx MCQ ≈ 60,000 elements (25,000 of them the Stats table's hidden rows), which Safari
   chokes on. Now a closed box holds only a placeholder; its content is built the first time it is opened (hsLz / hsFill),
   and the Stats table holds only the rows that are showing. */
let hsStatIds=[],HS_LZ={},hsLzN=0,hsBindIn=null;
function hsLz(open,html){if(open)return html;const id="z"+(++hsLzN);HS_LZ[id]=html;return `<div class="hslz" data-lz="${id}"></div>`;}
function hsFill(d){if(!d)return;const ph=[...d.children].filter(c=>c.classList&&c.classList.contains("hslz"));
  ph.forEach(z=>{const html=HS_LZ[z.dataset.lz];delete HS_LZ[z.dataset.lz];const t=document.createElement("template");t.innerHTML=html||"";const nodes=[...t.content.childNodes];z.replaceWith(...nodes);
    nodes.forEach(n=>{if(n.nodeType===1&&typeof hsBindIn==="function")hsBindIn(n);});});}
function hsStatsBind(type,OPEN,keep){const SO=OPEN._st;if(!SO)return;const re=()=>{keep();const y=scrollY,w=document.querySelector(".stwrap"),x=w?w.scrollLeft:0;rHySum(type);scrollTo(0,y);const w2=document.querySelector(".stwrap");if(w2)w2.scrollLeft=x;};
  document.querySelectorAll("[data-sty]").forEach(b=>b.onclick=()=>{const y=b.dataset.sty;SO.y[y]=!SO.y[y];re();});
  document.querySelectorAll("[data-str]").forEach(b=>b.onclick=()=>{const id=b.dataset.str;SO.r[id]=!SO.r[id];re();});
  const ids=()=>hsStatIds.slice();
  const st=$("stOpenAll");if(st){st.onclick=()=>{ids().forEach(i=>{SO.r[i]=true;});re();};
    $("stCloseAll").onclick=()=>{SO.r={};re();};
    $("stRoAll").onclick=()=>{document.querySelectorAll("th [data-sty]").forEach(b=>{SO.y[b.dataset.sty]=true;});re();};
    $("stRoNone").onclick=()=>{SO.y={};re();};}}
function rHySum(type){HS_CUR=type;HS_RET=null;
  const W=W_(),P=P_();
  const AL0=hsItems(type);
  P.hyOpen=P.hyOpen||{};const OPEN=P.hyOpen[type]=P.hyOpen[type]||{};
  const VW=((W.SUMM||{})[type]||[]).some(x=>x.vw),vw=VW?(OPEN._vw==="m"?"m":"x"):"",ALL=vw==="x"?AL0.map(o=>Object.assign({},o,{tags:o.xt||o.tags})):AL0;
  const STY=type==="MEQ"&&ALL.some(o=>o.sty==="sa")&&ALL.some(o=>o.sty==="case"),sty=STY?(OPEN._sty==="sa"?"sa":"case"):"";
  const its=STY?ALL.filter(o=>o.sty===sty):ALL,byKey={};its.forEach(o=>{byKey[o.key]=o;});
  const SU=((W.SUMM||{})[type]||[]).filter(x=>(!STY||!x.style||x.style===sty)&&(!VW||x.vw===vw)),nm=vw==="m"?null:vw==="x"?(W.cfg.meqTypes||[]).map(t=>[t.id,t.name]):hsTopicNames(type),nameOf=t=>{const s=SU.find(x=>x.tag===t);if(s&&s.title)return s.title;const c=nm&&nm.find(x=>x[0]===t);return c?c[1]:t;};
  const unitW=type==="MCQ"?"ข้อ":"ข้อย่อย",caseW=type==="OSCE"?"สถานี":"ข้อ";
  /* topics: every tag used in the bank (+ summary files whose tag has items) */
  const tagN={};its.forEach(o=>(o.tags.length?o.tags:["_none"]).forEach(t=>{tagN[t]=(tagN[t]||0)+1;}));
  let tags=Object.keys(tagN);
  if(nm){const ord=nm.map(x=>x[0]);tags.sort((a,b)=>(a==="_none")-(b==="_none")||((ord.indexOf(a)+1||999)-(ord.indexOf(b)+1||999))||tagN[b]-tagN[a]);}
  else tags.sort((a,b)=>(a==="_none")-(b==="_none")||(a==="Misc")-(b==="Misc")||tagN[b]-tagN[a]||a.localeCompare(b));
  const secStat=(x,tag)=>{const subs=[],qs=new Set(),rots=new Set();(x.members||[]).forEach(m=>{const o=byKey[m];if(!o||subs.includes(o)||(VW&&!o.tags.includes(tag)))return;subs.push(o);qs.add(o.q.uid);rots.add(o.rot);});
    const ro=[...rots].sort();return {subs,nc:qs.size,rots:ro,nr:ro.length};};
  const TOP=tags.map(tag=>{const SS=SU.filter(x=>x.tag===tag),S=SS.find(x=>x.style)||SS[0],mine=its.filter(o=>tag==="_none"?!o.tags.length:o.tags.includes(tag));
    const groups=S?SS.filter(x=>x===S||!x.style&&!S.style).flatMap(x=>x.groups).map(g=>({title:g.title,sections:g.sections.map(x0=>{const x=hsSec(x0);return {x,z:secStat(x,tag)};}).filter(e=>e.z.subs.length)})).filter(g=>g.sections.length):[];
    const inSec=new Set();groups.forEach(g=>g.sections.forEach(e=>e.z.subs.forEach(o=>inSec.add(o))));
    const left=mine.filter(o=>!inSec.has(o));
    if(left.length){const x={id:"new-"+tag.replace(/\W+/g,"_"),title:S?"ข้อที่เพิ่มเข้ามาใหม่ (Claude ยังไม่ได้สรุป)":"ข้อทั้งหมดในหัวข้อนี้ (Claude ยังไม่ได้สรุป)",auto:1,members:left.map(o=>o.key)};
      groups.push({title:S?"🆕 ข้อใหม่ที่ยังไม่ได้สรุป":"ข้อที่เคยออก",sections:[{x,z:secStat(x,tag)}]});}
    return {tag,title:tag==="_none"?"อื่น ๆ (ยังไม่ติดแท็ก)":nameOf(tag),intro:S&&S.intro,mine,groups};}).filter(t=>t.mine.length);
  const all=[];TOP.forEach(t=>t.groups.forEach(g=>g.sections.forEach(e=>{if(!e.x.auto)all.push({t,g,x:e.x,z:e.z});})));
  const top=[];[...all].sort((a,b)=>b.z.nr-a.z.nr||b.z.subs.length-a.z.subs.length).forEach(o=>{if(top.length>=15)return;const A=new Set(o.x.members||[]);
    if(top.some(t2=>{if(t2.t===o.t)return false;const B=t2.x.members||[];const n=B.filter(m=>A.has(m)).length;return n/(A.size+B.length-n)>0.6;}))return;top.push(o);});
  const nQ=new Set(its.map(o=>o.q.uid)).size,nR=new Set(its.map(o=>o.rot)).size,nSec=all.length;
  const TN=type+(STY?" · "+(sty==="sa"?"Short answer":"Case"):"");
  HS_LZ={};HS_SETS={};
  let h=`<div class="mqv hysum"><div class="whead"><h1 class="h2">สรุป High-yield · ${TN}</h1><a href="#/${esc(ward)}">กลับหน้าวอร์ด</a></div>`;
  if(!its.length){h+=`<div class="empty">ยังไม่มีข้อสอบ ${type} ในวอร์ดนี้ — สรุปจะขึ้นเองเมื่อเพิ่มข้อสอบเก่าเข้า Service round</div></div>`;$("main").innerHTML=h;return;}
  h+=`<div class="sum-head"><div class="tl-h">สรุปแนวข้อสอบ ${TN} จากคลังทั้งหมด</div><p class="hint">รวบรวมทุกเรื่องที่เคยออกใน ${nQ} ${caseW}${type==="MCQ"?"":` ${its.length} ข้อย่อย`} จาก ${nR} rotation (เฉพาะข้อสอบเก่าใน Service round) แยกตาม ${TOP.length} หัวข้อ → กลุ่ม → เรื่อง${nSec?` (${nSec} เรื่อง)`:""} · rotation = ชุดข้อสอบ (รุ่น + rotation) ที่เรื่องนั้นเคยออก · สถานะข้อเป็นของ Phase ${ph()} · แตะเลขข้อเพื่อไปทำข้อนั้น</p>
    <p class="hint slegend">สถานะข้อ: <span class="ref s-todo"><span class="si">○</span>ยังไม่ทำ</span> <span class="ref s-ok"><span class="si">✓</span>${type==="MCQ"?"ถูก":"ได้เต็ม"}</span>${type==="MCQ"?"":` <span class="ref s-half"><span class="si">◐</span>บางส่วน</span>`} <span class="ref s-no"><span class="si">✗</span>${type==="MCQ"?"ผิด":"ไม่ได้"}</span>${type==="MCQ"?"":` <span class="ref s-done"><span class="si">●</span>ยังไม่ให้คะแนน</span>`}</p>
    ${STY?`<div class="chips hssty">${HS_STY.map(([k,n])=>`<button class="chip" type="button" data-hssty="${k}" aria-pressed="${sty===k}">${n} <span class="cnt">${ALL.filter(o=>o.sty===k).length} ข้อย่อย</span></button>`).join("")}</div>`:""}
    ${VW?`<div class="tl-h">แยกตาม</div><div class="chips hssty">${HS_VW.map(([k,n])=>`<button class="chip" type="button" data-hsvw="${k}" aria-pressed="${vw===k}">${n}</button>`).join("")}</div>`:""}
    <div class="sum-tools"><button class="chip" type="button" id="hsOpenAll">เปิดทั้งหมด</button><button class="chip" type="button" id="hsCloseAll">ปิดทั้งหมด</button></div></div>`;
  h+=hsStatsHtml(type,its,TOP,OPEN);
  if(top.length)h+=`<details class="sumt sumtop" data-k="top" ${OPEN.top!==false?"open":""}><summary><span class="st-name">🔥 เรื่องที่ออกบ่อยที่สุด</span><span class="st-meta">top ${top.length}</span></summary><ol class="toplist">${top.map(o=>{const L=HS_LV(o.z.nr);return `<li><button class="link toplink" type="button" data-hsjump="${esc(o.t.tag+"::"+o.x.id)}">${esc(o.x.title)}</button> <span class="ttag">${esc(o.t.title)}</span> <span class="lv ${L[0]}">${L[1]}</span> <span class="nums">${o.z.nr} rotation · ${o.z.subs.length} ${unitW}</span> ${hsProgTxt(hsProg(type,o.z.subs))}</li>`;}).join("")}</ol></details>`;
  else h+=`<div class="card"><span class="rd">Claude ยังไม่ได้เขียนสรุปของ ${type} วอร์ดนี้ ระหว่างนี้ด้านล่างคือรายการข้อทั้งหมดแยกตามหัวข้อ</span></div>`;
  TOP.forEach(t=>{const ns=t.groups.reduce((a,g)=>a+g.sections.filter(e=>!e.x.auto).length,0);
    h+=`<details class="sumt" data-k="t:${esc(t.tag)}" ${OPEN["t:"+t.tag]?"open":""}><summary><span class="st-name">${esc(t.title)}</span><span class="st-meta">${t.mine.length} ${unitW}${ns?` · ${ns} เรื่อง`:""} · ${hsProgTxt(hsProg(type,t.mine))}</span></summary>`;
    const hT=h;h="";
    if(t.intro)h+=`<div class="sum-intro">${W.R?W.R(t.intro):t.intro}</div>`;
    {const ov=[];t.groups.forEach(g=>g.sections.forEach(({x,z})=>{if(!x.auto)ov.push(`<button class="link hsov" type="button" data-hsjump="${esc(t.tag+"::"+x.id)}">${esc(x.title)}</button><small>${z.nr}</small>`);}));
      if(ov.length)h+=`<div class="hs-ov"><b>${type==="OSCE"?"เรื่องที่เคยออกในสถานีแบบนี้":"เรื่อง / โรคที่เคยออก"}</b> (${ov.length}) · ${ov.join(" · ")}</div>`;}
    t.groups.forEach(g=>{h+=`<div class="sumg"><div class="sumg-h">${esc(g.title)}</div>`;
      g.sections.forEach(({x,z})=>{const L=HS_LV(z.nr),k="s:"+t.tag+"::"+x.id;
        h+=`<details class="sums${x.auto?" hsnew":""}" id="${esc("hs-"+t.tag+"::"+x.id)}" data-k="${esc(k)}" ${OPEN[k]?"open":""}><summary><span class="ss-name">${esc(x.title)}</span><span class="lv ${L[0]}">${L[1]}</span><span class="nums">${z.subs.length} ${unitW}${type==="MCQ"?"":` · ${z.nc} ${caseW}`}</span>${hsProgTxt(hsProg(type,z.subs))}</summary>`;
        const hS=h;h=`<div class="sums-b">`;
        h+=`<p class="trend">📈 เคยออก ${z.nr} rotation: ${esc(z.rots.join(", "))}${x.trend?` — ${x.trend}`:""}</p>`;
        if(x.asked&&x.asked.length)h+=`<div class="sb-h">แนวคำถามที่เคยออก</div><ul>${x.asked.map(a=>`<li>${a}</li>`).join("")}</ul>`;
        if(x.flow&&x.flow.length)h+=`<div class="sb-h">${type==="OSCE"?"ในสถานีต้องทำ / ตอบอะไรตามลำดับ":VW?"ตอบอะไรตามลำดับ":"เคสดำเนินไปอย่างไร (ข้อมูลที่ให้ → ถามอะไร)"}</div><ol class="flow">${x.flow.map(a=>`<li>${a}</li>`).join("")}</ol>`;
        if(x.pattern&&x.pattern.length)h+=`<div class="sb-h">${type==="MCQ"?"Pattern การตอบ / high yield":"ต้องตอบอะไร (pattern ที่ได้คะแนน)"}</div><ul class="pat">${x.pattern.map(a=>`<li>${a}</li>`).join("")}</ul>`;
        if(x.kw&&x.kw.length)h+=`<div class="sb-h">คำสำคัญที่ต้องมีในคำตอบ</div><div class="hskw">${x.kw.map(a=>`<span>${a}</span>`).join("")}</div>`;
        if(x.ddx&&x.ddx.length)h+=`<div class="sb-h">DDx / โรคที่ต้องแยก</div><ul>${x.ddx.map(a=>`<li>${a}</li>`).join("")}</ul>`;
        if(x.pearls&&x.pearls.length)h+=`<div class="sb-h warn">ระวัง / กับดัก</div><ul class="pearl">${x.pearls.map(a=>`<li>${a}</li>`).join("")}</ul>`;
        (x.alt||[]).forEach(a=>{const li=(t,L,c)=>L&&L.length?`<div class="sb-h${c==="pearl"?" warn":""}">${t}</div><ul${c?` class="${c}"`:""}>${L.map(y=>`<li>${y}</li>`).join("")}</ul>`:"";
          h+=`<details class="hsalt"><summary>📎 เรื่องเดียวกัน สรุปอีกชุด: ${esc(a.title)}</summary>${a.trend?`<p class="trend">${a.trend}</p>`:""}${a.flow?`<div class="sb-h">ตอบอะไรตามลำดับ</div><ol class="flow">${a.flow.map(y=>`<li>${y}</li>`).join("")}</ol>`:""}${li("ต้องตอบอะไร (pattern ที่ได้คะแนน)",a.pattern,"pat")}${li("DDx / โรคที่ต้องแยก",a.ddx,"")}${li("ระวัง / กับดัก",a.pearls,"pearl")}</details>`;});
        if(x.auto)h+=`<p class="hint" style="margin:6px 0 0">ข้อเหล่านี้เข้าคลังแล้ว แต่ Claude ยังไม่ได้ใส่ในสรุป — ขอให้ Claude อัปเดตสรุป High-yield ได้</p>`;
        h+=`<div class="sb-h">ข้อที่เคยออก (แตะเพื่อไปทำ) ${hsProgTxt(hsProg(type,z.subs))}</div>${hsSetBtns(type,t.tag+"::"+x.id,x.title,z.subs)}<div class="refs">${z.subs.map(o=>hsRef(type,o)).join("")}</div>`;
        h+=`</div>`;h=hS+hsLz(OPEN[k],h)+`</details>`;});
      h+=`</div>`;});
    h=hT+hsLz(OPEN["t:"+t.tag],h)+`</details>`;});
  h+=`</div>`;$("main").innerHTML=h;
  const keep=()=>{P.hyOpen[type]=OPEN;save();};
  /* binds everything inside root — the page now, and each box's content when it is first built (hsFill) */
  hsBindIn=root=>{
    root.querySelectorAll("details[data-k]").forEach(d=>d.addEventListener("toggle",()=>{if(d.open)hsFill(d);if(!!OPEN[d.dataset.k]===d.open&&d.dataset.k!=="top")return;OPEN[d.dataset.k]=d.open;keep();}));
    root.querySelectorAll("[data-hsjump]").forEach(b=>b.onclick=()=>{const j=b.dataset.hsjump,tg=document.querySelector(`.hysum details[data-k="${CSS.escape("t:"+j.split("::")[0])}"]`);
      if(tg){tg.open=true;hsFill(tg);OPEN[tg.dataset.k]=true;}
      const el=document.getElementById("hs-"+j);if(!el)return;let p=el.parentElement;
      while(p&&p!==document.body){if(p.tagName==="DETAILS"){p.open=true;hsFill(p);if(p.dataset.k)OPEN[p.dataset.k]=true;}p=p.parentElement;}el.open=true;hsFill(el);OPEN[el.dataset.k]=true;keep();el.scrollIntoView({block:"start"});scrollBy(0,-110);});
    root.querySelectorAll("[data-hsu]").forEach(b=>b.onclick=()=>hsOpenRef(type,b.dataset.hsu,b.dataset.hsp));
    root.querySelectorAll("[data-hsset]").forEach(b=>b.onclick=()=>{keep();hsStartSet(type,b.dataset.hsset,!!b.dataset.hsonly);});
    if(root.querySelector("#stOpenAll")||root.querySelector("[data-str]"))hsStatsBind(type,OPEN,keep);};
  hsBindIn(document.querySelector(".hysum"));
  $("hsOpenAll").onclick=()=>{let ds;do{ds=[...document.querySelectorAll(".hysum details[data-k]")].filter(d=>!d.open);ds.forEach(d=>{d.open=true;hsFill(d);OPEN[d.dataset.k]=true;});}while(ds.length);keep();};
  $("hsCloseAll").onclick=()=>{document.querySelectorAll(".hysum details[data-k]").forEach(d=>{if(d.dataset.k==="top")return;d.open=false;OPEN[d.dataset.k]=false;});keep();};
  document.querySelectorAll("[data-hsvw]").forEach(b=>b.onclick=()=>{OPEN._vw=b.dataset.hsvw;keep();rHySum(type);scrollTo(0,0);});
  document.querySelectorAll("[data-hssty]").forEach(b=>b.onclick=()=>{OPEN._sty=b.dataset.hssty;keep();rHySum(type);scrollTo(0,0);});
}

/* ================= MEQ (modified essay question) =================
   โครงสร้าง: ข้อ (case) → parts[] = ชุด part ที่เปิดพร้อมกัน (มีข้อมูลใหม่คั่น = เปิดทีละชุด) → subs[] = Part (คำถามย่อย)
   สไตล์ 1 = case-based (มีเคส + Part ต่อเนื่อง) · สไตล์ 2 = short answer (q.sa: ข้อเดียวจบ ไม่มี part)
   ไฟล์นี้ต่อหน้า app.js ใน <script> เดียวกัน — ใช้ของใน app.js ได้เฉพาะตอนเรียกฟังก์ชัน (ห้ามอ้างที่ top level)
   ความคืบหน้า: P.meq = {a1:{uid:rec}, a2:{uid:rec}, star:{uid:[on,ts]}, v:{…มุมมองปัจจุบัน}} · rec = {t,g,gm,c,cs,kg,ai,ps,sd,reo,pz,pt,time,sub,ts} */
var MQT=null,MQTi=null,MQsaveT=null;var MQAI={busy:{},err:{}};
/* OSCE uses this same engine: stations = W.OS (osce_b*.js, one Part — every sub-question opens together), progress = P.osce (MEQ = W.MQ / P.meq).
   Which one is in use follows the ward's exam-type tab (P.type), or an explicit kind ("MEQ" | "OSCE"). */
function mqKind(wid){wid=wid||ward;const P=wid&&st.w&&st.w[wid];return P&&P.type==="OSCE"?"OSCE":"MEQ";}
const mqKN=()=>mqKind();
const mqIsOS=()=>mqKind()==="OSCE";
/* ข้อเขียนตอบที่ย้ายมาจาก OSCE (ไม่มีอาจารย์, q.mst — tools/osce2meq.js, ผู้ใช้สั่ง 17 ธ.ค. 2026, Subspe Sx): อยู่แท็บ MEQ แต่หน้าตา/คะแนน checklist แบบสถานี */
const mqStn=q=>mqIsOS()||!!(q&&q.mst);
const mqSa=q=>!!(q&&(q.sa||q.mst));
/* ความคืบหน้าที่เคยทำไว้ตอนข้อยังอยู่แท็บ OSCE → คัดมาไว้ใน MEQ (ที่ใหม่กว่าชนะ; ของเดิมใน P.osce คงไว้ให้ประวัติ Morning / Legendary เก่า) */
var MQ_MIG={};
function mqMigr(wid,L){const P=st.w&&st.w[wid];if(!P||MQ_MIG[wid]===P||!P.osce)return;MQ_MIG[wid]=P;if(!L.some(q=>q.mst))return;const o=P.osce,m=mqInitP(P,"MEQ");
  L.forEach(q=>{if(!q.mst)return;const u=q.uid;["a1","a2"].forEach(a=>{const x=o[a]&&o[a][u],y=m[a][u];if(x&&(!y||(x.ts||0)>(y.ts||0)))m[a][u]=JSON.parse(JSON.stringify(x));});
    const s=o.star&&o.star[u],t=m.star[u];if(s&&(!t||(s[1]||0)>(t[1]||0)))m.star[u]=s.slice();});}
function mqL(wid,kind){wid=wid||ward;const W=WARDS[wid];if(!W)return [];kind=kind||mqKind(wid);const OS=kind==="OSCE",L=OS?(W.OS||(W.OS=[])):(W.MQ||(W.MQ=[]));
  if(!L._ok){L._ok=1;const seen={};L.forEach((q,n)=>{if(!Array.isArray(q.parts)||!q.parts.length)q.parts=[{subs:q.subs||[]}];q.subs=[];
    q.parts.forEach((p,pi)=>{p.i=pi;p.subs=p.subs||[];p.subs.forEach((s,k)=>{s._p=pi;s._k=k;s._i=q.subs.length;if(OS&&!(s.tags||[]).length&&q.topic)s.tags=[q.topic];q.subs.push(s);});});
    let u=q.ukey||((OS?"OS|":"MQ|")+q.set+"|"+q.file+"|"+q.page+"|"+q.orig);if(seen[u])u+="#"+(++seen[u]);else seen[u]=1;q.uid=u;q.n=n;})
    /* files are loaded meq_b1, b2, b3 … — keep each set together in the order its first file appears (ไฟล์ดำ p1–5, p6–15 …, then short ans …) */
    const so0=[...new Set(L.map(q=>q.set))],so=so0.slice().sort((a,b)=>(typeof yrNum==="function"?yrNum(b)-yrNum(a):0)||so0.indexOf(a)-so0.indexOf(b));   /* newest year first like MCQ (P’Pugun/Prac, 79, 78 …) — user 14 Nov 2026; same year keeps file order */
    const rk=r=>{r=String(r||"");return /^RoX/.test(r)?"~"+r:r;};   /* within a year: rotation A → B → C → D → X (like MCQ), then file order */
    L.sort((a,b)=>so.indexOf(a.set)-so.indexOf(b.set)||(rk(a.ro)<rk(b.ro)?-1:rk(a.ro)>rk(b.ro)?1:0)||a.n-b.n);L.forEach((q,i)=>{q.n=i;if(q.mst)q.subs.forEach(s=>{s._st=1;s._xt=q.xt;});});}
  if(!OS&&W.cfg&&W.cfg.osceToMEQ)mqMigr(wid,L);
  return L;}
function mqInitP(P,kind){const K=(kind||(P&&P.type==="OSCE"?"OSCE":"MEQ"))==="OSCE"?"osce":"meq";const m=P[K]=P[K]||{};m.a1=m.a1||{};m.a2=m.a2||{};m.star=m.star||{};m.v=m.v||{};const v=m.v;
  v.set=v.set||"all";v.sec=v.sec||"all";v.status=v.status||"all";v.style=v.style||"all";v.tags=Array.isArray(v.tags)?v.tags:[];v.gl=Array.isArray(v.gl)?v.gl:[];v.tg=v.tg&&Array.isArray(v.tg.tags)?v.tg:tgNorm(v.tg);
  /* Tag filter of Ward staff (tgs) and Advisor (tga) — own selection, same panel as the Service round (user 17 Nov 2026, ทวทว) */
  v.tgs=v.tgs&&Array.isArray(v.tgs.tags)?v.tgs:tgNorm(v.tgs);v.tga=v.tga&&Array.isArray(v.tga.tags)?v.tga:tgNorm(v.tga);return m;}
function mqS(){return mqInitP(P_());}
function mqA(){return mqS()["a"+ph()];}
function mqRec(q){return mqA()[q.uid]||(q&&q.ai&&mqIsOS()?(osAIMap()[q.uid]||{}).rec:undefined);}
/* an AI station of a Legendary OSCE run read in the Advisor round: its answers live in the run — the first change copies them into the progress */
function mqEns(q){const A=mqA();if(!A[q.uid]&&q.ai&&mqIsOS()){const x=(osAIMap()[q.uid]||{}).rec;if(x)A[q.uid]=JSON.parse(JSON.stringify(x));}return A[q.uid]||(A[q.uid]={t:{},g:{},gm:{},c:{},cs:{},ps:0,sd:{},ts:now()});}
/* question by uid: the bank, or (OSCE) an AI station written for a Legendary run */
function mqFindU(u){return mqL().find(x=>x.uid===u)||(mqIsOS()?(osAIMap()[u]||{}).q:null)||mqXFind(u)||null;}
/* AI stations of past Legendary / Quality OSCE runs that were reached, with a progress record built from the run (like osToProg) */
let OSAIC={k:"",m:{}};
function osAIMap(){const P=P_();if(!P)return {};const H=P.osHist||[],k=ward+"|"+H.length+"|"+(H.length?H[H.length-1].id+"|"+(H[H.length-1].end||0):"");if(OSAIC.k===k)return OSAIC.m;const m={};
  H.forEach(rs=>{if(!rs||!rs.gen||!Array.isArray(rs.seq))return;const O=osOrder(rs);rs.seq.forEach((sl,ix)=>{if(sl.k!=="st"||!sl.u||!rs.gen[sl.u]||O.indexOf(ix)>=(rs.reached||O.length))return;const q=osSt(rs,sl.u);if(!q)return;
    const x={t:{},g:{},gm:{},c:{},cs:{},ps:q.parts.length,sd:{},sub:1,at:rs.end||rs.ts||0,ts:rs.end||rs.ts||0,time:rs.per,from:rs.kind};
    q.subs.forEach(s=>{const i=s._i,t=(((rs.ans||{})[ix]||{})[i]||"");if(t)x.t[i]=t;const c=osTicks(rs,ix,s);if(c.length){x.c[i]=c;x.cs[i]=mqSig(s);}const f=osSubFrac(rs,ix,s);if(f!==null&&(t||c.length))x.g[i]=f>=1?2:f>0?1:0;x.sd[i]=1;});
    m[q.uid]={q,rec:x,run:rs.id};});});
  OSAIC={k,m};return m;}
function mqTouch(q){const r=mqRec(q);if(r)r.ts=now();}
function mqSave(q){if(q)mqTouch(q);if(q&&q.mst&&mqIsOS())MQ_MIG={};clearTimeout(MQsaveT);save();}
function mqVset(o){const v=mqS().v;Object.assign(v,o);if(o&&o.tg&&o.tg.on===false&&v.xf)v.xf.service=[];v.ts=now();}
const MQ_STY=[["all","ทุกแบบ"],["case","Case (สไตล์ 1)"],["sa","Short answer (สไตล์ 2)"]];
function mqStyOk(q,sty){sty=sty||mqS().v.style;if(mqIsOS())return sty==="all"||!["ex","noex"].includes(sty)||(sty==="ex"?!!q.ex:!q.ex);return sty==="all"||(sty==="sa"?mqSa(q):!mqSa(q));}
const OS_STY=[["all","ทุกข้อ"],["noex","ไม่มีอาจารย์"],["ex","มีอาจารย์"]];
const mqSTY=()=>mqIsOS()?OS_STY:MQ_STY;
function mqNum(q){return String(q.num||q.orig||q.n+1).replace(/^ข้อ\s*/,"");}   /* q.num = display-only number (e.g. Subspe OSCE "SA 5"); orig stays the key */
function mqTitle(q){return q.title||plain(q.gray||"").replace(/^\d+(\.\d+)?\.?\s*/,"")||plain(q.stem).slice(0,70);}
function mqGL(q,pi){if(mqStn(q))return "ทุกข้อย่อย";const S=q.parts[pi].subs;if(!S.length)return "Part";const a=S[0]._i+1,b=S[S.length-1]._i+1;return a===b?"Part "+a:"Part "+a+"–"+b;}
function mqReo(r,i){return !!(r&&r.reo&&r.reo[i]);}
function mqPs(q,r){r=r||mqRec(q);if(!r)return 0;let p=r.ps||0;while(p<q.parts.length&&q.parts[p].subs.every(s=>r.sd&&r.sd[s._i]&&!mqReo(r,s._i)))p++;return p;}
function mqSubDone(q,s,r){r=r||mqRec(q);if(!r||mqReo(r,s._i))return false;return s._p<(r.ps||0)||!!(r.sd&&r.sd[s._i]);}
function mqCaseDone(q,r){r=r||mqRec(q);return !!(r&&(r.sub||mqPs(q,r)>=q.parts.length));}
function mqAnyDone(q){const r=mqRec(q);return !!r&&q.subs.some(s=>mqSubDone(q,s,r));}
function mqMk(s){return +s.marks||1;}
/* score of one sub as 0–1: MEQ = self grade 2/1/0 · OSCE = share of checklist points ticked (OSCE key = ต้องมีคำนี้ / ต้องได้ n จาก m) unless the grade was picked by hand */
function mqFrac(s,r){const i=s._i,g=r&&r.g&&r.g[i];if(g===undefined||g===null)return null;
  if((mqIsOS()||s._st)&&!(r.gm&&r.gm[i])&&(s.points||[]).length){const c=mqTicks(s,r);if(c.length){if(mqCritMiss(s,c).length)return 0;const sc=mqPtsScore(s,c);if(sc.tot)return mqPtsFrac(s,c);}}return g/2;}
function mqScoreOf(subs,r){let tot=0,got=0,graded=0,full=0;subs.forEach(s=>{const m=mqMk(s);tot+=m;const f=mqFrac(s,r);if(f!==null){graded++;got+=m*f;if(f>=1)full++;}});
  return {tot,got,graded,full,n:subs.length,all:graded===subs.length,perfect:full===subs.length};}
function mqScore(q){const r=mqRec(q);if(!r||!mqCaseDone(q,r))return null;return mqScoreOf(q.subs,r);}
/* ---- one visit of a MEQ case / OSCE station (user 16 Nov 2026; counting rule changed 15 Dec 2026, ทวทว — same as MCQ) ----
   A Part / sub-question answered again keeps showing the new answer and grade. The new answer COUNTS (Ward staff, "ข้อที่ยังไม่ได้เต็ม",
   the Advisor filter, the average) only when "ทำใหม่" was pressed in an EARLIER visit than the answer (press ทำใหม่ → leave → come back → answer).
   Pressing ทำใหม่ and answering in the same visit is not counted: the grade counted before stays in rec.cg[i] = {g,gm,c,cs} (snapshot taken when ทำใหม่ is pressed).
   The visit ends when another case is opened, the question pages are left, or the page is reloaded / closed. */
var MQVIS={u:"",s:{},r:{}};
function mqVisTouch(q){const u=q?q.uid:"";if(MQVIS.u!==u)MQVIS={u,s:{},r:{}};}
function mqVisLeave(){MQVIS={u:"",s:{},r:{}};}
/* answered now: a sub not cleared during this visit → its new answer counts (drop the kept grade) */
function mqVisDone(q,ids){mqVisTouch(q);const x=mqRec(q);ids.forEach(i=>{MQVIS.s[i]=1;if(!MQVIS.r[i]&&x&&x.cg)delete x.cg[i];});}
/* call before a sub is cleared to be answered again: keep the grade counted so far, remember the clear happened in this visit */
function mqVisRedo(q,x,i){if(!x)return;mqVisTouch(q);MQVIS.r[i]=1;x.cg=x.cg||{};if(!(i in x.cg))x.cg[i]={g:x.g&&x.g[i],gm:x.gm&&x.gm[i],c:x.c&&x.c[i],cs:x.cs&&x.cs[i]};}
/* the record as counted (uncounted re-answers replaced by the counted grade) */
function mqCnt(r){if(!r||!r.cg||!Object.keys(r.cg).length)return r;const o=Object.assign({},r);["g","gm","c","cs"].forEach(k=>{o[k]=Object.assign({},r[k]||{});});
  for(const i in r.cg){const c=r.cg[i]||{};["g","gm","c","cs"].forEach(k=>{if(c[k]===undefined||c[k]===null)delete o[k][i];else o[k][i]=c[k];});}return o;}
const mqCntHas=(r,i)=>!!(r&&r.cg&&(i in r.cg));
function mqScoreC(q){const r=mqRec(q);if(!r||!mqCaseDone(q,r))return null;return mqScoreOf(q.subs,mqCnt(r));}
function mqStar(q){const s=mqS().star[q.uid];return !!(s&&s[0]);}
const mqPct=p=>p>=80?"var(--right)":p>=50?"var(--warn)":"var(--wrong)";
const mqFmt=sec=>{sec=Math.max(0,Math.round(sec||0));return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");};
const mqNl=s=>esc(s).replace(/\n/g,"<br>");
function mqImg(k){return IMGS[k]?`<figure>${imgHTML(k,"ภาพจากไฟล์ต้นฉบับ",1)}<figcaption>จากไฟล์ต้นฉบับ</figcaption></figure>`:"";}
function mqRich(s){return String(s||"").replace(/\{\{IMG:(\w+)\}\}/g,(m,k)=>mqImg(k));}
function mqImgs(x,note){if(!x)return note?`<div class="img-missing">🖼 ${note}</div>`:"";const L=[].concat(x).filter(k=>IMGS[k]);return L.length?`<div class="stem-img">${L.map(k=>imgHTML(k,"ภาพประกอบโจทย์",1)).join("")}${note?`<div class="img-note">${note}</div>`:""}</div>`:"";}
function mqTopics(){const W=W_(),T=((mqIsOS()?W.cfg.osceTopics:W.cfg.meqTopics)||[]).map(t=>Array.isArray(t)?t:[t.id,t.name]),have=new Set();mqL().forEach(q=>q.subs.forEach(s=>(s.tags||[]).forEach(t=>have.add(t))));
  const o=T.filter(([k])=>have.has(k));have.forEach(k=>{if(!o.some(x=>x[0]===k))o.push([k,k]);});return o;}
const mqTN=k=>(mqTopics().find(x=>x[0]===k)||[k,k])[1];
/* Service round Tag filter: a case counts by the Tags of all its Parts, because the Service round opens the whole case */
const mqQTags=q=>[...new Set(q.subs.flatMap(s=>s.tags||[]))];
/* Tags for the Ward staff / Advisor filters — AI stations / cases without per-part Tags fall back to their topic */
const mqQTagsX=q=>{const t=mqQTags(q);return t.length?t:q.topic?[q.topic]:[];};
/* แบบข้อ (แท็กชุดที่ 2 ของ MEQ: Imaging, Spot Diagnosis, … แบบหัวข้อ OSCE) — config meqTypes + q.xt · มีเฉพาะวอร์ดที่ MEQ เป็นข้อสั้นจากสถานี (วอร์ด long case ไม่มี) · ผู้ใช้สั่ง 17 ธ.ค. 2026
   v.xf[round] = แบบข้อที่เลือก (ว่าง = ทุกแบบ) ใช้ร่วมกับ Tag เรื่อง medical (ต้องผ่านทั้งสอง) */
function mqXT(){if(mqIsOS())return [];const T=((W_().cfg||{}).meqTypes||[]).map(t=>[t.id,t.name]);if(!T.length)return [];const have=new Set();mqL().forEach(q=>(q.xt||[]).forEach(t=>have.add(t)));return T.filter(t=>have.has(t[0]));}
const mqXN=k=>(((W_().cfg||{}).meqTypes||[]).find(t=>t.id===k)||{name:k}).name;
const mqXSel=rk=>{const v=mqS().v;v.xf=v.xf||{};return Array.isArray(v.xf[rk])?v.xf[rk]:(v.xf[rk]=[]);};
const mqXOk=(q,rk)=>{if(mqIsOS())return true;const S=mqXSel(rk);return !S.length||(q.xt||[]).some(t=>S.includes(t));};
function mqXBar(rk,base){const T=mqXT();if(!T.length)return "";const S=mqXSel(rk),c={};base.forEach(q=>(q.xt||[]).forEach(t=>{c[t]=(c[t]||0)+1;}));
  return `<div class="tl-h">แบบข้อ (หัวข้อแบบ OSCE) <span class="hint">เลือกได้หลายแบบ · ไม่เลือก = ทุกแบบ</span></div><div class="chips"><button class="chip" type="button" data-mxt="" aria-pressed="${!S.length}">${S.length?`ทุกแบบ (เลือก ${S.length})`:"ทุกแบบ"}</button>${T.map(([k,n])=>`<button class="chip" type="button" data-mxt="${esc(k)}" aria-pressed="${S.includes(k)}">${esc(n)} <span class="cnt">${c[k]||0}</span></button>`).join("")}</div>`;}
/* ป้าย Tag บนหน้าโจทย์ MEQ เหมือน MCQ (ก่อนและหลังตอบ): เคสหลาย Part โชว์เฉพาะของ Part ที่เปิดแล้ว · เคส Morning round ไม่โชว์จนกว่าจะทำครบ (ไม่ใบ้ระบบ) */
function mqTagRow(q){if(mqIsOS()||(mqTM()&&!q.mst)||(q.mday&&!mqCaseDone(q)))return "";const ps=mqPs(q),T=[...new Set(q.subs.filter(s=>s._p<=ps).flatMap(s=>s.tags||[]))],X=q.xt||[];if(!T.length&&!X.length)return "";
  return `<div class="ttags">${T.length?`<span class="tl">เรื่อง</span>${T.map(t=>`<span class="tt">${esc(mqTN(t))}</span>`).join("")}`:""}${X.length?`<span class="tl">แบบข้อ</span>${X.map(t=>`<span class="tt">${esc(mqXN(t))}</span>`).join("")}`:""}</div>`;}
const mqRTg=rk=>{const v=mqS().v;return rk==="staff"?v.tgs:rk==="advisor"?v.tga:rk==="service"?v.tg:null;};
/* Tag list for a panel: the ward's topics first (with their names), then any other Tag the questions carry */
const mqTgAll=qs=>{const T=mqTopics(),have=new Set();qs.forEach(q=>mqQTagsX(q).forEach(t=>have.add(t)));return tgSort(T.filter(([k])=>have.has(k)).concat([...have].filter(k=>!T.some(x=>x[0]===k)).map(k=>[k,k])));};
/* ---- topic context (Unit round): only Parts tagged with a chosen topic ---- */
const mqTM=()=>!mpqOn()&&mqS().v.ctx==="topic";
const mqTmatch=s=>{const v=mqS().v,X=(v.xf&&v.xf.unit)||[];if(!v.tags.length&&!X.length)return false;return (!v.tags.length||(s.tags||[]).some(t=>v.tags.includes(t)))&&(!X.length||(s._xt||[]).some(t=>X.includes(t)));};
const mqTAny=()=>{const v=mqS().v;return v.tags.length>0||((v.xf&&v.xf.unit)||[]).length>0;};
const mqTsubs=(q,pi)=>q.parts[pi].subs.filter(mqTmatch);
function mqTDone(q,pi){const r=mqRec(q);return !!r&&mqTsubs(q,pi).every(s=>mqSubDone(q,s,r));}
function mqTParts(q){return q.parts.filter(p=>p.subs.some(mqTmatch)).map(p=>p.i);}
function mqFirstT(q){const ps=mqTParts(q);const f=ps.find(pi=>!mqTDone(q,pi));return f!==undefined?f:(ps[0]||0);}
function mqViewable(q,pi){if(pi<0||pi>=q.parts.length)return false;return mqTM()?q.parts[pi].subs.some(mqTmatch):pi<=mqPs(q);}
function mqDefPart(q){return mqTM()?mqFirstT(q):Math.min(mqPs(q),q.parts.length-1);}
function mqReoIds(q,pi){const r=mqRec(q);return r?(mqTM()?mqTsubs(q,pi):q.parts[pi].subs).filter(s=>mqReo(r,s._i)).map(s=>s._i):[];}
function mqCur(){if(mpqOn()){const q=mqFindU(MPQ.u);if(!q)return null;if(!mqViewable(q,+MPQ.pi||0))MPQ.pi=mqDefPart(q);return {q,pi:+MPQ.pi||0};}const v=mqS().v,q=mqFindU(v.u);if(!q)return null;let pi=+v.pi||0;if(!mqViewable(q,pi))pi=v.pi=mqDefPart(q);return {q,pi};}
function mqPDone(q,pi){return mqTM()?mqTDone(q,pi):pi<mqPs(q);}
function mqAnswering(){if(view!=="mq")return false;const c=mqCur();if(!c)return false;const {q,pi}=c;return !mqPDone(q,pi)||mqReoIds(q,pi).length>0;}
function mqPaused(){const c=mqCur(),r=c&&mqRec(c.q);return !!(r&&r.pz&&r.pz[c.pi]);}
/* ---- count-up timer (every MEQ question; pauses when the page is hidden or you leave) ---- */
function mqTStart(){if(mqIsOS()||!mqAnswering()||mqPaused())return;const c=mqCur();if(!MQT)MQT={u:c.q.uid,pi:c.pi,p:ph(),w:ward,k:mqKind()==="OSCE"?"osce":"meq",t0:now()};clearInterval(MQTi);MQTi=setInterval(mqTPaint,1000);mqTPaint();}
function mqTStop(){clearInterval(MQTi);MQTi=null;if(MQT){const x=MQT;MQT=null;const P=st.w&&st.w[x.w];const M=P&&P[x.k||"meq"],r=M&&M["a"+x.p]&&M["a"+x.p][x.u];
  if(r){const dt=Math.max(0,(now()-x.t0)/1000);r.time=(r.time||0)+dt;r.pt=r.pt||{};r.pt[x.pi]=(r.pt[x.pi]||0)+dt;r.ts=now();persist();cloudPush();}}}
function mqElapsed(q,pi){const r=mqRec(q)||{},live=MQT&&MQT.u===q.uid?(now()-MQT.t0)/1000:0;return {all:(r.time||0)+live,part:((r.pt&&r.pt[pi])||0)+(MQT&&MQT.u===q.uid&&MQT.pi===pi?live:0)};}
function mqTPaint(){const el=$("mqTimer");if(!el){if(view!=="mq")mqTStop();return;}const c=mqCur();if(!c)return;const e=mqElapsed(c.q,c.pi),multi=c.q.parts.length>1;
  el.classList.toggle("paused",mqPaused());el.textContent=(mqPaused()?"⏸ ":"⏱ ")+(multi?`${mqGL(c.q,c.pi)} ${mqFmt(e.part)} · ทั้งข้อ ${mqFmt(e.all)}`:mqFmt(e.all));}
document.addEventListener("visibilitychange",()=>{try{if(document.visibilityState==="hidden")mqTStop();else if(view==="mq")mqTStart();}catch(e){}});
function mqTogglePause(){const c=mqCur();if(!c||!mqAnswering())return;const x=mqEns(c.q);x.pz=x.pz||{};if(x.pz[c.pi]){delete x.pz[c.pi];mqSave(c.q);mqView();}else{mqTStop();x.pz[c.pi]=1;mqSave(c.q);mqView();}}
function mqTReset(){const c=mqCur();if(!c||!mqAnswering())return;mqTStop();const x=mqEns(c.q);x.pt=x.pt||{};x.time=Math.max(0,(x.time||0)-(x.pt[c.pi]||0));x.pt[c.pi]=0;mqSave(c.q);mqView();}
/* ---- checklist + keyword suggestion (works on the website with no AI, unlimited) ---- */
function mqSig(s){const t=JSON.stringify(s.points||[]);let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))|0;return (h>>>0).toString(36);}
function mqTicks(s,r){const i=s._i;return (r&&r.c&&r.c[i]&&r.cs&&r.cs[i]===mqSig(s))?r.c[i]:[];}
/* checklist structure (ผู้ใช้สั่ง 1 พ.ย. 2026, OSCE + MEQ ทุกวอร์ด ทั้งสองเว็บ): s.secs = [[หัวข้อใหญ่, index ข้อแรกของหัวข้อ],…] · s.crit = index ข้อ "ห้ามขาด" — ขาดข้อใดข้อหนึ่ง = ข้อย่อยนั้น 0 คะแนน (กดให้คะแนนเองทับได้) */
function mqPtOK(p,v){if(typeof p==="string")return v===true;const n=p.need||1;return (Array.isArray(v)?v.filter(Boolean).length:0)>=n;}
function mqCritMiss(s,c){return (s.crit||[]).filter(j=>s.points&&s.points[j]!==undefined&&!mqPtOK(s.points[j],(c||[])[j]));}
function mqPtLabel(p){return typeof p==="string"?p:(p.label||p.any.join(" / "));}
function mqSecHead(s,j,c){const S=s.secs||[],k=S.findIndex(x=>x[1]===j);if(k<0)return "";const end=k+1<S.length?S[k+1][1]:s.points.length;let ok=0;for(let x=j;x<end;x++)if(mqPtOK(s.points[x],(c||[])[x]))ok++;
  return `<li class="psec"><span>${esc(S[k][0])}${S[k][2]>0?` <span class="pn">(${S[k][2]}%)</span>`:""}</span><span class="pn">${ok}/${end-j}</span></li>`;}
const mqCritTag=(s,j)=>(s.crit||[]).includes(j)?' <span class="crit">✱ ห้ามขาด</span>':"";
function mqCritWarn(s,c){const m=mqCritMiss(s,c);return m.length?`<div class="critmiss">❌ ขาดข้อห้ามขาด: ${m.map(j=>mqPtLabel(s.points[j])).join(" · ")} → ข้อย่อยนี้ได้ 0 คะแนน (กดให้คะแนนเองทับได้)</div>`:"";}
/* เฉลย MEQ/OSCE ไม่ใช่เฉลยทางการ (ผู้ใช้สั่ง 1 พ.ย. 2026) — กล่องเหลืองใต้เฉลยทุกข้อย่อย */
function mqKeyWarn(s){const ai=!s.key||/เฉลยโดย Claude|ไม่มีเฉลย/.test(s.key);return `<div class="kwarn">⚠ เฉลยนี้ไม่ใช่เฉลยทางการ เชื่อถือได้ไม่ 100% — ${ai?"ไฟล์ไม่มีเฉลยข้อนี้ Claude เฉลยเอง":"มาจากไฟล์ของรุ่นพี่ Claude ตรวจและเติมแล้ว"} · ถ้าไม่แน่ใจให้เทียบตำรา/guideline</div>`;}
/* สัดส่วนคะแนน: ถ้าหัวข้อใหญ่มีน้ำหนัก (s.secs[k][2]) → คิดแต่ละหัวข้อเป็นสัดส่วนของข้อที่ทำได้ในหัวข้อนั้น × น้ำหนัก · ไม่มีน้ำหนัก → นับทุกข้อเท่ากัน (แบบเดิม) */
function mqPtsFrac(s,c){const S=s.secs||[];if(!S.some(x=>x[2]>0)){const sc=mqPtsScore(s,c);return sc.tot?sc.got/sc.tot:0;}
  let W=0,G=0;S.forEach((x,k)=>{const a=x[1],b=k+1<S.length?S[k+1][1]:s.points.length,w=+x[2]||0;let tot=0,got=0;for(let j=a;j<b;j++){const p=s.points[j];if(typeof p==="string"){tot++;if((c||[])[j]===true)got++;}else{const n=p.need||1,v=Array.isArray((c||[])[j])?c[j].filter(Boolean).length:0;tot+=n;got+=Math.min(n,v);}}
    if(tot&&w){W+=w;G+=w*got/tot;}});return W?G/W:0;}
function mqPtsScore(s,c){let tot=0,got=0;(s.points||[]).forEach((p,j)=>{if(typeof p==="string"){tot++;if(c[j]===true)got++;}else{const n=p.need||1,v=Array.isArray(c[j])?c[j].filter(Boolean).length:0;tot+=n;got+=Math.min(n,v);}});return {tot,got};}
function mqRx(p,t){try{return new RegExp(p,"i").test(t);}catch(e){return false;}}
/* count-limited sub (s.lim = N, user 14 Nov 2026): "list 3 …" — only the first N items typed count, the rest are ignored even if right */
function mqItems(t){t=String(t||"").trim();if(!t)return [];const cl=x=>x.replace(/^\s*(?:[-•*·–]|\(?\d+[.)]|\(?[a-e][.)])\s*/i,"").trim();
  let L=t.split(/\n+/).map(cl).filter(Boolean);if(L.length>1)return L;
  L=t.split(/\s+(?=\(?\d+[.)]\s)/).map(cl).filter(Boolean);if(L.length>1)return L;
  return t.split(/\s*[,;]\s*|\s+(?:และ|and)\s+/i).map(cl).filter(Boolean);}
function mqLimT(s,t){return s&&s.lim&&t?mqItems(t).slice(0,s.lim).join("\n"):t;}
function mqKwTicks(s,t){t=mqLimT(s,t);const K=s.kw||[];return (s.points||[]).map((p,j)=>{const k=K[j];if(typeof p==="string")return !!(k&&k.some(x=>mqRx(x,t)));return p.any.map((a,m)=>!!(k&&k[m]&&k[m].some(x=>mqRx(x,t))));});}
function mqAutoFull(s,t){if(!s.auto||!t)return false;t=mqLimT(s,t);if((s.auto.all||[]).some(r=>!mqRx(r,t)))return false;const A=s.auto.any||[];return A.filter(r=>mqRx(r,t)).length>=(A.length?(s.auto.need||1):0);}
function mqKwGrade(s,t){if(!t)return null;if(mqAutoFull(s,t))return {grade:2,auto:1};if(!s.kw||!(s.points||[]).length)return null;const c=mqKwTicks(s,t),sc=mqPtsScore(s,c),cm=mqCritMiss(s,c).length;return {grade:cm?0:sc.got>=sc.tot?2:sc.got>0?1:0,got:sc.got,tot:sc.tot,c};}
function mqKwFill(q,subs){const x=mqEns(q);x.kg=x.kg||{};x.c=x.c||{};x.cs=x.cs||{};x.g=x.g||{};x.gm=x.gm||{};
  subs.forEach(s=>{const i=s._i,t=((x.t&&x.t[i])||"").trim();delete x.kg[i];if(!t)return;const k=mqKwGrade(s,t);if(!k)return;
    x.kg[i]={grade:k.grade,got:k.got,tot:k.tot,auto:k.auto||0};if(k.c){x.c[i]=k.c;x.cs[i]=mqSig(s);}if(!x.gm[i])x.g[i]=k.grade;});}
const MQ_GOOD="ตอบถูกตามที่โจทย์ถาม ตรงกับเกณฑ์ \"ได้\" ของข้อนี้ — รายละเอียดอื่นในเฉลยเป็นความรู้เสริม";
function mqSug(s,r){const t=((r&&r.t&&r.t[s._i])||"").trim();if(!t)return null;const ai=r.ai&&r.ai[s._i];
  if(mqAutoFull(s,t))return {grade:2,why:(ai&&ai.grade===2&&ai.why)||"คำตอบมีคำสำคัญตรงเกณฑ์ \"ได้\" ของข้อนี้"};
  if(ai&&ai.grade!=null)return {grade:ai.grade,why:ai.why||"",src:"ai"};
  const k=r.kg&&r.kg[s._i];if(k)return {grade:k.grade,why:k.tot?`เจอคำสำคัญ ${k.got}/${k.tot} ประเด็น`:"",src:"kw"};return null;}
/* ---- Claude / own-key grading (sample capability inside claude.ai) ---- */
function mqAiPrompt(q,pi,subs,r){const P=q.parts,part=P[pi],W=W_();
  let t=`คุณคืออาจารย์แพทย์ผู้ตรวจข้อสอบ ${mqKN()} วอร์ด ${W.cfg.name} ของนักศึกษาแพทย์ไทยชั้นปีที่ 4
หน้าที่: อ่านคำตอบของนักศึกษาในแต่ละ Part ด้านล่าง แล้วประเมินเทียบกับโจทย์ เคส เฉลย เกณฑ์ และเฉลยในไฟล์ (ของรุ่นพี่)
ขั้นตอนตรวจแต่ละ Part:
1) อ่าน "เกณฑ์ให้คะแนน" ก่อน — เกณฑ์เป็นตัวตัดสินหลักเสมอ
2) ตัดสินว่าตรงกับเกณฑ์ระดับใด: "ได้" / "บางส่วน" / "ไม่ได้" ใส่ level และ grade ให้ตรงกัน (ได้ = 2, บางส่วน = 1, ไม่ได้ = 0)
3) ถ้าตรงเกณฑ์ "ได้" ต้องให้ "ได้" แม้ตอบสั้น — คำอธิบายเฉลยเป็นความรู้ประกอบ ห้ามหักเพราะไม่ได้อธิบายสิ่งที่โจทย์ไม่ได้ถาม
4) โจทย์ให้ตอบ N อย่าง ตอบถูก N อย่าง = ได้ ไม่ต้องครบทุกอย่างในเฉลย; ตอบเกินไม่หัก เว้นแต่มีอันที่ผิดชัดเจน
5) "บางส่วน" เมื่อถูกไม่ครบตามที่ถาม หรือขาดรายละเอียดที่โจทย์สั่งตรง ๆ (เช่น สั่งให้บอกขนาดยา)
6) คำต่างแต่ความหมายถูกถือว่าถูก สะกดผิดเล็กน้อย/ไทยปนอังกฤษไม่หัก · ข้อมูลผิดที่อันตรายให้หัก · ประเมินเฉพาะที่เขียนจริง
7) เฉลยในไฟล์ของรุ่นพี่เป็นแค่แนวทาง ไม่ได้ถูกเสมอ — ถ้าไม่เห็นด้วย ให้ตรวจตามความรู้ที่ถูกต้องที่สุด แล้วบอกใน assess ว่าไม่เห็นด้วยตรงไหนเพราะอะไร
ตอบเป็น JSON object เท่านั้น ภาษาไทยปนศัพท์แพทย์อังกฤษ:
{"results":[{"id": <id>, "level": "ได้", "grade": 2, "assess": "ประเมิน 2–4 ประโยค ว่าถูก/ผิด/ครบตรงไหน", "missing": "สิ่งที่ขาดตามเกณฑ์ (ว่างได้)", "why": "อ้างเกณฑ์ที่ตรงกับคำตอบ 1 ประโยค"}]}

=== ${q.sa?"โจทย์":"เคส"} ===
${plain(q.stem)}
${q.sp?"\n=== บทผู้ป่วยจำลอง / ผลตรวจที่ผู้คุมบอก ===\n"+plain(q.sp)+"\n":""}`;
  P.slice(0,pi).forEach(p=>{if(p.info)t+=`\n=== ข้อมูลที่ได้ใน ${mqGL(q,p.i)} ===\n${plain(p.info)}\n`;});
  if(part.info)t+=`\n=== ข้อมูลใหม่ก่อน ${mqGL(q,pi)} ===\n${plain(part.info)}\n`;
  subs.forEach(s=>{t+=`
--- Part id=${s._i} (${mqMk(s)} คะแนน) ---
คำถาม: ${plain(s.q||q.stem)}
${s.qx?"โจทย์ต้องการ: "+plain(s.qx)+"\n":""}${s.rubric?"เกณฑ์ให้คะแนน: "+plain(s.rubric)+"\n":""}${(s.points||[]).length?"ประเด็นที่ควรมี: "+mqPtsText(s)+"\n":""}เฉลย: ${plain(s.ans)}
คำอธิบายเฉลย: ${plain(s.exp).slice(0,1600)}
${s.key?"เฉลยในไฟล์: "+plain(s.key).slice(0,1100)+"\n":""}คำตอบของนักศึกษา:
"""
${String(r.t[s._i]).slice(0,3000)}
"""
`;});if(mqStn(q)&&q.topic&&typeof osRefFor==="function"){const R=osRefFor(q.topic,osSubOf(q));if(R.length)t+="\n=== แหล่งอ้างอิงของคณะ (ใช้เทียบได้ แต่ถ้าขัดกับ guideline/ตำรา ให้ยึดแหล่งที่เชื่อถือกว่า) ===\n"+R.map(x=>x.title+"\n"+x.text).join("\n\n")+"\n";}return t;}
function mqPtsText(s){return (s.lim?`[ข้อนี้กำหนดให้ตอบ ${s.lim} อย่าง — นับเฉพาะ ${s.lim} อย่างแรกที่ผู้สอบตอบ เกินมาไม่นับ] ; `:"")+(s.points||[]).map(p=>typeof p==="string"?plain(p):`${plain(p.label||"")} — ตอบ ${p.need||1} อย่างจาก: ${p.any.map(plain).join(" | ")}`).join(" ; ");}
async function mqAiRun(q,pi,force){const k=q.uid+"#"+pi;if(MQAI.busy[k])return;const r=mqRec(q);if(!r)return;
  const subs=(mqTM()?mqTsubs(q,pi):q.parts[pi].subs).filter(s=>!mqReo(r,s._i)&&mqSubDone(q,s,r)&&((r.t&&r.t[s._i])||"").trim()&&(force||!(r.ai&&r.ai[s._i])));
  if(!subs.length)return;let mode="";try{mode=await aiMode();}catch(e){}if(!mode){MQAI.off=1;return;}
  MQAI.busy[k]=1;delete MQAI.err[k];const rer=()=>{const c=view==="mq"&&mqCur();if(c&&c.q===q&&c.pi===pi){const y=scrollY;mqView();scrollTo(0,y);}};rer();
  try{const out=await aiJSON(mqAiPrompt(q,pi,subs,r),3000);const arr=Array.isArray(out)?out:(out&&Array.isArray(out.results)?out.results:[]);
    const x=mqEns(q);x.ai=x.ai||{};x.g=x.g||{};x.gm=x.gm||{};let n=0;const byOrder=arr.length===subs.length&&!arr.every(o=>subs.some(s=>s._i===+o.id));
    arr.forEach((o,j)=>{const id=byOrder?subs[j]._i:+o.id;if(!subs.some(s=>s._i===id))return;const LV={"ได้":2,"ได้เต็ม":2,"บางส่วน":1,"ไม่ได้":0};
      let g=LV[String(o.level||"").trim()];if(g===undefined){g=Math.round(+o.grade);if(!(g===0||g===1||g===2))g=null;}
      if(g!==2&&mqAutoFull(q.subs[id],(x.t&&x.t[id])||"")){g=2;o.why="คำตอบตรงกับเกณฑ์ \"ได้\" ของข้อนี้";o.missing="";o.assess=MQ_GOOD;}
      x.ai[id]={grade:g,assess:String(o.assess||"").slice(0,1500),missing:g===2?"":String(o.missing||"").slice(0,800),why:String(o.why||"").slice(0,400),at:now()};
      if(g!=null&&!x.gm[id])x.g[id]=g;n++;});
    if(!n)MQAI.err[k]="AI ตอบกลับในรูปแบบที่อ่านไม่ได้";mqSave(q);}
  catch(e){const c=e&&e.code;if(["not_granted","sampling_disabled","not_declared","capability_disabled","capability_removed","no_ai"].includes(c))MQAI.off=1;
    else MQAI.err[k]=c==="rate_limited"?"ใช้ AI ถี่เกินไป ลองใหม่อีกสักครู่":c==="invalid_json"?"AI ตอบกลับในรูปแบบที่อ่านไม่ได้":c==="cancelled"?"":"เชื่อมต่อ AI ไม่สำเร็จ";}
  finally{delete MQAI.busy[k];rer();}}
const mqAiAvail=()=>!MQAI.off&&(HAS_CLAUDE()||!!aiCfg().key);
/* ---- rounds ---- */
const MQ_ROUNDS=[
  {k:"grand",n:"Grand round",d:"สุ่ม MEQ จากทั้งคลังทีละข้อ ยำรวมทุกแบบ (case + short answer) ไม่สนชุดหรือหัวข้อ"},
  {k:"service",n:"Service round",d:"ทำ MEQ ตามชุดข้อสอบ เลือกชุดและแบบ (case / short answer) ได้ · เคสเปิด Part ทีละช่วงเหมือนสอบจริง พิมพ์ตอบแล้วดูเฉลย + คะแนนแนะนำ"},
  {k:"morning",n:"Morning round",d:"วันละ 1 เคส (1 โรค) 4–5 Part แนวเดียวกับข้อสอบเก่า · เริ่มจาก CC แล้วซักประวัติเสมอ · ทุกคนได้เคสเดียวกันในวันนั้น · ระหว่างทำไม่บอกอะไรเลยเหมือน Legendary · เคสใหม่ทุกวัน 07:30"},
  {k:"legend",n:"Legendary round",d:"",soon:1,off:1,note:"ปิดไว้ก่อน — ยังไม่เปิดใน MEQ / OSCE"},
  {k:"staff",n:"Ward staff round",d:"ทวนข้อ MEQ ที่ทำแล้วแต่ยังมี Part ที่ไม่ได้เต็ม"},
  {k:"teach",n:"Teaching round",d:"ใบเหลือง · CTA · Flashcard · Oral (ใช้ร่วมกับ MCQ / OSCE)"},
  {k:"advisor",n:"Advisor round",d:"อ่านเฉลยข้อ MEQ ที่ทำแล้ว เรียงข้อที่ทำล่าสุดอยู่บน หรือคะแนนน้อยสุดก่อน · กรองชุด / ได้เต็ม / ★ ได้"},
  {k:"unit",n:"Unit round",d:"ทำ MEQ ตามหัวข้อ เลือกได้หลายหัวข้อ — เปิดเฉพาะ Part ที่ตรงหัวข้อ"},
  {k:"quality",n:"Quality round",d:"",soon:1,note:"จับเวลาแบบใหม่สำหรับ MEQ — รอรายละเอียด"},
  {k:"admission",n:"Admission round",d:"",soon:1,note:"AI ออกโจทย์ให้ตอบแบบ short answer / short essay — กำลังทำ"},
  {k:"specialty",n:"Specialty round",d:"",soon:1,off:1,note:"ปิดไว้ — Specialty round ของ MEQ ยังไม่เปิด"},
  {k:"io",n:"Round I/O",d:"อ่านสรุปเนื้อหาจาก Lecture (L) · Resource (R) · Textbook (T) · โน้ตวอร์ด (N) และรวมตามเรื่อง ที่ Claude สรุปให้ · เห็นไฟล์ของแท็บนี้ + ไฟล์ที่ใช้ร่วม"},
  {k:"longcase",n:"Long case",d:"AI ให้ chief complaint มา แล้วดำเนินเคสเองทีละขั้นแบบสอบ long case เฉลยทีละขั้นสไตล์ MEQ (ใช้ร่วมกับ MCQ / OSCE)"}
];
const MQ_RN=k=>k==="hyset"?(mqS().v.hyt||"High-yield · ทำโจทย์รายเรื่อง"):k==="mhday"?"Morning round (ย้อนดู)":(MQ_ROUNDS.find(r=>r.k===k)||{n:"MEQ"}).n;
/* the round boxes of the MEQ / OSCE tab (OSCE: Legendary round is open — site/osce.js) */
const MQ_SAD={grand:"สุ่มจากข้อสอบเก่า MEQ ทั้งคลังทีละข้อ ไม่สนปีหรือหัวข้อ",service:"เลือกปีและ rotation · เลือกเรื่อง medical (Tag) และแบบข้อ (Imaging, Spot Diagnosis …) ได้ · ข้อย่อยขึ้นพร้อมกัน พิมพ์ตอบแล้วดูเฉลยแบบ checklist + คะแนน",
  staff:"ทวนข้อ MEQ ที่ทำแล้วแต่ยังมีข้อย่อยที่ไม่ได้เต็ม",unit:"ทำ MEQ ตามหัวข้อ — เลือกตามเรื่อง medical หรือตามแบบข้อ หรือทั้งสองอย่าง"};   /* วอร์ดที่ MEQ เป็นข้อสั้นทั้งหมด (Subspe Sx) */
function mqRounds(type){if(type!=="OSCE"&&mSetOn("MEQ")&&!mqRounds._in){mqRounds._in=1;try{return mqRounds(type).map(r=>MQ_SAD[r.k]?Object.assign({},r,{d:MQ_SAD[r.k]}):r);}finally{mqRounds._in=0;}}
  if(type!=="OSCE")return MQ_ROUNDS.map(r=>r.k==="legend"?Object.assign({},r,{note:"ปิดไว้ก่อน — ยังไม่เปิดใน MEQ"}):r.k==="morning"&&mSetOn("MEQ")?Object.assign({},r,{d:"วันละ 3 ข้อ สุ่มจากข้อสอบเก่า MEQ (ข้อที่เคยทำแล้วมาก่อน) · ไม่ซ้ำตลอดทั้งวอร์ด · ชุดใหม่ทุกวัน 07:30"}):r.k==="morning"&&!mornMQOn()?Object.assign({},r,{soon:1,off:1,note:"ปิดไว้ — รูปแบบ Morning round MEQ ของวอร์ดนี้ยังไม่ได้กำหนด"}):r);
  return MQ_ROUNDS.map(r=>{const o=Object.assign({},r);
    if(r.k==="legend"){o.soon=0;o.off=0;o.d="จำลองสอบจริง จำนวนข้อและเวลาเท่าสอบจริงของวอร์ด · IRL (มีผู้คุมจริง) หรือ SIM (พิมพ์ตอบ) · เลือกหัวข้อ วิธีเรียงข้อ ข้อพัก · เพิ่มโจทย์ใหม่จาก AI ได้ · หมดเวลาเปลี่ยนข้อเอง";}
    else if(r.k==="grand")o.d="สุ่มจากข้อสอบเก่า (AC) ทั้งคลังทีละข้อ ไม่สนปีหรือหัวข้อ · ไม่จับเวลา";
    else if(r.k==="service")o.d="เลือกปีและ rotation ที่อยากทำ ทำทีละข้อ ไม่จับเวลา เน้นฝึกตอบ · ข้อย่อยขึ้นพร้อมกัน พิมพ์ตอบแล้วดูเฉลยแบบ checklist + คะแนน";
    else if(r.k==="quality"){o.soon=0;o.d="ข้อสอบเก่าแบบจับเวลาทีละข้อ หมดเวลาเปลี่ยนข้อเอง · เลือกปีที่จะทำ หรือสุ่มจากทั้งคลัง · กำหนดเวลาต่อข้อเอง";}
    else if(r.k==="staff")o.d="ทวนข้อ OSCE ที่ทำแล้วแต่ยังมีข้อย่อยที่ไม่ได้เต็ม";
    else if(r.k==="advisor")o.d="อ่านเฉลยข้อ OSCE ที่ทำแล้ว รวมสถานีที่ AI สร้างใน Legendary round · เรียงข้อที่ทำล่าสุดอยู่บน หรือคะแนนน้อยสุดก่อน · กรองชุด / ได้เต็ม / ★ ได้";
    else if(r.k==="unit")o.d="สถานีใหม่ที่ Claude แต่งจากไฟล์ของวอร์ด แยกตามหัวข้อใหญ่/เล็ก OSCE · เลือกหัวข้อและจำนวน แล้วสุ่มใหม่ทุกครั้งเหมือน Unit round MCQ (เจอซ้ำได้) · ทำทีละสถานี ไม่จับเวลา";
    else if(r.k==="morning"){o.soon=0;o.off=0;o.d="วันละ 3 สถานี: ข้อสอบเก่า 1 + สถานี Unit round 2 (ขาดฝั่งไหนเติมจากอีกฝั่ง) · ไม่ซ้ำตลอดทั้งวอร์ด · ชุดใหม่ทุกวัน 07:30";}
    else if(r.k==="specialty"){o.soon=0;o.off=0;o.d="สถานีใหม่ที่ AI สร้างทีละสถานี เนื้อหาจาก Round I/O ของแท็บ OSCE เท่านั้น · เลือกเรื่อง / ไฟล์ (L · R · T · N) เอง หรือสุ่มทั้งหมด";}
    else if(r.k==="admission")o.note="AI ออกสถานี OSCE ใหม่ — รอรายละเอียด";
    else if(["teach","longcase"].includes(r.k))o.d=r.d.replace(/MCQ \/ OSCE/,"MCQ / MEQ");
    return o;});}
function mqStaffL(){return mqL().filter(q=>{const r=mqRec(q),rc=mqCnt(r);return r&&q.subs.some(s=>(mqSubDone(q,s,r)||mqCntHas(r,s._i))&&!(rc.g&&rc.g[s._i]===2));});}
/* Advisor round (MEQ / OSCE): every case/station answered (OSCE also the AI stations of Legendary runs) · filters: sets/Ro, full or not, ★ · order: newest first (user 13 Nov 2026) or lowest score first */
const mqRecTs=q=>{const r=mqRec(q);return r?(r.ts||r.at||0):0;};
function mqAdvL(){const v=mqS().v,L=mqL().concat(mqIsOS()?Object.values(osAIMap()).map(x=>x.q).filter(q=>!mqL().some(y=>y.uid===q.uid)):[],mqXAll()),as=v.aset||"all",st=v.ast||"all";
  return L.filter(mqAnyDone).filter(q=>as==="all"||as.split("|").includes(mqSK(q))).map(q=>{const r=mqRec(q),S=q.subs.filter(s=>mqSubDone(q,s,r)),sc=mqScoreOf(S,mqCnt(r));return [q,sc.tot?sc.got/sc.tot:1];})
    .filter(x=>st==="all"||(st==="full"?x[1]>=1:st==="notfull"?x[1]<1:st==="note"?noted(x[0].uid):mqStar(x[0])))
    .sort((a,b)=>v.aord==="score"?a[1]-b[1]||(a[0].n||0)-(b[0].n||0):mqRecTs(b[0])-mqRecTs(a[0])||a[1]-b[1]).map(x=>x[0]);}
function mqPass(q,f){if(f==="todo")return !mqCaseDone(q);if(f==="notfull"){const sc=mqScoreC(q);return !!sc&&!sc.perfect;}if(f==="star")return mqStar(q);if(f==="note")return noted(q.uid);return true;}
function mqTPass(q,f){const ps=mqTParts(q);if(!ps.length)return false;if(f==="todo")return ps.some(pi=>!mqTDone(q,pi));
  if(f==="notfull"){const r=mqCnt(mqRec(q));return ps.some(pi=>mqTDone(q,pi)&&mqTsubs(q,pi).some(s=>!(r&&r.g&&r.g[s._i]===2)));}if(f==="star")return mqStar(q);if(f==="note")return noted(q.uid);return true;}
const mqSK=q=>q.ro?q.set+" "+q.ro:q.set;   /* chip key of a MEQ set (rotation kept apart) */
/* พาร์ทในไฟล์ รวมชื่อเดียวกันทุกปี: "Part 1: MEQ" / "Part I: MEQ" / "MEQ OB" → MEQ · Recall / Short answer → Recall · Long case */
const mqSecG=q=>{if(q.mst)return "";/* ข้อที่ย้ายมาจาก OSCE (Subspe Sx) เป็นข้อเขียนตอบทั้งหมด → ไม่แสดงแถวพาร์ทในไฟล์ (ผู้ใช้สั่ง 22 ธ.ค. 2026) */const s=String(q.sec||"").replace(/^Part\s+[\dIVX]+\s*[:.\-–]\s*/i,"").trim();if(!s)return "";if(/^OS\|/.test(q.uid||""))return s;   /* OSCE: keep the file section name as is (e.g. Subspe "Short Answers", 20 Nov 2026) */
  if(/long\s*case/i.test(s))return "Long case";if(/recall|short\s*answer/i.test(s))return "Recall / Short answer";if(/^MEQ\b/i.test(s))return "MEQ";return s;};
const MQ_SECO=["MEQ","Recall / Short answer","Long case"];
const mqSecs=L=>{const a=[...new Set(L.map(mqSecG).filter(Boolean))];return a.sort((x,y)=>{const i=MQ_SECO.indexOf(x),j=MQ_SECO.indexOf(y);return (i<0?99:i)-(j<0?99:j);});};
const mqSecOk=q=>{const v=mqS().v;return !!q.mst||!v.sec||v.sec==="all"||v.sec.split("|").includes(mqSecG(q));};
function mqList(rk){const v=mqS().v,L=mqL(),setOk=q=>v.set==="all"||v.set.split("|").includes(mqSK(q));rk=rk||v.r;
  if(rk==="hyset")return (v.hyl||[]).map(mqFindU).filter(Boolean);   /* High-yield: โจทย์ของเรื่องนั้น (site/hysum.js, 10 Dec 2026) */
  if(rk==="staff")return mqStaffL().filter(q=>mqStyOk(q)&&mqXOk(q,rk)&&tgPass(mqQTagsX(q),v.tgs));
  if(rk==="advisor")return mqAdvL().filter(q=>mqStyOk(q)&&mqXOk(q,rk)&&tgPass(mqQTagsX(q),v.tga));
  if(rk==="morning")return mornXList(v.mday);
  if(rk==="mhday")return mhDayList(v.mhday);
  if(rk==="spc")return osSpcList();
  if(rk==="unit"&&mqIsOS())return osUnitList(v);
  if(rk==="unit")return mqTAny()?L.filter(q=>setOk(q)&&mqSecOk(q)&&mqStyOk(q)&&mqTPass(q,v.status)):[];
  if(rk==="grand")return v.gl.map(u=>L.find(q=>q.uid===u)).filter(Boolean);
  return L.filter(q=>setOk(q)&&mqSecOk(q)&&mqStyOk(q)&&mqPass(q,v.status)&&(rk!=="service"||(mqXOk(q,rk)&&tgPass(mqQTags(q),v.tg))));}
/* ---- ward home (MEQ tab) ---- */
function mqHomeHTML(type){type=type||"MEQ";const P=P_(),p=ph(),L=mqL(ward,type),W=W_(),done=L.filter(q=>mqCaseDone(q)),scs=done.map(mqScoreC).filter(s=>s&&s.all);
  const avg=scs.length?Math.round(scs.reduce((a,s)=>a+s.got/s.tot,0)/scs.length*100):null,nC=L.filter(q=>!mqSa(q)).length,nS=L.length-nC,sl=mqStaffL().length;
  let h=type==="OSCE"?osHomeTop(L):"";
  const hyGo=!L.length&&((W&&W.cfg&&W.cfg.hyGo)||{})[type];   /* MEQ ที่สอบรวมกับ OSCE (Subspe Sx, 21 พ.ย. 2026) → ชี้ไปแท็บ OSCE */
  if(hyGo)h+=`<div class="card"><h3>${type} สอบรวมกับ ${hyGo}</h3><span class="rd" style="margin:0">ข้อสอบเก่าพาร์ท ${type} ของวอร์ดนี้อยู่ในแท็บ ${hyGo} (พาร์ท Short Answers) — ฝึกและดูสรุป High-yield ที่แท็บ ${hyGo}</span><div class="tools" style="margin-top:8px"><button class="tool" type="button" data-type="${hyGo}">ไปแท็บ ${hyGo} →</button><button class="tool" data-go="mqhy">📘 สรุป High-yield ${type}</button></div></div>`;
  else if(!L.length)h+=`<div class="card"><h3>ยังไม่มีข้อสอบ ${type} ในคลัง</h3><span class="rd" style="margin:0">ส่งไฟล์ข้อสอบเก่า ${type} (PDF/รูป/เอกสาร) ให้ Claude แล้วให้เพิ่มเข้าเว็บ ปุ่ม round ด้านล่างจะใช้ได้เมื่อมีข้อสอบ (Round I/O, Teaching และ Long case ใช้ได้เลย)</span></div>`;
  h+=`<p class="statline">คลังมี <b>${L.length}</b> ข้อ${type==="OSCE"&&L.length?` (ไม่มีอาจารย์ ${L.filter(q=>!q.ex).length} · มีอาจารย์ ${L.filter(q=>q.ex).length})`:""} · ข้อสอบเก่า <b>${L.length}</b> ข้อ${type==="MEQ"&&L.length?` ${nC?`(case ${nC} · short answer ${nS})`:`(short answer ทั้งหมด)`}`:""} · Phase ${p} ทำแล้ว <b>${done.length}</b> ข้อ · คะแนนเฉลี่ย <b>${avg==null?"–":avg+"%"}</b></p>`;
  const v=mqS().v,cq=v.u&&L.find(q=>q.uid===v.u);
  if(cq&&!mqCaseDone(cq)&&mqAnyDone(cq)&&!rsHidden(P,"mq"+type,v.vt))h+=rsBox("mq"+type,`<button class="resume" id="mqResume"><span>ทำต่อ: <b>${type} ข้อ ${esc(mqNum(cq))}</b><span class="rd">${esc(cq.set)} · ${esc(mqTitle(cq))}</span></span><span class="go">→</span></button>`);
  if(p===2&&L.length){h+=`<div class="card${p2Fold(type)?" p2fold":""}">${p2Head(type,`ทบทวน ${type} ก่อนสอบ`)}<span class="rd">สรุปจากข้อสอบ ${type} เก่าเท่านั้น และทวนเฉพาะข้อที่ยังไม่ได้เต็ม</span><div class="tools">
    <button class="tool" data-go="mqhy">📘 สรุป High-yield ${type}${(n=>n?`<span class="n" title="ข้อใหม่ที่ Claude ยังไม่ได้สรุป">🆕 ${n}</span>`:"")(hsPendingN(type))}</button>
    <button class="tool" data-mqp2="notfull">◐ ข้อที่ยังไม่ได้เต็ม <span class="n">${L.filter(q=>mqPass(q,"notfull")).length}</span></button>
    <button class="tool" data-mqp2="star">★ ข้อที่ติดดาว <span class="n">${L.filter(mqStar).length}</span></button>
    <button class="tool" data-mqp2="note">📝 ข้อที่มีโน้ต <span class="n">${L.filter(q=>noted(q.uid)).length}</span></button>
    <button class="tool" data-mqp2="todo">○ ยังไม่ได้ทำใน Phase 2 <span class="n">${L.filter(q=>!mqCaseDone(q)).length}</span></button></div></div>`;}
  if(HAS_CLAUDE()&&L.length)h+=`<button class="resume" id="mqInGo"><span><b>📋 ตรวจคำตอบ MEQ / OSCE จากเว็บ</b><span class="rd">วางรหัสที่คัดลอกจากเว็บ แล้วให้ Claude ประเมิน</span></span><span class="go">→</span></button>`;
  const cnt=k=>{const t=k==="service"?`มี <b>${L.length}</b> ข้อ · ${L.reduce((a,q)=>a+q.subs.length,0)} ${type==="OSCE"||L.every(q=>q.mst)?"ข้อย่อย":"Part"}`:k==="staff"?`มีข้อให้ทวน <b>${sl}</b> ข้อ`:k==="advisor"?`อ่านเฉลยได้ <b>${L.filter(mqAnyDone).length+(type==="OSCE"?Object.keys(osAIMap()).filter(u=>!L.some(q=>q.uid===u)).length:0)}</b> ข้อ`:k==="unit"?`มี <b>${mqTopics().length}</b> หัวข้อ${mqXT().length?` · ${mqXT().length} แบบข้อ`:""}`:"";return t?`<span class="rcnt">${t}</span>`:"";};
  const RS=mqRounds(type),osRun=type==="OSCE"&&typeof osRunCur==="function"&&osRunCur();
  const mfx=RS.some(r=>r.k==="morning"&&!r.soon)?mornXFx(type):[],MG=mfx.length||RS.some(r=>r.k==="morning"&&!r.soon)?mornGame():null;
  h+=`<div class="rounds">${RS.map((r,i)=>`<button class="round${r.k==="morning"&&!r.soon?mfx.map(c=>" "+c).join(""):""}" data-mqround="${r.k}" aria-disabled="${!!r.soon}"${r.k==="morning"&&mfx.includes("maura")?` style="${auraVars(mDay())}"`:""}>${r.soon?`<span class="soon">${r.off?"ปิดไว้":"เร็ว ๆ นี้"}</span>`:r.k==="staff"&&sl?`<span class="badge">${sl}</span>`:r.k==="legend"&&osRun?`<span class="badge">กำลังสอบ</span>`:""}<span class="rn">${String(i+1).padStart(2,"0")}</span><b>${r.k==="io"?ioDot(ioAnyNew()):""}${r.n}${r.k==="morning"&&!r.soon&&MG?mGameHTML(MG):""}</b><span class="rd">${r.soon?(r.note||"รายละเอียดจะเพิ่มภายหลัง"):r.d}</span>${(r.k==="legend"||r.k==="quality")&&type==="OSCE"?osLegCnt(r.k):r.k==="unit"&&type==="OSCE"?osUnitCnt():r.k==="morning"&&!r.soon?mornXBox(type):L.length?cnt(r.k):""}</button>`).join("")}</div>`;
  return h;}
function mqBindHome(type){type=type||"MEQ";
  document.querySelectorAll("[data-mqround]").forEach(b=>b.onclick=e=>{if(e&&e.target&&e.target.closest&&e.target.closest("[data-mhist]"))return go(ward+"/mhist");const k=b.dataset.mqround,R=mqRounds(type).find(r=>r.k===k);if(R.soon){toast(R.note||"โหมดนี้จะเพิ่มภายหลัง");return;}
    if(k==="io")return go(ward+"/io");if(k==="teach")return go(ward+"/teach");if(k==="longcase")return go(ward+"/lcase");if(k==="specialty")return go(ward+(type==="OSCE"?"/osspc":"/spc"));if(k==="morning")return mornXStart(type);if(k==="unit"&&type==="OSCE"){mqVset({r:"unit",status:"all"});save();return go(ward+"/mqr");}if(k==="legend"&&type==="OSCE")return go(ward+"/osl");if(k==="quality"&&type==="OSCE")return go(ward+"/osq");if(!mqL().length){toast(`ยังไม่มีข้อสอบ ${type} ในคลัง`);return;}if(k==="grand")return mqGrandNext(true);
    mqVset({r:k,status:k==="service"||k==="unit"?mqS().v.status:"all"});save();go(ward+"/mqr");});
  document.querySelectorAll("[data-mqp2]").forEach(b=>b.onclick=()=>{mqVset({r:"service",set:"all",style:"all",status:b.dataset.mqp2,tg:Object.assign({},mqS().v.tg,{on:false})});save();go(ward+"/mqr");});
  const rs=$("mqResume");if(rs)rs.onclick=()=>go(ward+"/mq");
  {const b=$("osHomeRes");if(b)b.onclick=()=>go(ward+"/osx");}
  {const b=$("mqInGo");if(b)b.onclick=()=>go(ward+"/mqin");}}
/* ---- round list page ---- */
function mqBubbles(q,subs,r){return subs.map(s=>{let c="b";if(r&&mqSubDone(q,s,r)){const g=r.g?r.g[s._i]:undefined;c+=" f"+(g===2?" ok":g===1?" half":g===0?" no":"");}return `<span class="${c}">${s._i+1}</span>`;}).join("");}
/* MEQ search: case stem, recall text, title and the questions of parts already opened; answers/explanations only for parts already submitted */
let mqQ="";
function mqSearchText(q){const r=mqRec(q),ps=mqPs(q,r);let t=[q.title,q.stem,q.gray,q.set,q.ro,q.orig].map(flatTxt).join(" ");
  q.parts.forEach((p,pi)=>{if(pi>ps&&!q.sa)return;t+=" "+[p.info,p.igray,p.gray].map(flatTxt).join(" ");
    p.subs.forEach(sb=>{t+=" "+[sb.q,sb.gray,sb.tags].map(flatTxt).join(" ");if(mqSubDone(q,sb,r))t+=" "+["key","ans","exp","rubric","points","flag"].map(k=>flatTxt(sb[k])).join(" ");});});
  if(mqCaseDone(q))t+=" "+["interp","summary","approach","trap","mnemonic","notes"].map(k=>flatTxt(q[k])).join(" ");
  return t;}
/* one row of the MEQ answer list: case number + a chip per Part with a bubble per sub (shared by the list page and the answer-sheet overlay; cur = {u,pi} highlights where you are) */
function mqRowHTML(q,rk,cur){const v=mqS().v,tm=rk==="unit",r=mqRec(q)||null,sc=mqScore(q),isC=cur&&cur.u===q.uid;
      const gs=tm?q.parts.filter(p=>p.subs.some(mqTmatch)).map(p=>p.i):q.parts.map(p=>p.i),ps=mqPs(q,r);
      const chips=q.sa?`<button class="pchip${isC?" cur":""}" type="button" data-mgo="${esc(q.uid)}" data-p="0"><span class="pl">${mqCaseDone(q)?"✓ ":""}ตอบ</span><span class="bs">${mqBubbles(q,q.subs,r)}</span>${r&&r.time?`<span class="ptm">${mqFmt(r.time)}</span>`:""}</button>`
        :gs.map(pi=>{const S=tm?q.parts[pi].subs.filter(mqTmatch):q.parts[pi].subs,lock=!tm&&pi>ps;
          return `<button class="pchip${lock?" lock":""}${isC&&cur.pi===pi?" cur":""}" type="button" data-mgo="${esc(q.uid)}" data-p="${pi}" ${lock?'aria-disabled="true"':""}><span class="pl">${lock?"🔒 ":pi<ps?"✓ ":""}${mqGL(q,pi)}</span><span class="bs">${mqBubbles(q,S,r)}</span>${r&&r.pt&&r.pt[pi]?`<span class="ptm">${mqFmt(r.pt[pi])}</span>`:""}</button>`;}).join("");
      return `<div class="crow${isC?" cur":""}"><button class="cn" type="button" data-mgo="${esc(q.uid)}"><span class="cl">ข้อ</span>${esc(mqNum(q))}</button><div style="min-width:0"><div class="cq">${esc(mqTitle(q))}</div><div class="cparts">${chips}</div></div><div class="cmeta">${esc(q.set)}${q.ro?" · "+esc(q.ro):""}${q.sec?" · "+esc(q.sec):""} · ${mqIsOS()?esc(mqTN(q.topic||"")||"OSCE")+(q.ex?" · มีอาจารย์":""):q.mst?esc((q.xt||[]).map(mqXN).join(", ")):q.sa?"short answer":"case"}${sc&&sc.all?` · <b style="color:${mqPct(Math.round(sc.got/sc.tot*100))}">${+sc.got.toFixed(1)}/${sc.tot}</b>`:""}${mqStar(q)?' · <span class="st">★</span>':""}${noted(q.uid)?' · <span class="st">📝</span>':""}</div></div>`;}
function mqRList(){const v=mqS().v,rk=v.r||"service",L=mqL(),T=mqTopics();
  let h=`<div class="mqv"><div class="whead"><h1 class="h2">${esc(MQ_RN(rk))} · ${mqKN()}</h1><a href="#/${esc(ward)}">กลับหน้าวอร์ด</a></div><p class="sub" style="margin:0 0 10px">${esc((mqRounds(mqKN()).find(r=>r.k===rk)||{}).d||"")}</p>`;
  if(rk==="unit"&&mqIsOS()){h+=osUnitPicker(v)+`</div>`;$("main").innerHTML=h;osUnitWire(v);return;}
  else if(rk==="morning"||rk==="spc"){}
  else if(rk==="unit"){const cnt={};L.forEach(q=>q.subs.forEach(s=>(s.tags||[]).forEach(t=>{cnt[t]=(cnt[t]||0)+1;})));
    h+=`<div class="tl-h">เลือกหัวข้อ${mqXT().length?" medical":""} (เลือกได้หลายหัวข้อ)</div><div class="chips tchips">${T.length?saBtn("[data-mtag]")+T.map(([k,n])=>`<button class="chip" type="button" data-mtag="${esc(k)}" aria-pressed="${v.tags.includes(k)}">${esc(n)} <span class="cnt">${cnt[k]||0}</span></button>`).join(""):`<span class="hint">ยังไม่ได้ติดหัวข้อให้ข้อ ${mqKN()} ในวอร์ดนี้</span>`}</div>`+mqXBar("unit",L);}
  const OSU=rk==="unit"&&mqIsOS();
  if(!OSU&&!(!mqIsOS()&&L.length&&L.every(q=>q.mst)))h+=`<div class="tl-h">${mqIsOS()?"ประเภทข้อ":"แบบข้อสอบ"}</div><div class="chips">${mqSTY().map(([k,n])=>`<button class="chip" type="button" data-msty="${k}" aria-pressed="${v.style===k}">${n}</button>`).join("")}</div>`;
  if(rk==="advisor"){const AI=mqIsOS()?Object.values(osAIMap()).map(x=>x.q):[],sets=[...new Set(L.concat(AI).filter(mqAnyDone).map(mqSK))],sel=(v.aset||"all")==="all"?[]:v.aset.split("|");
    h+=`<div class="tl-h">เรียง</div><div class="chips">${[["recent","ทำล่าสุดอยู่บน"],["score","คะแนนน้อยสุดก่อน"]].map(([k,n])=>`<button class="chip" type="button" data-maord="${k}" aria-pressed="${(v.aord||"recent")===k}">${n}</button>`).join("")}</div>`;
    if(sets.length)h+=`<div class="tl-h">ชุดข้อสอบ / Ro <span class="hint">เลือกได้หลายชุด · ไม่เลือก = ทุกชุด · แตะชื่อปีเพื่อเลือกทุก Ro ในปีนั้น · แถบสี/ตัวเลข = ทำแล้ว/ทั้งหมด</span></div><div class="chips"><button class="chip" type="button" data-maset="all" aria-pressed="${!sel.length}">${sel.length?`ทุกชุด (เลือก ${sel.length})`:"ทุกชุด"}</button></div>`+yrGroupHTML(sets,(k=>{const q=L.concat(typeof osAIMap==="function"&&mqIsOS()?Object.values(osAIMap()).map(x=>x.q):[]).find(x=>mqSK(x)===k);return q&&q.set&&k!=="AI"?q.set:"";}),(k,n)=>{const qs=L.concat(AI).filter(q=>mqSK(q)===k),g=pcChip(qs.filter(mqAnyDone).length,qs.length);return `<button class="chip${g.c}" type="button" data-maset="${esc(k)}" aria-pressed="${sel.includes(k)}"${g.s}>${esc(k==="AI"?"โจทย์ AI จาก Legendary":n)} <span class="cnt">${g.t}</span></button>`;});
    h+=`<div class="chips">${[["all","ทั้งหมด"],["notfull","ยังไม่ได้เต็ม"],["full","ได้เต็ม"],["star","★ ติดดาว"],["note","📝 มีโน้ต"]].map(([k,n])=>`<button class="chip" type="button" data-mast="${k}" aria-pressed="${(v.ast||"all")===k}">${n}</button>`).join("")}</div>`;}
  if(rk==="staff"||rk==="advisor"){const g=mqRTg(rk),base=(rk==="staff"?mqStaffL():mqAdvL()).filter(q=>mqStyOk(q)),allT=mqTgAll(base),bx=base.filter(q=>mqXOk(q,rk));h+=mqXBar(rk,base);g.tags=g.tags.filter(t=>allT.some(a=>a[0]===t));
    if(allT.length){const cnt={};bx.forEach(q=>mqQTagsX(q).forEach(t=>{cnt[t]=(cnt[t]||0)+1;}));h+=`<div id="tgWrap">${tgPanel(allT,g,cnt,bx.filter(q=>tgPass(mqQTagsX(q),g)).length)}</div>`;}}
  if(rk==="service"||(rk==="unit"&&!mqIsOS())){const sets=[...new Set(L.map(mqSK))],sel=v.set==="all"?[]:v.set.split("|");
    h+=`<div class="tl-h">ชุดข้อสอบ <span class="hint">เลือกได้หลายชุด · ไม่เลือก = ทุกชุด · แตะชื่อปีเพื่อเลือกทุก Ro ในปีนั้น · แถบสี/ตัวเลข = ทำแล้ว/ทั้งหมด ใน Phase ${ph()}</span></div><div class="chips"><button class="chip" type="button" data-mset="all" aria-pressed="${v.set==="all"}">${v.set==="all"?"ทุกชุด":`ทุกชุด (เลือก ${sel.length})`}</button></div>`+yrGroupHTML(sets,(k=>{const q=L.concat(typeof osAIMap==="function"&&mqIsOS()?Object.values(osAIMap()).map(x=>x.q):[]).find(x=>mqSK(x)===k);return q&&q.set&&k!=="AI"?q.set:"";}),(k,n)=>{const qs=L.filter(q=>mqSK(q)===k),g=pcChip(qs.filter(q=>mqCaseDone(q)).length,qs.length);return `<button class="chip${g.c}" type="button" data-mset="${esc(k)}" aria-pressed="${sel.includes(k)}"${g.s}>${esc(n)} <span class="cnt">${g.t}</span></button>`;});
    /* พาร์ทตามไฟล์ (MEQ / Long case / Recall …) of the selected sets — pick some to see only those; none = every part in file order */
    {const inS=L.filter(q=>v.set==="all"||sel.includes(mqSK(q))),secs=mqSecs(inS),ss=v.sec==="all"?[]:v.sec.split("|").filter(x=>secs.includes(x));
      if(secs.length)h+=`<div class="tl-h">พาร์ทในไฟล์ <span class="hint">ไม่เลือก = ทุกพาร์ท เรียงตามไฟล์</span></div><div class="chips scroll">${[["all",v.sec==="all"?"ทุกพาร์ท":`ทุกพาร์ท (เลือก ${ss.length})`]].concat(secs.map(x=>[x,x])).map(([k,n])=>`<button class="chip" type="button" data-msec="${esc(k)}" aria-pressed="${k==="all"?v.sec==="all":ss.includes(k)}">${esc(n)} <span class="cnt">${k==="all"?"":inS.filter(q=>mqSecG(q)===k).length}</span></button>`).join("")}</div>`;}
    if(rk==="service"&&T.length){const secOk=q=>(v.set==="all"||sel.includes(mqSK(q)))&&mqSecOk(q)&&mqStyOk(q),cnt={};h+=mqXBar("service",L.filter(secOk));L.filter(q=>secOk(q)&&mqXOk(q,"service")).forEach(q=>mqQTags(q).forEach(t=>{cnt[t]=(cnt[t]||0)+1;}));v.tg.tags=v.tg.tags.filter(t=>T.some(a=>a[0]===t));h+=`<div id="tgWrap">${tgPanel(tgSort(T),v.tg,cnt,mqList("service").length)}</div>`;}
    h+=`<div class="chips">${[["all","ทั้งหมด"],["todo","ยังไม่ทำ"],["notfull","ยังไม่ได้เต็ม"],["star","★ ติดดาว"],["note","📝 มีโน้ต"]].map(([k,n])=>`<button class="chip" type="button" data-mst="${k}" aria-pressed="${v.status===k}">${n}</button>`).join("")}</div>`;}
  if(!OSU)h+=`<div class="ssearch"><input type="search" id="mqQ" placeholder="🔍 ค้นหาคำ / หัวข้อ" autocomplete="off" value="${esc(mqQ)}" aria-label="ค้นหาข้อ"><span id="mqQn"></span></div>`;
  const Q0=mqList(rk),QT=srchTerms(mqQ),Q=QT.length?Q0.filter(q=>srchHit(mqSearchText(q),QT)):Q0;
  if(OSU&&!Q.length){}
  else if(rk==="unit"&&!mqIsOS()&&!mqTAny())h+=`<div class="empty">เลือกหัวข้ออย่างน้อย 1 หัวข้อ — ${mqXT().length?"ข้อ":"Part"} ที่ติดหัวข้อนั้นจะแสดงที่นี่</div>`;
  else if(!Q.length&&QT.length)h+=`<div class="empty">ไม่พบข้อที่มีคำว่า “${esc(mqQ.trim())}”</div>`;
  else if(!Q.length)h+=`<div class="empty">${rk==="staff"?"ยังไม่มีข้อที่ต้องทวน — ทุก"+(mSetOn("MEQ")||mqIsOS()?"ข้อย่อย":" Part ")+"ที่ทำแล้วได้เต็ม":rk==="advisor"?`ยังไม่ได้ทำข้อ ${mqKN()} ใน Phase นี้`:"ไม่มีข้อในเงื่อนไขที่เลือก"}</div>`;
  else{if(rk==="service"){const nx=mqNextTodo(Q0);h+=nx?rsPage("pg:mqnext"+mqKind(),v.vt,`<button class="resume" type="button" id="mqNext" style="margin:0 0 10px"><span>▶ ไปข้อแรกที่ยังไม่ได้ทำ: <b>${mqKN()} ข้อ ${esc(mqNum(nx))}</b><span class="rd">${esc(nx.set)}${nx.ro?" · "+esc(nx.ro):""} · ${esc(mqTitle(nx))}</span></span><span class="go">→</span></button>`):`<p class="hint" style="margin:0 0 10px">✓ ทำครบทุกข้อในชุดที่เลือกแล้ว (Phase ${ph()})</p>`;}
    h+=`<div class="tsum">${OSU?`${Q.length} สถานีในรอบนี้ · แตะเพื่อไปสถานีนั้น`:`${Q.length} ข้อ · ${Q.every(q=>q.mst)?"แตะเลขข้อเพื่อเริ่มทำ":"แตะเลขข้อหรือ Part เพื่อเริ่มทำ"}`}</div><div class="trows">`+Q.map(q=>mqRowHTML(q,rk)).join("")+`</div>`;}
  h+=`</div>`;$("main").innerHTML=h;
  {const nb=$("mqNext");if(nb)nb.onclick=()=>{const nx=mqNextTodo(Q0);if(nx)mqOpen(nx.uid,undefined,"service");};}
  {const qi=$("mqQ"),qn=$("mqQn");if(qn)qn.textContent=QT.length?`พบ ${Q.length}/${Q0.length} ข้อ`:"";
    if(qi){let tm=0;qi.addEventListener("input",()=>{clearTimeout(tm);tm=setTimeout(()=>{mqQ=qi.value;const p0=qi.selectionStart;mqRList();const n=$("mqQ");if(n){n.focus();try{n.setSelectionRange(p0,p0);}catch(e){}}},160);});}}
  {const tw=$("tgWrap"),g=mqRTg(rk);if(tw&&g)tgWire(tw,g,()=>{mqVset({});save();mqRList();});}
  if(OSU)osUnitWire(v);
  document.querySelectorAll("[data-mtag]").forEach(b=>b.onclick=()=>{const k=b.dataset.mtag,a=v.tags;const i=a.indexOf(k);if(i>=0)a.splice(i,1);else a.push(k);mqVset({});save();mqRList();});
  document.querySelectorAll("[data-mxt]").forEach(b=>b.onclick=()=>{const k=b.dataset.mxt,S=mqXSel(rk);if(!k)S.length=0;else{const i=S.indexOf(k);if(i>=0)S.splice(i,1);else S.push(k);}mqVset({});save();mqRList();});
  document.querySelectorAll("[data-msty]").forEach(b=>b.onclick=()=>{mqVset({style:b.dataset.msty});save();mqRList();});
  document.querySelectorAll("[data-mset]").forEach(b=>b.onclick=()=>{const k=b.dataset.mset;let sel=v.set==="all"?[]:v.set.split("|");if(k==="all")sel=[];else if(sel.includes(k))sel=sel.filter(x=>x!==k);else sel.push(k);mqVset({set:sel.length?sel.join("|"):"all"});save();mqRList();});
  document.querySelectorAll("[data-mst]").forEach(b=>b.onclick=()=>{mqVset({status:b.dataset.mst});save();mqRList();});
  document.querySelectorAll("[data-maord]").forEach(b=>b.onclick=()=>{mqVset({aord:b.dataset.maord});save();mqRList();});
  document.querySelectorAll("[data-mast]").forEach(b=>b.onclick=()=>{mqVset({ast:b.dataset.mast});save();mqRList();});
  document.querySelectorAll("[data-maset]").forEach(b=>b.onclick=()=>{const k=b.dataset.maset;let sel=(v.aset||"all")==="all"?[]:v.aset.split("|");if(k==="all")sel=[];else if(sel.includes(k))sel=sel.filter(x=>x!==k);else sel.push(k);mqVset({aset:sel.length?sel.join("|"):"all"});save();mqRList();});
  document.querySelectorAll("[data-msec]").forEach(b=>b.onclick=()=>{const k=b.dataset.msec;let sel=v.sec==="all"?[]:v.sec.split("|");if(k==="all")sel=[];else if(sel.includes(k))sel=sel.filter(x=>x!==k);else sel.push(k);mqVset({sec:sel.length?sel.join("|"):"all"});save();mqRList();});
  document.querySelectorAll("[data-mgo]").forEach(b=>b.onclick=()=>{if(b.getAttribute("aria-disabled")==="true"){toast("ส่งคำตอบ Part ก่อนหน้าก่อน");return;}mqOpen(b.dataset.mgo,b.dataset.p===undefined?undefined:+b.dataset.p,rk);});}
/* "ล้างกระดาษคำตอบ" / "ทำข้อที่ยังไม่ได้เต็มใหม่" of the Service round sheet, MEQ and OSCE apart, same as MCQ (user 22 Dec 2026, ทวทว).
   pool = chosen sets / parts / types / Tags of this tab in this Phase — the status chips and the search box do not limit it. The counted grades stay in rec.cg, so Ward staff round still knows them;
   the answer given next counts (this is not a "ทำใหม่" of the current visit). */
function mqSvcPool(){const v=mqS().v;return mqL().filter(q=>(v.set==="all"||v.set.split("|").includes(mqSK(q)))&&mqSecOk(q)&&mqStyOk(q)&&mqXOk(q,"service")&&tgPass(mqQTags(q),v.tg));}
/* questions of today's Morning set answered in it: never cleared from the sheet — the day's result (🔥 / 🏅) reads the same record */
function mqMornKeep(){const x=mSetOn(mqKind())?osMSet(mDay()):null;return q=>!!x&&(x.list||[]).includes(q.uid)&&((mqA()[q.uid]||{}).ts||0)>=(x.ts||0)&&mqAnyDone(q);}
const mqKeepNote=n=>n?` · ข้อของ Morning round วันนี้ ${n} ข้อจะไม่ถูกล้าง (ผลของวันนี้จะได้ไม่หาย)`:"";
const mqHasAns=q=>{const r=mqA()[q.uid];return !!r&&(mqAnyDone(q)||Object.values(r.t||{}).some(t=>String(t||"").trim()));};
const mqNotFull=q=>{const r=mqA()[q.uid];return !!r&&q.subs.some(s=>{if(!mqSubDone(q,s,r))return false;const f=mqFrac(s,r);return f!==null&&f<1;});};
function mqClearL(L,status){mqTStop();const A=mqA(),t=now();L.forEach(q=>{const o=A[q.uid];if(!o)return;const cg=Object.assign({},o.cg||{});
    q.subs.forEach(s=>{const i=s._i;if(mqSubDone(q,s,o)&&!(i in cg))cg[i]={g:o.g&&o.g[i],gm:o.gm&&o.gm[i],c:o.c&&o.c[i],cs:o.cs&&o.cs[i]};});
    A[q.uid]={t:{},g:{},gm:{},c:{},cs:{},ps:0,sd:{},ts:t};if(Object.keys(cg).length)A[q.uid].cg=cg;});
  mqVisLeave();mqVset({status});const c=mqCur();if(c)mqS().v.pi=mqDefPart(c.q);save();if(view==="mq")mqView();mqSheet();}
function mqSheetTools(){const f=$("sheetFoot"),k=mqKN();f.insertAdjacentHTML("beforeend",`<button class="link" id="mqRedoNF">ทำข้อที่ยังไม่ได้เต็มใหม่</button><button class="link" id="mqReset">ล้างกระดาษคำตอบ</button>`);
  $("mqRedoNF").onclick=async()=>{const K=mqMornKeep(),a=mqSvcPool().filter(mqNotFull),w=a.filter(q=>!K(q)),kn=mqKeepNote(a.length-w.length);if(!w.length){uiAlert("ยังไม่มีข้อที่ได้คะแนนไม่เต็มในชุดนี้"+kn);return;}
    if(await uiAsk(`เปิดข้อ ${k} ที่ยังไม่ได้เต็ม ${w.length} ข้อให้ทำใหม่ทั้งข้อ?\n\nคำตอบที่พิมพ์ไว้ของข้อเหล่านี้จะถูกลบ (ข้อที่ได้เต็มไม่เปลี่ยน · คะแนนเดิมยังเก็บไว้ใช้กับ Ward staff round)${kn}`,{ok:"ทำใหม่"})){mqClearL(w,"todo");toast(`เปิด ${w.length} ข้อให้ทำใหม่แล้ว`);}};
  $("mqReset").onclick=async()=>{const K=mqMornKeep(),pool=mqSvcPool(),a=pool.filter(mqHasAns),w=a.filter(q=>!K(q)),kn=mqKeepNote(a.length-w.length);if(!w.length){uiAlert(`ยังไม่มีข้อ ${k} ที่ทำแล้วในชุดนี้`+kn);return;}
    if(await uiAsk(`ล้างกระดาษคำตอบ ${k} Phase ${ph()} ของชุดที่เลือก แล้วเริ่มทำใหม่?\n\nล้าง ${w.length} ข้อที่ทำแล้ว (จาก ${pool.length} ข้อในชุดที่เลือก) · คำตอบที่พิมพ์ไว้จะถูกลบ เอากลับมาไม่ได้ · คะแนนเดิมยังเก็บไว้ใช้กับ Ward staff round · โน้ตและ ★ ไม่หาย${kn}`,{ok:"ล้าง"})){mqClearL(w,"all");toast(`ล้างกระดาษคำตอบ ${k} แล้ว ${w.length} ข้อ`);}};}
/* answer-sheet overlay on the MEQ question page (header button "กระดาษคำตอบ"), like Prevent Med: sets, parts, status, search, every case with its Part chips */
function mqSheet(){const v=mqS().v,rk=v.r||"service",L=mqL(),c=mqCur(),cur=c?{u:c.q.uid,pi:c.pi}:null,SV=rk==="service"||rk==="unit";
  statLabels(["ทำแล้ว","ได้เต็ม","คะแนนเฉลี่ย"]);$("sheetTitle").textContent=`กระดาษคำตอบ · ${MQ_RN(rk)} · ${mqKN()}`;
  const sc=$("setChips"),cc=$("chChips"),stc=$("statusChips");sc.innerHTML="";stc.innerHTML="";if(cc){cc.innerHTML="";cc.hidden=true;}
  {const g=mqRTg(rk);tgLine(rk==="service"?tgSort(mqTopics()):mqTgAll((rk==="staff"?mqStaffL():mqAdvL()).concat(mqL())),g,()=>{g.on=false;mqVset({});save();mqSheet();},()=>{closeS(true);go(ward+"/mqr");});}
  if(SV){const sets=[...new Set(L.map(mqSK))],sel=v.set==="all"?[]:v.set.split("|");
    sc.innerHTML=[["all",v.set==="all"?"ทุกชุด":`ทุกชุด (เลือก ${sel.length})`]].concat(sets.map(x=>[x,x])).map(([k,n])=>`<button class="chip" type="button" data-sms="${esc(k)}" aria-pressed="${k==="all"?v.set==="all":sel.includes(k)}">${esc(n)}${k==="all"?"":` (${L.filter(q=>mqSK(q)===k&&mqStyOk(q)&&(rk!=="service"||(mqXOk(q,rk)&&tgPass(mqQTags(q),v.tg)))).length})`}</button>`).join("");
    const inS=L.filter(q=>v.set==="all"||sel.includes(mqSK(q))),secs=mqSecs(inS),ss=v.sec==="all"?[]:v.sec.split("|").filter(x=>secs.includes(x));
    if(cc&&secs.length){cc.innerHTML=[["all",ss.length?`ทุกพาร์ท (เลือก ${ss.length})`:"ทุกพาร์ท"]].concat(secs.map(x=>[x,x])).map(([k,n])=>`<button class="chip" type="button" data-smp="${esc(k)}" aria-pressed="${k==="all"?!ss.length:ss.includes(k)}">${esc(n)} <span class="cnt">${k==="all"?"":inS.filter(q=>mqSecG(q)===k).length}</span></button>`).join("");cc.hidden=false;}
    stc.innerHTML=[["all","ทั้งหมด"],["todo","ยังไม่ทำ"],["notfull","ยังไม่ได้เต็ม"],["star","★ ติดดาว"],["note","📝 มีโน้ต"]].map(([k,n])=>`<button class="chip" type="button" data-smt="${k}" aria-pressed="${v.status===k}">${n}</button>`).join("");}
  if(["service","unit","staff","advisor"].includes(rk)&&mqXT().length&&mqXSel(rk).length){stc.insertAdjacentHTML("beforeend",`<button class="chip" type="button" id="mqXClr" aria-pressed="true">แบบข้อ: ${mqXSel(rk).map(k=>esc(mqXN(k))).join(", ")} ✕</button>`);}
  let Q0=rk==="grand"?v.gl.map(u=>L.find(x=>x.uid===u)).filter(Boolean):mqList(rk);
  /* every other round's answer sheet gets the Service sheet's pickers too — sets, parts, status (user 18 Nov 2026, ทวทว); filters the sheet only, kept per round */
  if(!SV&&Q0.length){const F=(v.shf||(v.shf={}))[rk]||(v.shf[rk]={set:"all",sec:"all",status:"all"}),SK=q=>mqSK(q)||"อื่นๆ (โจทย์ AI)",sets=[...new Set(Q0.map(SK))];
    const sel=F.set==="all"?[]:F.set.split("|").filter(k=>sets.includes(k)),inS=Q0.filter(q=>!sel.length||sel.includes(SK(q))),secs=mqSecs(inS),ss=F.sec==="all"?[]:F.sec.split("|").filter(x=>secs.includes(x));
    if(sets.length>1)sc.innerHTML=[["all",sel.length?`ทุกชุด (เลือก ${sel.length})`:"ทุกชุด"]].concat(sets.map(x=>[x,x])).map(([k,n])=>{const c=k==="all"?null:Q0.filter(q=>SK(q)===k);return `<button class="chip" type="button" data-sms2="${esc(k)}" aria-pressed="${k==="all"?!sel.length:sel.includes(k)}">${esc(n)}${c?`<span class="cnt">${c.filter(mqCaseDone).length}/${c.length}</span>`:""}</button>`;}).join("");
    if(cc&&secs.length>1){cc.innerHTML=[["all",ss.length?`ทุกพาร์ท (เลือก ${ss.length})`:"ทุกพาร์ท"]].concat(secs.map(x=>[x,x])).map(([k,n])=>`<button class="chip" type="button" data-smp2="${esc(k)}" aria-pressed="${k==="all"?!ss.length:ss.includes(k)}">${esc(n)} <span class="cnt">${k==="all"?"":inS.filter(q=>mqSecG(q)===k).length}</span></button>`).join("");cc.hidden=false;}
    stc.innerHTML=[["all","ทั้งหมด"],["todo","ยังไม่ทำ"],["notfull","ยังไม่ได้เต็ม"],["star","★ ติดดาว"],["note","📝 มีโน้ต"]].map(([k,n])=>`<button class="chip" type="button" data-smt2="${k}" aria-pressed="${(F.status||"all")===k}">${n}</button>`).join("");
    const tg=(cur,k)=>{let a=cur==="all"?[]:cur.split("|");if(k==="all")a=[];else if(a.includes(k))a=a.filter(x=>x!==k);else a.push(k);return a.length?a.join("|"):"all";};
    sc.querySelectorAll("[data-sms2]").forEach(b=>b.onclick=()=>{F.set=tg(sel.length?sel.join("|"):"all",b.dataset.sms2);F.sec="all";save();mqSheet();});
    if(cc)cc.querySelectorAll("[data-smp2]").forEach(b=>b.onclick=()=>{F.sec=tg(ss.length?ss.join("|"):"all",b.dataset.smp2);save();mqSheet();});
    stc.querySelectorAll("[data-smt2]").forEach(b=>b.onclick=()=>{F.status=b.dataset.smt2;save();mqSheet();});
    Q0=inS.filter(q=>(!ss.length||ss.includes(mqSecG(q)))&&mqPass(q,F.status||"all"));}
  {const b=$("mqXClr");if(b)b.onclick=()=>{mqXSel(rk).length=0;mqVset({});save();mqSheet();};}
  const T=srchTerms(sheetQ),Q=T.length?Q0.filter(q=>srchHit(mqSearchText(q),T)):Q0;sheetQPaint(Q.length,Q0.length);
  {const D=Q0.filter(q=>mqCaseDone(q)),S=D.map(mqScore).filter(x=>x&&x.tot),full=S.filter(x=>x.perfect).length,avg=S.length?Math.round(S.reduce((a,x)=>a+x.got/x.tot,0)/S.length*100):null;
    $("sDone").textContent=`${D.length}/${Q0.length}`;$("sRight").textContent=full;$("sPct").textContent=avg===null?"–":avg+"%";}
  $("rows").innerHTML=Q.length?`<div class="mqv"><div class="trows mqrows">`+Q.map(q=>mqRowHTML(q,rk,cur)).join("")+`</div></div>`:`<div class="empty">${T.length?`ไม่พบข้อที่มีคำว่า “${esc(sheetQ.trim())}”`:rk==="grand"?"ยังไม่ได้สุ่มข้อในรอบนี้":"ไม่มีข้อในเงื่อนไขที่เลือก"}</div>`;
  $("sheetFoot").innerHTML=`<span class="hint">แตะเลขข้อเพื่อไปที่ข้อ · แตะ Part เพื่อเปิด Part นั้น (🔒 = ต้องส่ง Part ก่อนหน้าก่อน) · วงกลม = ข้อย่อย: เขียว ได้เต็ม · เหลือง บางส่วน · แดง ไม่ได้ · ทึบ ส่งแล้วยังไม่ให้คะแนน · ★ ติดดาว · 📝 มีโน้ต${SV?" · แตะชุด/พาร์ทเลือกได้หลายอัน":""}</span><span class="spacer"></span><span class="hint" id="syncNote" style="flex-basis:100%"></span>`;
  if(rk==="service")mqSheetTools();
  const tog=(cur,k)=>{let a=cur==="all"?[]:cur.split("|");if(k==="all")a=[];else if(a.includes(k))a=a.filter(x=>x!==k);else a.push(k);return a.length?a.join("|"):"all";};
  if(typeof chipRowKeep==="function"){chipRowKeep(sc,"set");if(cc&&!cc.hidden)chipRowKeep(cc,"ch");}
  sc.querySelectorAll("[data-sms]").forEach(b=>b.onclick=()=>{mqVset({set:tog(v.set,b.dataset.sms)});save();mqSheet();});
  if(cc)cc.querySelectorAll("[data-smp]").forEach(b=>b.onclick=()=>{mqVset({sec:tog(v.sec,b.dataset.smp)});save();mqSheet();});
  stc.querySelectorAll("[data-smt]").forEach(b=>b.onclick=()=>{mqVset({status:b.dataset.smt});save();mqSheet();});
  $("rows").querySelectorAll("[data-mgo]").forEach(b=>b.onclick=()=>{if(b.getAttribute("aria-disabled")==="true"){toast("ส่งคำตอบ Part ก่อนหน้าก่อน");return;}mpqEnd();closeS(true);mqOpen(b.dataset.mgo,b.dataset.p===undefined?undefined:+b.dataset.p,rk);});
  if(typeof paintSync==="function")paintSync();}
/* Service round: always the FIRST case not yet finished in the chosen sets/parts, in list order, wherever you were last (user 14 Nov 2026, every ward, every site); opens at its first Part not yet sent */
function mqNextTodo(Q){if(!Q||!Q.length)return null;return Q.find(q=>!mqCaseDone(q))||null;}
/* ---- ข้อคล้าย + Parallel Quiz ของ MEQ / OSCE (user 25 Dec 2026, ทวทว) — same rules as MCQ (site/app.js "Parallel Quiz") ----
   W.MDUP (data_<ward>/mdups.js) = groups of question uids with the same question or the same point asked; links always show on both sides, inside the same tab (MEQ↔MEQ, OSCE↔OSCE).
   Every tap opens the question over the round; answers, scores and ทำใหม่ go to that question's own record, so they count for real. The round's place (v.u / v.pi) is never touched.
   MPQ = {v: view it was opened from ("mq" or "osr" = Legendary/Quality result), back:[{u,pi,real,y}], u, pi, h: browser-history entries, hash, sus: answer sheet open} */
var MPQ=null;
function mpqOn(){return !!MPQ&&!MPQ.sus;}
function mqRel(q){const W=W_(),k=mqKN();if(!W||!q||!(W.MDUP||[]).length)return [];W._mrel=W._mrel||{};let R=W._mrel[k];
  if(!R){R=W._mrel[k]={};const by={};mqL(ward,k).forEach(x=>{by[x.uid]=x;});W.MDUP.forEach(g=>{const a=g.map(u=>by[u]).filter(Boolean);a.forEach(x=>{const s=R[x.uid]||(R[x.uid]=new Set());a.forEach(y=>{if(y!==x)s.add(y);});});});
    for(const u in R)R[u]=[...R[u]].sort((x,y)=>x.n-y.n);}
  return R[q.uid]||[];}
const mqRelN=q=>/^\d/.test(mqNum(q))?"ข้อ "+mqNum(q):mqNum(q);
function mqRelHTML(q){const L=mqRel(q);if(!L.length)return "";
  return `<div class="seenbox"><div><span class="hint">ข้อคล้ายกันในคลัง:</span> ${L.map(x=>`<button class="qref" type="button" data-mrel="${esc(x.uid)}">${esc(mqRelN(x))}</button> <span class="hint">${esc(x.set)} ${esc(x.ro||"")}${mqCaseDone(x)?" · ทำแล้ว":""}</span>`).join(" · ")}</div></div>`;}
function mqRelBind(from){document.querySelectorAll("[data-mrel]").forEach(b=>b.onclick=()=>mpqOpen(b.dataset.mrel,from||b.dataset.mfrom));}
function mpqOpen(u,from){const os=view==="osr",c=os?null:mqCur();if(!mqFindU(u)||(!os&&!c))return;mqTStop();
  if(!MPQ)MPQ={v:view,back:[],h:0,hash:location.hash};
  MPQ.back.push(os?{u:from||"",real:true,y:pqY()}:{u:c.q.uid,pi:c.pi,real:!MPQ.u,y:pqY()});MPQ.u=u;MPQ.pi=0;view="mq";mqVisLeave();MPQ.pi=mqDefPart(mqFindU(u));
  if(!IN_FRAME)try{history.pushState({pq:MPQ.back.length},"");MPQ.h++;}catch(e){}
  mqView();window.scrollTo(0,0);}
function mpqBack(pop){if(!MPQ||!MPQ.back.length)return;const e=MPQ.back.pop();mqTStop();mqVisLeave();
  if(!pop&&MPQ.h>0){MPQ.h--;PQ_SK=now();try{history.back();}catch(x){PQ_SK=0;}}
  if(e.real){view=MPQ.v;MPQ=null;}else{MPQ.u=e.u;MPQ.pi=e.pi;}
  if(view==="osr")osResView();else mqView();const y=e.y||0;window.scrollTo(0,y);requestAnimationFrame(()=>window.scrollTo(0,y));}
function mpqEnd(){if(!MPQ)return;const n=MPQ.h;mqTStop();mqVisLeave();view=MPQ.v;MPQ=null;if(n>0){PQ_SK=now();try{history.go(-n);}catch(e){PQ_SK=0;}}}
function mpqSus(){if(mpqOn()){mqTStop();MPQ.sus=1;}}
function mpqResume(){if(!MPQ||!MPQ.sus)return;delete MPQ.sus;if(!document.querySelector(".pqbar.on"))mqView();else mqTStart();}
function mpqBar(){const b=MPQ.back[MPQ.back.length-1],q=b&&mqFindU(b.u);
  return `<div class="pqbar on"><div class="pqt"><b>Parallel Quiz</b><span>ดูข้อคล้าย · ตอบหรือกดทำใหม่ในหน้านี้นับจริง (บันทึกในชุดของข้อนั้น)</span></div><button class="btn" id="mpqBk" type="button">← กลับไป${q?`${esc(mqRelN(q))} · ${esc(q.set||"")} ${esc(q.ro||"")}`:"ข้อก่อนหน้า"}</button></div>`;}
function mqOpen(u,pi,rk){const v=mqS().v;rk=rk||v.r||"service";const q=mqFindU(u);if(!q)return;
  if(MPQ){if(mpqOn()&&u===MPQ.u){MPQ.pi=pi===undefined||!mqViewable(q,pi)?mqDefPart(q):pi;mqTStop();mqView();scrollTo(0,0);return;}mpqEnd();}if(rk==="morning"){const d=mornDayOf(u,v.mday);if(d){v.mday=d;if(mSetOn(mqKind()))osMornFresh(q,d);}}
  mqVset({u,r:rk,ctx:rk==="unit"&&!mqIsOS()?"topic":"set"});if(pi===undefined||!mqViewable(q,pi))pi=mqDefPart(q);v.pi=pi;save();if(view==="mq"){mqTStop();mqView();scrollTo(0,0);}else go(ward+"/mq");}
function mqGrandNext(fromHome){const v=mqS().v,L=mqL();if(!L.length){toast("ยังไม่มีข้อ MEQ");return;}const cur=v.r==="grand"?v.u:null;
  let pool=L.filter(q=>!mqCaseDone(q)&&q.uid!==cur);if(!pool.length)pool=L.filter(q=>q.uid!==cur);if(!pool.length)pool=L;
  const q=pool[Math.floor(Math.random()*pool.length)];v.gl=(fromHome?[]:v.gl).filter(u=>u!==q.uid).concat(q.uid).slice(-60);mqOpen(q.uid,undefined,"grand");}
function mqStep(d){const c=mqCur();if(!c)return;const {q,pi}=c,v=mqS().v;
  if(mqTM()){const TP=mqTParts(q),k=TP.indexOf(pi);if(d>0&&k>=0&&k<TP.length-1)return mqOpen(q.uid,TP[k+1],"unit");if(d<0&&k>0)return mqOpen(q.uid,TP[k-1],"unit");}
  else{if(d>0&&pi<q.parts.length-1&&pi<mqPs(q))return mqOpen(q.uid,pi+1,v.r);if(d<0&&pi>0)return mqOpen(q.uid,pi-1,v.r);}
  if(mpqOn())return;   /* Parallel Quiz: no previous / next question */
  /* 15 Dec 2026 (ทวทว): after going back, ถัดไป walks forward through the questions already drawn — a new random one only from the last */
  if(v.r==="grand"){const i=v.gl.indexOf(q.uid);if(d>0)return i>=0&&i<v.gl.length-1?mqOpen(v.gl[i+1],undefined,"grand"):mqGrandNext(false);if(i>0)return mqOpen(v.gl[i-1],undefined,"grand");toast("ข้อแรกของรอบนี้แล้ว");return;}
  if(v.r==="spc"&&d>0){const Q=mqList();if(Q.indexOf(q)===Q.length-1)return osSpcNext();}
  const Q=mqList(),i=Q.indexOf(q);let t;if(i>=0)t=Q[i+d];else t=d>0?Q.find(x=>x.n>q.n):[...Q].reverse().find(x=>x.n<q.n);
  if(!t){toast(d>0?"ข้อสุดท้ายในรายการแล้ว":"ข้อแรกในรายการแล้ว");return;}mqOpen(t.uid,d<0&&!mqTM()?mqDefPart(t):undefined,v.r);}
/* ---- case view ---- */
function mqView(){const c=mqCur();if(!c){go(ward);return;}const {q}=c;mqVisTouch(q);let pi=c.pi;const v=mqS().v,r=mqRec(q)||{},NP=q.parts.length,ps=mqPs(q),tm=mqTM();
  rsVisit(P_(),v,["mq"+mqKind(),"pg:mqnext"+mqKind()]);
  const part=q.parts[pi],pDone=mqPDone(q,pi),SUBS=tm?mqTsubs(q,pi):part.subs,TP=tm?mqTParts(q):null,ans=mqAnswering(),gl=mqGL(q,pi);
  const Q=v.r==="grand"?v.gl.map(u=>mqL().find(x=>x.uid===u)).filter(Boolean):mqList(),k=Q.indexOf(q);
  const pq=mpqOn();let h=`<div class="mqv">`+(pq?mpqBar():`<div class="mtbar"><a class="back" href="#/${esc(ward)}${v.r==="grand"||v.r==="morning"?"":v.r==="mhday"?"/mhist":v.r==="spc"?"/osspc":v.r==="hyset"||(typeof hsRetTo==="function"&&hsRetTo(P_().type))?"/mqhy":"/mqr"}">← ${v.r==="grand"||v.r==="morning"?"หน้าวอร์ด":v.r==="mhday"?"ประวัติรายวัน":v.r==="spc"?"Specialty round":v.r==="hyset"||(typeof hsRetTo==="function"&&hsRetTo(P_().type))?"สรุป High-yield":"รายการข้อ"}</a><span class="tsel">${esc(MQ_RN(v.r))}${(()=>{const d=v.r==="morning"?(typeof q.mday==="string"&&/^\d{4}-/.test(q.mday)?q.mday:v.mday||mDay()):v.r==="mhday"?v.mhday:"";return d?" · ชุดวัน "+esc(dayTH(d)):"";})()}${tm?" · หัวข้อ: "+esc(v.tags.map(mqTN).concat(((v.xf||{}).unit||[]).map(mqXN)).join(", ")):""}</span><span class="tcnt">${k>=0?`${k+1}/${Q.length}`:""}</span></div>`);
  const qN=mqNum(q);h+=`<div class="qhead"><div class="qnum${qN.length>4?" long":""}"><small>${q.mday?"เคสประจำวัน":"ข้อ"}</small>${esc(qN)}</div><div class="fields">${q.mday?"":`<span class="field"><b>${esc(CFG.setLabel||"ชุด")}</b>${esc(q.set)}</span>`}${q.ro?`<span class="field"><b>${esc(CFG.roLabel||"Ro")}</b>${esc(q.ro)}</span>`:""}<span class="field case-tag"><b>${mqKN()}</b>${mqIsOS()?`${esc(mqTN(q.topic||"")||"")} · ${q.proc?"หัตถการ (มีอาจารย์)":q.ex?"มีอาจารย์":"ไม่มีอาจารย์"} · ${q.subs.length} ข้อย่อย`:q.mst?`short answer · ${q.subs.length} ข้อย่อย`:q.sa?"short answer":`case · ${q.subs.length} Part`}</span></div>`;
  h+=`<div class="qtools">${(!mqCaseDone(q)||ans)&&!mqIsOS()?`<span class="timer" id="mqTimer"></span>`:""}${ans&&!mqIsOS()?`<button class="tbtn${mqPaused()?" on":""}" id="mqPause" type="button">${mqPaused()?"▶ เดินต่อ":"⏸ หยุดเวลา"}</button><button class="tbtn" id="mqTRes" type="button">↺ เริ่มจับเวลาใหม่</button>`:""}<button class="starbtn" id="mqStar" aria-pressed="${mqStar(q)}" title="ติดดาวไว้ทบทวน">${mqStar(q)?"★":"☆"}</button></div></div>`+mqTagRow(q);
  if(tm){if(TP.length>1)h+=`<div class="psteps">${TP.map(j=>{const d=mqTDone(q,j);return `<button class="pstep ${d?"done":"open"}${j===pi?" on":""}" data-mpart="${j}">${d?"✓ ":""}${mqGL(q,j)}</button>`;}).join("")}</div>`;}
  else if(NP>1)h+=`<div class="psteps">${q.parts.map((p,j)=>{const lock=j>ps;return `<button class="pstep ${j<ps?"done":j===ps?"open":"lock"}${j===pi?" on":""}" data-mpart="${j}" ${lock?'disabled title="ส่งคำตอบ Part ก่อนหน้าก่อน"':""}>${lock?"🔒 ":j<ps?"✓ ":""}${mqGL(q,j)}</button>`;}).join("")}</div>`;
  if(mqCaseDone(q))h+=myNoteTop(q);   /* 📝 my after-answer note above the question — only once the whole case has been answered (user 28 Oct 2026) */
  if(!q.sa){h+=`<section class="case${pi>0?" old":""}"><div class="case-lab">${q.mday?"เคสประจำวัน":"ข้อ"} ${esc(mqNum(q))}${pi>0?' <span class="oldtag">ข้อมูลเดิม</span>':""}</div><div class="stem">${q.stem}</div>${mqStn(q)?osPicBlock(q,false):mqImgs(q.img,q.imgNote)}${q.gray?grayBox(q.gray,q.uid+"|c","",mqKind()):""}</section>`;
    const prev=q.parts.slice(0,pi).filter(p=>p.info||p.img);
    if(prev.length)h+=`<details class="prev old" open><summary>ข้อมูลเพิ่มเติมจาก Part ก่อนหน้า <span class="oldtag">ข้อมูลเดิม</span></summary>${prev.map(p=>`<div class="pinfo"><span class="pn">${esc(mqGL(q,p.i).replace("Part ","P"))}</span><div>${p.info?`<div>${p.info}</div>`:""}${p.info&&(p.igray||p.gray)?grayBox(p.igray||p.gray,q.uid+"|i"+p.i,"",mqKind()):""}${mqImgs(p.img,p.imgNote)}</div></div>`).join("")}</details>`;}
  const pm=SUBS.reduce((a,s)=>a+mqMk(s),0);
  h+=`<section class="part"><div class="part-h"><span class="pnum">${q.sa?"คำถาม":mqStn(q)?"ข้อย่อย":esc(gl)}</span><span class="mk">${pm} คะแนน</span>${pDone&&!mqReoIds(q,pi).length&&r.pt&&r.pt[pi]?`<span class="ptime">⏱ ใช้เวลา ${mqFmt(r.pt[pi])}</span>`:""}</div>`;
  /* Thai wording from the AC file sits under the English text it translates, like the case box: igray under the new information, sub gray under each Part's question (an old-style part.gray goes under the info, or under the first question) */
  const pg=part.igray||(part.info?part.gray:"");
  if(part.info)h+=`<div class="pinfo-cur"><span class="newtag">ข้อมูลใหม่</span>${part.info}${pg?grayBox(pg,q.uid+"|i"+pi,"",mqKind()):""}</div>`;
  h+=mqImgs(part.img,part.imgNote);
  SUBS.forEach(s=>{const i=s._i,sn=q.sa||mqStn(q)?"":"Part "+(i+1),t=(r.t&&r.t[i])||"";
    h+=`<div class="subq" id="mqs${i}"><div class="sh">${sn?`<span class="sn">${sn}</span>`:""}<div class="sq">${q.sa?q.stem:s.q}</div><span class="mk">${mqMk(s)} คะแนน</span></div>`;
    if(tm&&!q.mst&&(s.tags||[]).length)h+=`<div class="ttags">${s.tags.map(x=>`<span class="ttag${v.tags.includes(x)?" on":""}">${esc(mqTN(x))}</span>`).join("")}</div>`;
    h+=mqImgs(s.img,s.imgNote);{const sg=q.sa?q.gray:(s.gray||(!part.info&&part.gray&&s===SUBS[0]?part.gray:""));if(sg)h+=grayBox(sg,q.uid+"|s"+i,"sgray",mqKind());}
    if(!mqSubDone(q,s,r)){h+=`<textarea class="ans" id="mqa${i}" data-i="${i}" rows="3" placeholder="พิมพ์คำตอบ${sn?" "+sn:""} (ไม่บังคับ)">${esc(t)}</textarea>`;
      if(mqReo(r,i))h+=`<div class="actions sact"><button class="btn primary" type="button" data-mssub="${i}">ส่งคำตอบ & ดูเฉลย${sn?" "+sn:""}</button><span class="hint">กำลังทำข้อนี้ใหม่</span></div>`;}
    else h+=mqDoneSub(q,pi,s,r,t);
    h+=`</div>`;});
  if(!pDone)h+=`<div class="actions"><button class="btn primary" id="mqSubmit" type="button">ส่งคำตอบ & ดูเฉลย${q.sa?"":" "+esc(gl)}</button><span class="hint">พิมพ์หรือไม่พิมพ์ก็ได้ · ${mqStn(q)?"Enter = ส่งทั้งหมด (Shift+Enter ขึ้นบรรทัดใหม่)":"Ctrl/⌘+Enter"}${!tm&&pi<NP-1?` · ส่งแล้วจึงเปิด ${esc(mqGL(q,pi+1))}`:""}</span><span class="hint oskeys">⌨ ← → เปลี่ยน${mqIsOS()?"สถานี":"ข้อ"}</span></div>`;
  else{const sc=mqScoreOf(SUBS,r);h+=`<div class="pverdict">`;
    if(sc.all){const p=Math.round(sc.got/sc.tot*100);h+=`<span class="pscore" style="color:${mqPct(p)}">${q.sa?"ได้":esc(gl)+":"} ${+sc.got.toFixed(1)}/${sc.tot} คะแนน</span>`;}else h+=`<span class="hint">ให้คะแนนตัวเองแล้ว ${sc.graded}/${sc.n} ${mqStn(q)?"ข้อย่อย":"Part"}</span>`;
    const RI=mqReoIds(q,pi);if(RI.length>1)h+=`<button class="btn primary" id="mqSubReo" type="button">ส่งคำตอบข้อที่ทำใหม่ทั้งหมด (${RI.length})</button>`;
    if(!RI.length)h+=`<span class="hint oskeys">⌨ ← → เปลี่ยน${mqIsOS()?"สถานี":"ข้อ"}</span>`;
    h+=`<button class="link predo" id="mqRedoPart" type="button">↺ ทำ${q.sa?"ข้อนี้":" "+esc(gl)} ใหม่</button>`;
    const typed=SUBS.filter(x=>!mqReo(r,x._i)&&((r.t&&r.t[x._i])||"").trim());if(typed.length&&mqAiAvail()){const kk=q.uid+"#"+pi;h+=MQAI.busy[kk]?`<span class="hint">⏳ AI กำลังอ่านคำตอบ…</span>`:`<button class="link ailink" id="mqAi" type="button">🤖 ${typed.every(x=>r.ai&&r.ai[x._i])?"ให้ AI ประเมินใหม่":"ให้ AI ประเมินคำตอบ"}</button>`;}
    if(HAS_CLAUDE()&&CFG.siteUrl&&typed.some(x=>r.ai&&r.ai[x._i]))h+=`<button class="link ailink" id="mqToWeb" type="button">ส่งผลตรวจกลับเว็บ ↗</button>`;
    if(tm){const ix=TP.indexOf(pi);if(ix<TP.length-1)h+=`<button class="btn primary nextpart" id="mqNextPart" type="button">ไป ${esc(mqGL(q,TP[ix+1]))} →</button>`;}
    else if(pi<NP-1)h+=`<button class="btn primary nextpart" id="mqNextPart" type="button">ไป ${esc(mqGL(q,pi+1))} →</button>`;
    h+=`</div>`;
    if(tm?pi===TP[TP.length-1]:pi===NP-1)h+=mqExplain(q,r);}
  h+=`</section></div>`;
  {const done=Q.filter(x=>mqCaseDone(x)).length;$("pos").textContent=k>=0?`${k+1} / ${Q.length}`:"";$("count").textContent=`${done}/${Q.length}`;$("prog").style.width=(Q.length?done/Q.length*100:0)+"%";
    $("prev").textContent="ก่อนหน้า";$("next").textContent=v.r==="grand"?(k>=0&&k<Q.length-1?"ถัดไป":"สุ่มข้อถัดไป"):v.r==="spc"&&k===Q.length-1?"สร้างสถานีถัดไป":"ถัดไป";$("prev").disabled=false;$("next").disabled=false;$("next").classList.toggle("primary",pDone);$("next").classList.toggle("ghost",!pDone);
    if(pq){$("pos").textContent="Parallel Quiz";$("next").textContent="ถัดไป";$("prev").disabled=$("next").disabled=true;}}
  $("main").innerHTML=h;mqBindView(q,pi);if(mqStn(q))osPicWire(q,()=>{const c2=mqCur();if(c2&&c2.q.uid===q.uid)mqView();});mqTStart();mqTPaint();
  if(pDone&&mqAiAvail()&&HAS_CLAUDE()){const kk=q.uid+"#"+pi;if(!MQAI.auto)MQAI.auto={};if(!MQAI.auto[kk]&&SUBS.some(x=>!mqReo(r,x._i)&&((r.t&&r.t[x._i])||"").trim()&&!(r.ai&&r.ai[x._i]))){MQAI.auto[kk]=1;setTimeout(()=>mqAiRun(q,pi,false),0);}}}
function mqDoneSub(q,pi,s,r,t){const i=s._i,typed=!!t.trim(),ai=(r.ai&&r.ai[i])||null,kk=q.uid+"#"+pi,sg=mqSug(s,r);let h="";
  h+=`<div class="mmine-lab">คำตอบของฉัน <span>· ส่งแล้ว</span></div><textarea class="ans ro" readonly rows="3" placeholder="— ไม่ได้พิมพ์คำตอบ —">${esc(t)}</textarea><div class="sbody">`;
  if(s.ctx)h+=`<div class="sblk"><span class="lab">① เคสส่วนที่เกี่ยวกับข้อนี้</span><div>${s.ctx}</div></div>`;
  if(s.qx)h+=`<div class="sblk"><span class="lab">② โจทย์ข้อนี้ถามอะไร</span><div>${s.qx}</div></div>`;
  h+=`<div class="sblk aibox"><span class="lab">③ คำตอบของฉันเป็นอย่างไร</span>`;
  if(!typed)h+=`<div class="muted">ไม่ได้พิมพ์คำตอบ — เทียบกับเฉลยและเกณฑ์ด้านล่าง แล้วให้คะแนนตัวเอง</div>`;
  else{if(ai)h+=`<div><b>🤖 AI:</b> ${mqNl(sg&&sg.grade===2&&ai.grade!==2?MQ_GOOD:ai.assess)}</div>${ai.missing&&!(sg&&sg.grade===2)?`<div class="aimiss"><b>ขาด / ควรเพิ่ม:</b> ${mqNl(ai.missing)}</div>`:""}`;
    else if(MQAI.busy[kk])h+=`<div class="muted">⏳ AI กำลังอ่านคำตอบ… (ครั้งแรกใน Claude จะมีหน้าต่างขออนุญาต)</div>`;
    if(s.lim){const nI=mqItems(t).length;if(nI>s.lim)h+=`<div class="aimiss"><b>ตอบมา ${nI} อย่าง เกินที่โจทย์กำหนด (${s.lim})</b> — นับเฉพาะ ${s.lim} อย่างแรก</div>`;}
    const kg=r.kg&&r.kg[i];
    if(kg&&!ai){const miss=(s.points||[]).map((p,j)=>{const c=mqTicks(s,r)[j];return typeof p==="string"?(c===true?null:p):(Array.isArray(c)&&c.filter(Boolean).length>=(p.need||1)?null:(p.label||p.any.join(" / ")));}).filter(Boolean);
      h+=`<div>🔎 <b>เทียบคำสำคัญ</b>${kg.auto?" — มีคำตอบหลักตรงเกณฑ์ \"ได้\"":kg.tot?` — เจอ <b>${kg.got}/${kg.tot}</b> ประเด็น (ติ๊กให้ในข้อ ④ แล้ว)`:""}</div>${miss.length&&!kg.auto?`<div class="aimiss"><b>ยังไม่เจอในคำตอบ:</b> ${miss.map(x=>plain(x)).map(esc).join(" · ")}</div>`:""}<div class="muted">ระบบจับคำสำคัญแบบคร่าว ๆ (ไม่ใช้ AI ใช้ได้ไม่จำกัด) — ถ้าเขียนด้วยคำอื่นอาจจับไม่ได้ ตรวจและแก้ติ๊กเองได้</div>`;}
    else if(!ai&&!MQAI.busy[kk])h+=`<div class="muted">ข้อนี้ไม่มีคำสำคัญให้เทียบ — เทียบกับเฉลยและเกณฑ์ด้านล่างเอง</div>`;
    if(MQAI.err[kk])h+=`<div class="muted">${esc(MQAI.err[kk])}</div>`;
    if(!ai&&mqClOK())h+=`<div class="muted">อยากได้คำประเมินละเอียด → ให้ Claude ตรวจได้ที่ ${AI_AT}</div>`;
    if(!ai&&!MQAI.busy[kk]&&mqAiAvail())h+=`<div><button class="link ailink" type="button" data-mairun="1">🤖 ให้ AI ประเมินคำตอบ</button></div>`;}
  h+=`</div><div class="model"><span class="lab">④ เฉลยและสิ่งที่ควรตอบ</span><div class="a">${s.ans||""}</div>${s.exp?`<div class="mexp">${mqRich(s.exp)}</div>`:""}`;
  if((s.points||[]).length){const c=mqTicks(s,r);h+=`<ul class="pts"><li class="ph">ประเด็นที่ควรมีในคำตอบ (ติ๊กข้อที่ตอบได้)</li>${s.points.map((p,j)=>{const hd=mqSecHead(s,j,c),ct=mqCritTag(s,j);
    if(typeof p==="string")return hd+`<li><label><input type="checkbox" data-ms="${i}" data-mp="${j}" ${c[j]===true?"checked":""}><span>${p}${ct}</span></label></li>`;
    const vv=Array.isArray(c[j])?c[j]:[],need=p.need||1;
    return hd+`<li class="pgrp"><div class="pgl">${p.label?p.label+" ":""}<span class="alt">${s.lim?`โจทย์ให้ตอบ ${s.lim} อย่าง — นับเฉพาะ ${s.lim} อย่างแรกที่ตอบ ถูก ${need} อย่างจากนี้ได้เต็ม`:need===1?"เลือกอย่างใดอย่างหนึ่งก็ถูก":`ตอบ ${need} อย่างจากนี้ก็ได้เต็ม`}</span>${ct}</div><ul>${p.any.map((a,m)=>`<li><label><input type="checkbox" data-ms="${i}" data-mp="${j}" data-mk="${m}" ${vv[m]?"checked":""}><span>${a}</span></label></li>`).join("")}</ul></li>`;}).join("")}</ul>`;
    if(c.length)h+=mqCritWarn(s,c);
    if(mqStn(q)){const f=mqFrac(s,r),sc=mqPtsScore(s,c.length?c:[]);h+=`<div class="oschk">Checklist ได้ <b>${sc.got}/${sc.tot}</b> ประเด็น${f!==null?` · ข้อย่อยนี้ได้ <b>${+(mqMk(s)*f).toFixed(1)}/${mqMk(s)}</b> คะแนน${r.gm&&r.gm[i]?" (เลือกคะแนนเอง)":""}`:""}</div>`;}}
  h+=`</div>`+mqKeyWarn(s);
  const KL=[].concat(s.kimg||[]).filter(x=>IMGS[x]);
  if(s.key||KL.length)h+=`<div class="filekey"><span class="lab">เฉลยในไฟล์ (ของรุ่นพี่)</span>${s.key?`<div class="fk">${s.key}</div>`:""}${KL.length?`<div class="kimg">${KL.map(x=>imgHTML(x,"เฉลยจากไฟล์",1)).join("")}</div>`:""}</div>`;
  if(s.flag)h+=`<div class="sub-meta"><span class="tag warn">${esc(s.flag)}</span></div>`;
  h+=`<div class="sblk sugbox"><span class="lab">⑤ คะแนนที่แนะนำ</span>${sg?`<div class="sugline"><span class="sug g${sg.grade}">${MQ_GL[sg.grade]}</span> ${mqNl(sg.why||"")}</div><div class="muted">เป็นคำแนะนำ${sg.src==="kw"?"จากคำสำคัญ":sg.src==="ai"?"จาก AI":""}เท่านั้น — กดเลือกคะแนนเองด้านล่างได้</div>`:typed?`<div class="muted">ยังไม่มีคำแนะนำ</div>`:""}${s.rubric?`<div class="rubric"><b>เกณฑ์:</b> ${s.rubric}</div>`:""}</div>`;
  const g=r.g?r.g[i]:undefined;
  if(mqCntHas(r,i))h+=`<div class="ncnote">↺ กดทำใหม่แล้วตอบเลยโดยยังไม่ได้ออกจากข้อนี้ — เก็บคำตอบและคะแนนนี้ไว้ให้เห็น แต่<b>ไม่นับ</b> (Ward staff และสถิติยังใช้คะแนนที่นับไว้ก่อนหน้า${(c=>c&&c.g!=null?` = ${MQ_GL[c.g]}`:"")(r.cg[i])}) · อยากให้นับ: กดทำใหม่ แล้วออกไปข้ออื่นหรือออกจากหน้าทำข้อสอบก่อน ค่อยกลับมาตอบ</div>`;
  h+=`<div class="grade"><span class="gl">ให้คะแนนตัวเอง${r.gm&&r.gm[i]?"":g!==undefined?" (ตอนนี้ใช้คะแนนแนะนำ — กดเลือกเองได้)":""}:</span>${[[2,"✓ ได้"],[1,"◐ บางส่วน"],[0,"✗ ไม่ได้"]].map(([x,tx])=>`<button class="mgbtn g${x}" data-ms="${i}" data-mg="${x}" aria-pressed="${g===x}">${tx}${sg&&sg.grade===x?' <span class="sm">แนะนำ</span>':""}</button>`).join("")}<button class="link sredo" type="button" data-msredo="${i}">↺ ทำข้อนี้ใหม่</button></div></div>`;
  return h;}
const MQ_GL={2:"✓ ได้",1:"◐ บางส่วน",0:"✗ ไม่ได้"};
function mqExplain(q,r){const tm=mqTM(),S=tm?q.subs.filter(s=>mqTmatch(s)&&mqSubDone(q,s,r)):q.subs,sc=mqScoreOf(S,r);
  let h=`<section class="exp"><div class="exp-h">สรุปข้อ ${esc(mqNum(q))}</div><div class="verdict">`;
  if(sc.all){const p=Math.round(sc.got/sc.tot*100);h+=`<span class="mscore" style="color:${mqPct(p)}">${+sc.got.toFixed(1)}/${sc.tot} คะแนน (${p}%)</span>`;}
  else h+=`<span class="ans">ให้คะแนนตัวเองแล้ว ${sc.graded}/${sc.n} Part — ติ๊กประเด็นหรือกด ได้/บางส่วน/ไม่ได้ ในแต่ละ Part</span>`;
  if(r.time)h+=`<span class="tag">⏱ ใช้เวลาทั้งข้อ ${mqFmt(r.time)}</span>`;h+=`</div>`;
  if(q.parts.length>1&&!tm)h+=`<div class="tagline">${q.parts.map(p=>{const s=mqScoreOf(p.subs,r);return `<span class="tag">${esc(mqGL(q,p.i))}: ${s.all?`${+s.got.toFixed(1)}/${s.tot}`:"ยังให้คะแนนไม่ครบ"}</span>`;}).join("")}</div>`;
  h+=mqRelHTML(q);
  const FN=CFG.files||{};h+=`<div class="tagline">${q.rep?`<span class="tag rep">repeated x${q.rep}</span>`:""}${q.seen?`<span class="tag rep">เคยออก ${esc(q.seen)}</span>`:""}<span class="tag">ไฟล์ ${esc(FN[q.file]||q.file)} หน้า ${esc(q.page)} · ข้อ ${esc(mqNum(q))} ในต้นฉบับ</span><button class="link redo" id="mqRedoCase" type="button">ทำข้อนี้ใหม่ทั้งข้อ</button>${q.flag?`<span class="tag warn">${esc(typeof q.flag==="string"?q.flag:"⚠ เฉลยในไฟล์ไม่ชัวร์")}</span>`:""}</div>`;
  const sec=(t,b,cls)=>b?`<div class="sec ${cls||""}"><h3>${t}</h3>${b}</div>`:"";
  h+=sec("ประเด็นสำคัญของข้อนี้",q.interp?`<p>${q.interp}</p>`:"");
  h+=sec("แนวคิด / ลำดับการคิดทั้งเคส",q.approach?`<div>${mqRich(q.approach)}</div>`:"");
  h+=sec("ข้อความในไฟล์ (recall)",mqStn(q)&&q.gray?`<div class="box">${esc(q.gray)}</div>`:"","notes");
  h+=sec("บทผู้ป่วยจำลอง / ผลตรวจที่ผู้คุมบอก",q.sp?`<div class="box">${q.sp}</div>`:"","notes");
  h+=sec("ระวังกับดัก",q.trap?`<div class="box">${q.trap}</div>`:"","trap");
  h+=sec("สรุปความรู้จากข้อนี้",(q.summary||[]).length?`<ul>${q.summary.map(s=>`<li>${s}</li>`).join("")}</ul>`:"");
  h+=sec("สิ่งที่เขียนไว้ในไฟล์",q.notes?`<div class="box">${mqRich(q.notes)}</div>`:"","notes");
  {const KL=[].concat(q.kimg||[]).filter(x=>IMGS[x]);if(KL.length)h+=sec("หน้า/รูปอ้างอิงจากไฟล์เฉลย",`<div class="kimg">${KL.map(x=>imgHTML(x,"หน้าเฉลยจากไฟล์",1)).join("")}</div>`);}
  h+=sec("ช่วยจำ",q.mnemonic?`<p>${q.mnemonic}</p>`:"");
  {const op=opinionOf(q);h+=sec("ความเห็นของผม",op?`<div class="box">${op}</div>`:"","opinion");}
  h+=sec("คำถามต่อยอดที่อาจออก",(q.variants||[]).length?`<ul>${q.variants.map(s=>`<li>${s}</li>`).join("")}</ul>`:"");
  h+=myNoteSec(q);   /* same note store as MCQ (P.post, shared by both Phases) */
  return h+`</section>`;}
function mqRe(){const y=scrollY;mqView();scrollTo(0,y);}
function mqClearSub(x,i){["t","g","gm","c","cs","ai","kg"].forEach(k=>{if(x[k])delete x[k][i];});}
function mqSubmit(){const c=mqCur();if(!c)return;const {q,pi}=c;if(mqPDone(q,pi))return;mqTStop();const x=mqEns(q);if(x.pz)delete x.pz[pi];
  const subs=mqTM()?mqTsubs(q,pi):q.parts[pi].subs;
  if(mqTM()){x.sd=x.sd||{};subs.forEach(s=>{if(!mqSubDone(q,s,x)){x.sd[s._i]=1;if(x.reo)delete x.reo[s._i];}});}
  else{if(pi!==mqPs(q))return;x.ps=pi+1;subs.forEach(s=>{if(x.reo)delete x.reo[s._i];});}
  if(mqPs(q,x)>=q.parts.length){x.sub=1;x.at=now();}
  if(typeof dlogMQ==="function")dlogMQ(q,pi);   /* ทำวันนี้กี่ข้อ (user 15 Dec 2026) */
  mqKwFill(q,subs);mqVisDone(q,subs.map(s=>s._i));
  mqSave(q);mqView();toExp(".mqv section.part",1);if(HAS_CLAUDE())mqAiRun(q,pi,false);}
function mqSubmitReo(q,pi,ids){if(!ids.length)return;mqTStop();const x=mqEns(q);if(typeof dlogMQ==="function")dlogMQ(q,pi);ids.forEach(i=>{if(x.reo)delete x.reo[i];});if(x.pz&&!mqReoIds(q,pi).length)delete x.pz[pi];
  mqKwFill(q,ids.map(i=>q.subs[i]));mqVisDone(q,ids);mqSave(q);mqView();if(document.querySelector(".mqv .subq")===$("mqs"+ids[0]))toExp(".mqv section.part",1);else toExp("#mqs"+ids[0]+" .mmine-lab");if(HAS_CLAUDE())mqAiRun(q,pi,false);}
async function mqRedoSub(q,pi,i){if(!await uiAsk("ทำข้อนี้ใหม่? คำตอบ ติ๊ก และคะแนนของข้อนี้จะถูกล้าง (ข้ออื่นไม่เปลี่ยน)"))return;mqTStop();const x=mqEns(q);mqVisRedo(q,x,i);mqClearSub(x,i);x.reo=x.reo||{};x.reo[i]=1;x.sub=0;mqSave(q);mqView();
  const ta=$("mqa"+i);if(ta){ta.scrollIntoView({block:"center"});ta.focus({preventScroll:true});}}
/* OSCE: redoing the station (ทุกข้อย่อย) = the whole station from scratch — score, summary and every key hidden again, like a new attempt (user 15 Dec 2026) */
async function mqRedoPart(q,pi){if(mqStn(q))return mqRedoCase(q);if(!await uiAsk("ทำส่วนนี้ใหม่ทั้งหน้า? คำตอบ ติ๊ก คะแนน และเวลาของส่วนนี้จะถูกล้าง (ส่วนอื่นไม่เปลี่ยน)"))return;mqTStop();const x=mqEns(q);if(x.pz)delete x.pz[pi];x.reo=x.reo||{};
  (mqTM()?mqTsubs(q,pi):q.parts[pi].subs).forEach(s=>{const was=mqSubDone(q,s,x);if(was)mqVisRedo(q,x,s._i);mqClearSub(x,s._i);if(was)x.reo[s._i]=1;});x.sub=0;x.pt=x.pt||{};x.time=Math.max(0,(x.time||0)-(x.pt[pi]||0));x.pt[pi]=0;mqSave(q);mqView();scrollTo(0,0);}
async function mqRedoCase(q){if(!await uiAsk(mqTM()?"ล้างคำตอบและคะแนนของ Part ที่ตรงหัวข้อที่เลือกในข้อนี้ เพื่อทำใหม่?":"ล้างคำตอบ คะแนน และเวลาของข้อนี้ทั้งข้อ เพื่อทำใหม่?"))return;mqTStop();const A=mqA();
  if(mqTM()){const x=mqEns(q);x.reo=x.reo||{};q.subs.filter(mqTmatch).forEach(s=>{const was=mqSubDone(q,s,x);if(was)mqVisRedo(q,x,s._i);mqClearSub(x,s._i);if(x.sd)delete x.sd[s._i];if(was&&s._p<(x.ps||0))x.reo[s._i]=1;});x.sub=0;x.ts=now();}
  else{const o=A[q.uid];if(o)q.subs.forEach(s=>{if(mqSubDone(q,s,o))mqVisRedo(q,o,s._i);});A[q.uid]={t:{},g:{},gm:{},c:{},cs:{},ps:0,sd:{},ts:now()};if(o&&o.cg&&Object.keys(o.cg).length)A[q.uid].cg=o.cg;}if(mpqOn())MPQ.pi=mqDefPart(q);else mqS().v.pi=mqDefPart(q);save();mqView();scrollTo(0,0);}
function mqBindView(q,pi){const r=()=>mqRec(q)||{};
  mqRelBind();{const b=$("mpqBk");if(b)b.onclick=()=>mpqBack();}
  mountNotes(document);
  {const b=$("mqPause");if(b)b.onclick=mqTogglePause;}{const b=$("mqTRes");if(b)b.onclick=mqTReset;}
  $("mqStar").onclick=()=>{const S=mqS().star;S[q.uid]=[mqStar(q)?0:1,now()];save();mqRe();};
  document.querySelectorAll("[data-mpart]").forEach(b=>b.onclick=()=>mqOpen(q.uid,+b.dataset.mpart,mqS().v.r));
  document.querySelectorAll("textarea.ans:not(.ro)").forEach(el=>{const fit=()=>{el.style.height="auto";el.style.height=Math.max(84,el.scrollHeight+4)+"px";};fit();
    el.addEventListener("input",()=>{const x=mqEns(q);x.t[el.dataset.i]=el.value;x.ts=now();fit();clearTimeout(MQsaveT);MQsaveT=setTimeout(save,700);});});
  document.querySelectorAll("textarea.ans.ro").forEach(el=>{el.style.height="auto";el.style.height=Math.max(60,el.scrollHeight+4)+"px";});
  {const b=$("mqSubmit");if(b)b.onclick=mqSubmit;}
  {const b=$("mqSubReo");if(b)b.onclick=()=>mqSubmitReo(q,pi,mqReoIds(q,pi));}
  document.querySelectorAll("[data-mssub]").forEach(b=>b.onclick=()=>mqSubmitReo(q,pi,[+b.dataset.mssub]));
  document.querySelectorAll("[data-msredo]").forEach(b=>b.onclick=()=>mqRedoSub(q,pi,+b.dataset.msredo));
  {const b=$("mqRedoPart");if(b)b.onclick=()=>mqRedoPart(q,pi);}{const b=$("mqRedoCase");if(b)b.onclick=()=>mqRedoCase(q);}
  {const b=$("mqAi");if(b)b.onclick=()=>mqAiRun(q,pi,true);}document.querySelectorAll("[data-mairun]").forEach(b=>b.onclick=()=>mqAiRun(q,pi,true));
  {const b=$("mqNextPart");if(b)b.onclick=()=>mqStep(1);}
  {const b=$("mqToWeb");if(b)b.onclick=()=>mqToWeb([q.uid]);}

  document.querySelectorAll(".pts input").forEach(el=>el.onchange=()=>{const x=mqEns(q),i=+el.dataset.ms,j=+el.dataset.mp,s=q.subs[i],sig=mqSig(s);
    x.c=x.c||{};x.cs=x.cs||{};if(x.cs[i]!==sig){x.c[i]=[];x.cs[i]=sig;}x.c[i]=x.c[i]||[];
    if(el.dataset.mk!==undefined){const m=+el.dataset.mk;if(!Array.isArray(x.c[i][j]))x.c[i][j]=[];x.c[i][j][m]=el.checked;}else x.c[i][j]=el.checked;
    x.gm=x.gm||{};x.g=x.g||{};if(!x.gm[i]){const sc=mqPtsScore(s,x.c[i]);x.g[i]=mqCritMiss(s,x.c[i]).length?0:sc.got>=sc.tot?2:sc.got>0?1:0;}mqSave(q);mqRe();});
  document.querySelectorAll(".mgbtn").forEach(el=>el.onclick=()=>{const x=mqEns(q),i=+el.dataset.ms,v=+el.dataset.mg;x.g=x.g||{};x.gm=x.gm||{};
    if(x.g[i]===v&&x.gm[i]){delete x.g[i];delete x.gm[i];const k=x.kg&&x.kg[i];if(k&&!(x.ai&&x.ai[i]))x.g[i]=k.grade;else if(x.ai&&x.ai[i]&&x.ai[i].grade!=null)x.g[i]=x.ai[i].grade;}else{x.g[i]=v;x.gm[i]=1;}mqSave(q);mqRe();});}
/* คีย์บอร์ดหน้าข้อ MEQ / OSCE — Ctrl/⌘+Enter = ส่งคำตอบ (ทุกชนิด)
   OSCE เพิ่ม (ผู้ใช้สั่ง 10 ธ.ค. 2026, ทวทว): Enter เฉย ๆ = ส่งคำตอบทั้งหมดที่มีของสถานีนั้นไปเลย (Shift+Enter = ขึ้นบรรทัดใหม่)
   ← / → = ข้อก่อนหน้า / ถัดไป เหมือนปุ่มล่างและเหมือน MCQ — ใช้ได้ตลอดทั้ง MEQ และ OSCE ทุก round แม้ยังไม่ส่งคำตอบ (ปลดล็อก 17 ธ.ค. 2026, ทวทว; เดิมต้องส่งก่อน → Grand round กดแล้วค้างที่ข้อใหม่)
   ไม่ทำงานเฉพาะตอนพิมพ์อยู่ในช่องข้อความ/โน้ต หรือมีหน้าต่างเปิดทับ */
document.addEventListener("keydown",e=>{try{if(view!=="mq")return;
  const sub=()=>{const b=$("mqSubmit")||$("mqSubReo")||document.querySelector("[data-mssub]");if(b){e.preventDefault();b.click();}};
  if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){sub();return;}
  const kq=(mqCur()||{}).q;if(!kq||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
  const tg=e.target||{},tn=tg.tagName,ed=tn==="INPUT"||tn==="TEXTAREA"||tn==="SELECT"||tg.isContentEditable;
  const dl=document.querySelector(".mqdlg:not([hidden])");
  if(($("overlay")&&$("overlay").classList.contains("open"))||dl)return;
  if(e.key==="Enter"&&!e.shiftKey){if(!mqStn(kq))return;if(tn==="BUTTON"||tn==="A"||tn==="SUMMARY"||(ed&&!(tn==="TEXTAREA"&&tg.classList.contains("ans"))))return;sub();return;}
  if((e.key==="ArrowRight"||e.key==="ArrowLeft")&&!e.shiftKey&&!ed&&!e.repeat){const b=$(e.key==="ArrowRight"?"next":"prev");if(b&&!$("nav").hidden){e.preventDefault();if(b.disabled)toast(e.key==="ArrowRight"?"ข้อสุดท้ายแล้ว":"ข้อแรกของรอบนี้แล้ว");else b.click();}}
}catch(x){}});
/* ---- Phase 2: high-yield toggles from MEQ old exams only ---- */
function mqHY(){rHySum(mqKN());}   /* site/hysum.js */
/* ---- ส่งคำตอบ MEQ จากเว็บไปให้ Claude ตรวจ แล้วส่งผลกลับเว็บ ----
   claude.ai ไม่ส่งข้อมูลจากลิงก์เข้า artifact และเก็บความคืบหน้าแยกจากเว็บ จึงใช้ "รหัส" (คัดลอก → วางใน Claude) ขาไป และลิงก์ #meq= ขากลับ
   29 ธ.ค. 2026 (ผู้ใช้สั่ง ทวทว): ปุ่มส่งให้ Claude ตรวจและปุ่มเปิด Claude ทุกปุ่ม อยู่ที่หน้าบัญชีที่เดียว (clCard) — เอาปุ่มในข้อ / หน้าวอร์ด และหน้าต่างถามหลังส่งคำตอบออกแล้ว */
var MQIN=null,MQPEND=null;
const mqClOK=()=>clSite();
function mqPack(r,full){const o={t:r.t||{},ps:r.ps||0,sd:r.sd||{},sub:r.sub||0,time:r.time||0,pt:r.pt||{},ts:r.ts||now()};if(full)["g","gm","c","cs","kg","ai","reo"].forEach(k=>{if(r[k])o[k]=r[k];});return o;}
function mqTyped(q,r){return !!r&&q.subs.some(s=>mqSubDone(q,s,r)&&((r.t&&r.t[s._i])||"").trim());}
function mqNeedAI(q,r){r=r||mqRec(q);return !!r&&q.subs.some(s=>mqSubDone(q,s,r)&&((r.t&&r.t[s._i])||"").trim()&&!(r.ai&&r.ai[s._i]));}
function mqDlg(html,bind){let d=$("mqDlg");if(!d){d=document.createElement("div");d.id="mqDlg";d.className="mqdlg";document.body.appendChild(d);}
  d.innerHTML=`<div class="mqdlg-box">${html}</div>`;d.hidden=false;const close=()=>{d.hidden=true;d.innerHTML="";};d.onclick=e=>{if(e.target===d)close();};d.querySelectorAll("[data-mqx]").forEach(b=>b.onclick=close);if(bind)bind(d,close);}
async function mqToClaude(qs,wid,K,p){const A=mqInitP(PWof(st,wid),K)["a"+p],recs={};qs.forEach(q=>{const r=A[q.uid];if(mqTyped(q,r))recs[q.uid]=mqPack(r);});const n=Object.keys(recs).length;
  if(!n){toast("ยังไม่มีคำตอบที่พิมพ์และส่งแล้ว");return;}
  let code="";try{code="MQ."+await packStr(JSON.stringify({w:wid,p,k:K,r:recs}));}catch(e){toast("สร้างรหัสไม่สำเร็จ");return;}
  let copied=false;try{await navigator.clipboard.writeText(code);copied=true;}catch(e){}
  mqDlg(`<h3>ให้ Claude ตรวจ ${n} ข้อ</h3><ol class="mqsteps"><li>${copied?"<b>คัดลอกรหัสแล้ว</b> ✓":"กดคัดลอกรหัสด้านล่าง"}</li><li>กดเปิด Claude แล้วเลือก <b>“ตรวจคำตอบ MEQ จากเว็บ”</b></li><li>กด <b>วางรหัส</b> — Claude จะประเมินทุก Part ให้ แล้วกด <b>ส่งผลกลับเว็บ</b> ได้</li></ol>
    <textarea class="mqcode" readonly>${esc(code)}</textarea><div class="dlg-act"><button class="btn ghost" type="button" data-mqx="1">ปิด</button><button class="btn" type="button" id="mqCopy">คัดลอกรหัส</button><a class="btn primary" href="${esc(artLink(wid+"/mqin"))}" target="_blank" rel="noopener" id="mqGoCl">เปิด Claude ↗</a></div><p class="hint" style="margin:8px 0 0">ใน Claude ใช้โควตาของบัญชี Claude ของคุณ · ถ้าไม่ส่ง เว็บก็ยังแนะนำคะแนนจากคำสำคัญได้ไม่จำกัด</p>`,
    (d,close)=>{d.querySelector("#mqCopy").onclick=async()=>{try{await navigator.clipboard.writeText(code);toast("คัดลอกรหัสแล้ว");}catch(e){const t=d.querySelector(".mqcode");t.focus();t.select();toast("กด Ctrl/⌘+C เพื่อคัดลอก");}};d.querySelector("#mqGoCl").addEventListener("click",()=>setTimeout(close,300));});}
/* ---- account page card: open a ward in Claude + send MEQ / OSCE answers to Claude (the only place with these buttons; same condition as the API key: aiKeyOK) ---- */
var CLW="";
const clWid=()=>{const ok=id=>WL.some(x=>x.id===id);return ok(CLW)?CLW:ok(st.lastWard)?st.lastWard:WL[0].id;};
/* read a ward's MEQ / OSCE bank for one kind and phase without leaving the account page (synchronous, nothing is saved) */
function clCtx(id,K,p,fn){const P=PWof(st,id),w0=ward,t0=P.type,p0=st.phase;ward=id;P.type=K;st.phase=p;try{return fn();}finally{ward=w0;P.type=t0;st.phase=p0;}}
const clHasT=id=>{const P=st.w&&st.w[id];return !!P&&["meq","osce"].some(k=>P[k]&&["a1","a2"].some(a=>Object.values(P[k][a]||{}).some(r=>r&&r.t&&Object.values(r.t).some(x=>String(x||"").trim()))));};
function clGroups(id){const o=[];["MEQ","OSCE"].forEach(K=>{if(!clCtx(id,K,1,()=>mqL(id,K).length))return;[1,2].forEach(p=>clCtx(id,K,p,()=>{
  const L=mqL(id,K).map(q=>({q,r:mqRec(q)})).filter(x=>mqTyped(x.q,x.r)).sort((a,b)=>(b.r.ts||0)-(a.r.ts||0)).map(x=>({u:x.q.uid,need:mqNeedAI(x.q,x.r),t:`${x.q.set}${x.q.ro?" "+x.q.ro:""} · ข้อ ${mqNum(x.q)} · ${String(mqTitle(x.q)).slice(0,60)}`}));
  if(L.length)o.push({K,p,L});}));});return o;}
function clCard(){return clSite()&&aiKeyOK()?`<div id="clCard"></div>`:"";}
function clPaint(){const box=$("clCard");if(!box)return;const id=clWid(),w=WL.find(x=>x.id===id),nm=esc(w.short||w.name||id);
  const chips=`<div class="chips">${WL.map(x=>`<button class="chip" type="button" data-clw="${esc(x.id)}" aria-pressed="${x.id===id}">${esc(x.short||x.name||x.id)}</button>`).join("")}</div>`,HT=clHasT(id);
  const op=acfBox("cl","✦ เปิดใน Claude","ฟรี ใช้บัญชี Claude",`<span class="rd">ใช้ AI ได้โดยไม่ต้องมี API key — เลือกวอร์ด แล้วกดเปิด</span>${chips}
    <a class="btn primary" id="clOpen" style="display:block;text-align:center;text-decoration:none;margin-top:10px" href="${esc(artLink(id+"/launch"))}" target="_blank" rel="noopener">เปิด ${nm} ใน Claude ↗</a>
    <span class="rd" style="margin-top:6px">เปิดแล้วเลือกได้ว่าจะไป Admission · Specialty · Long case · Legendary · CTA หรือหน้าวอร์ด · ความคืบหน้าในเว็บกับใน Claude แยกกัน ย้ายได้ด้วยปุ่ม "ส่งลิงก์ความคืบหน้า" (คลังเคส Admission / Long case ย้ายด้วย "ไฟล์สำรอง")</span>`);
  let h=`<span class="rd">ส่งคำตอบที่พิมพ์และส่งแล้วของวอร์ด ${nm} ไปให้ Claude ประเมินละเอียด แล้วส่งผลกลับเว็บได้</span>${chips}`;
  let G=[],nq=0;
  if(!HT)h+=`<p class="hint" style="margin:8px 0 0">ยังไม่มีคำตอบ MEQ / OSCE ที่พิมพ์ไว้ในวอร์ดนี้</p>`;
  else if(!wLoaded(id)){if(acfOn("mq")){h+=`<p class="hint" id="clLoad" style="margin:8px 0 0">กำลังโหลดข้อสอบ ${nm}…</p>`;
    loadWard(id).then(()=>{if(clWid()===id)clPaint();},()=>{const e=$("clLoad");if(e&&clWid()===id){e.innerHTML=`โหลดข้อสอบไม่สำเร็จ · <button class="linkbtn" type="button" id="clRetry" style="padding:0">ลองใหม่</button>`;$("clRetry").onclick=clPaint;}});}}
  else{G=clGroups(id);if(!G.length)h+=`<p class="hint" style="margin:8px 0 0">ยังไม่มีคำตอบ MEQ / OSCE ที่กดส่งแล้วในวอร์ดนี้</p>`;
    h+=G.map((g,i)=>{const n=g.L.filter(x=>x.need).length;nq+=n;return `<div class="clg" data-clg="${i}"><div class="clgh"><b>${g.K} · Phase ${g.p}</b><span class="hint">ยังไม่ตรวจ ${n} จาก ${g.L.length} ข้อ</span></div>
      <details><summary>เลือกข้อเอง</summary><div class="cllinks"><button class="linkbtn" type="button" data-cls="need">เฉพาะที่ยังไม่ตรวจ</button><button class="linkbtn" type="button" data-cls="all">ทั้งหมด</button><button class="linkbtn" type="button" data-cls="none">ไม่เลือก</button></div>
      <div class="cllist">${g.L.map((x,j)=>`<label class="ck"><input type="checkbox" data-clq="${j}"${x.need?" checked":""}><span>${esc(x.t)}${x.need?"":` <span class="hint">✓ ตรวจแล้ว</span>`}</span></label>`).join("")}</div></details>
      <button class="btn" type="button" data-clgo></button></div>`;}).join("");}
  box.innerHTML=op+acfBox("mq","🤖 ให้ Claude ตรวจ MEQ / OSCE",`${nm}${HT&&wLoaded(id)?` · ยังไม่ตรวจ ${nq} ข้อ`:""}`,h);acfBind();
  box.querySelectorAll("[data-clw]").forEach(b=>b.onclick=()=>{CLW=b.dataset.clw;clPaint();});
  box.querySelectorAll("[data-clg]").forEach(d=>{const g=G[+d.dataset.clg],C=[...d.querySelectorAll("[data-clq]")],go_=d.querySelector("[data-clgo]"),lab=()=>{const n=C.filter(c=>c.checked).length;go_.disabled=!n;go_.textContent=`ส่งให้ Claude ตรวจ (${n} ข้อ)`;};lab();
    C.forEach(c=>c.onchange=lab);d.querySelectorAll("[data-cls]").forEach(b=>b.onclick=()=>{C.forEach((c,j)=>{c.checked=b.dataset.cls==="all"||(b.dataset.cls==="need"&&g.L[j].need);});lab();});
    go_.onclick=()=>{const U=new Set(C.filter(c=>c.checked).map(c=>g.L[+c.dataset.clq].u));mqToClaude(mqL(id,g.K).filter(q=>U.has(q.uid)),id,g.K,g.p);};});}
const bindClCard=clPaint;
/* Claude side: paste page */
function mqIn(){const v=W_()?mqS().v:null;let h=`<div class="mqv"><div class="whead"><h1 class="h2">ตรวจคำตอบ ${W_()?mqKN():"MEQ"} จากเว็บ</h1><a href="#/${esc(ward)}">กลับหน้าวอร์ด</a></div>`;
  if(!HAS_CLAUDE())h+=`<div class="card"><h3>หน้านี้ใช้ใน Claude</h3><span class="rd">บนเว็บให้กด “ส่งให้ Claude ตรวจ” ที่ ${AI_AT} แล้วเปิด Claude ตามขั้นตอน</span></div>`;
  else{h+=`<p class="sub" style="margin:0 0 10px">วางรหัสที่คัดลอกจากเว็บ — Claude จะนำคำตอบเข้ามา ประเมินทุก Part ให้ แล้วส่งผลกลับเว็บได้</p>
    <div class="row2"><button class="btn primary" type="button" id="mqPasteCb">📋 วางรหัสจากคลิปบอร์ด</button></div><textarea class="mqcode" id="mqCodeIn" placeholder="หรือวางรหัส (ขึ้นต้นด้วย MQ.) ที่นี่"></textarea><button class="btn" type="button" id="mqCodeGo">นำเข้าและให้ Claude ตรวจ</button><p class="hint" id="mqInNote"></p>`;
    if(MQIN&&MQIN.w===ward){const L=mqL();h+=`<div class="tl-h">นำเข้าแล้ว ${MQIN.u.length} ข้อ (Phase ${MQIN.p})</div><div class="trows">`+MQIN.u.map(u=>{const q=L.find(x=>x.uid===u);if(!q)return "";const r=mqRec(q),busy=q.parts.some(p=>MQAI.busy[q.uid+"#"+p.i]),sc=mqScore(q);
        return `<div class="crow"><button class="cn" type="button" data-mgo="${esc(u)}"><span class="cl">ข้อ</span>${esc(mqNum(q))}</button><div style="min-width:0"><div class="cq">${esc(mqTitle(q))}</div><div class="hint">${busy?"⏳ Claude กำลังตรวจ…":mqNeedAI(q,r)?(MQAI.off?"ใช้ Claude ตรวจไม่ได้ในมุมมองนี้":"รอตรวจ"):"✓ ตรวจแล้ว"}${sc&&sc.all?` · ${+sc.got.toFixed(1)}/${sc.tot}`:""}</div></div></div>`;}).join("")+`</div>`;
      if(CFG.siteUrl)h+=`<button class="btn primary" type="button" id="mqBack" style="margin-top:12px">ส่งผลตรวจกลับเว็บ ↗</button><p class="hint" id="mqBackNote"></p>`;}}
  h+=`</div>`;$("main").innerHTML=h;
  const imp=async t=>{const n=$("mqInNote");try{await mqImport(t);}catch(e){if(n)n.textContent="อ่านรหัสไม่ได้ — คัดลอกรหัสจากเว็บใหม่ทั้งหมดแล้ววางอีกครั้ง";}};
  {const b=$("mqPasteCb");if(b)b.onclick=async()=>{let t="";try{t=await navigator.clipboard.readText();}catch(e){}if(!/MQ\./.test(t)){const n=$("mqInNote");if(n)n.textContent="อ่านคลิปบอร์ดไม่ได้ — กดค้างในช่องด้านล่างแล้ววางรหัสเอง";$("mqCodeIn").focus();return;}imp(t);};}
  {const b=$("mqCodeGo");if(b)b.onclick=()=>imp($("mqCodeIn").value);}
  document.querySelectorAll("[data-mgo]").forEach(b=>b.onclick=()=>mqOpen(b.dataset.mgo,undefined,"service"));
  {const b=$("mqBack");if(b)b.onclick=()=>mqToWeb(MQIN.u);}
  if(MQPEND&&MQPEND.w===ward){const o=MQPEND;MQPEND=null;mqApply(o);}}
async function mqImport(t){const m=/MQ\.([zj]\.[A-Za-z0-9_-]+)/.exec(String(t||""));if(!m)throw 0;const o=JSON.parse(await unpackStr(m[1]));
  if(!o||!WARDS[o.w]||!o.r||typeof o.r!=="object")throw 0;await loadWard(o.w);PWof(st,o.w).type=o.k==="OSCE"?"OSCE":"MEQ";if(o.w!==ward){MQPEND=o;go(o.w+"/mqin");return;}mqApply(o);}
function mqApply(o){st.phase=o.p===2?2:1;const L=mqL(o.w),A=mqA(),got=[];mqVset({ctx:"set",r:"service"});
  Object.keys(o.r).forEach(u=>{const q=L.find(x=>x.uid===u),inc=o.r[u];if(!q||!inc)return;const x=A[u]||(A[u]={t:{},g:{},gm:{},c:{},cs:{},ps:0,sd:{},ts:0});
    q.subs.forEach(s=>{const i=s._i,nt=(inc.t||{})[i];if(nt!==undefined&&nt!==(x.t||{})[i]){x.t=x.t||{};x.t[i]=nt;if(x.ai)delete x.ai[i];if(x.gm)delete x.gm[i];}});
    x.ps=Math.max(x.ps||0,inc.ps||0);x.sd=Object.assign({},x.sd||{},inc.sd||{});if(inc.sub)x.sub=1;x.time=Math.max(x.time||0,inc.time||0);x.pt=x.pt||{};for(const k in inc.pt||{})x.pt[k]=Math.max(x.pt[k]||0,inc.pt[k]);
    if(x.reo)q.subs.forEach(s=>{if(inc.sd&&inc.sd[s._i]||s._p<(inc.ps||0))delete x.reo[s._i];});
    mqKwFill(q,q.subs.filter(s=>mqSubDone(q,s,x)&&!(x.ai&&x.ai[s._i])));x.ts=now();got.push(u);});
  MQIN={w:o.w,p:st.phase,u:got};save();toast(`นำเข้าคำตอบ ${got.length} ข้อแล้ว`);mqIn();mqInRun();}
async function mqInRun(){if(!MQIN)return;const L=mqL(MQIN.w);for(const u of MQIN.u){const q=L.find(x=>x.uid===u);if(!q)continue;
  for(const p of q.parts){if(MQAI.off||ward!==MQIN.w)return;if(mqNeedAI(q)){await mqAiRun(q,p.i,false);if(view==="mqin")mqIn();}}}}
/* Claude side → website: #meq=<packed records> */
async function mqToWeb(uids){const A=mqA(),recs={};uids.forEach(u=>{if(A[u])recs[u]=mqPack(A[u],true);});const note=$("mqBackNote");
  try{const url=CFG.siteUrl.replace(/#.*$/,"")+"#meq="+await packStr(JSON.stringify({w:ward,p:ph(),k:mqKN(),r:recs}));
    openOut(url);
    if(note){note.innerHTML=`เปิดเว็บในแท็บใหม่แล้ว — ถ้าไม่เปิด <button class="linkbtn" type="button" id="mqBackCopy">คัดลอกลิงก์</button> ไปเปิดในเบราว์เซอร์เอง`;$("mqBackCopy").onclick=async()=>{try{await navigator.clipboard.writeText(url);toast("คัดลอกลิงก์แล้ว");}catch(e){uiCopy("คัดลอกลิงก์นี้:",url);}};}}
  catch(e){toast("สร้างลิงก์ไม่สำเร็จ");}}
/* website side: receive #meq= */
function mqCheckImport(){const m=/[#&]meq=([zj]\.[A-Za-z0-9_-]+)/.exec(location.hash||"");if(!m)return false;
  try{history.replaceState(null,"",location.pathname+location.search+"#/");}catch(e){location.hash="#/";}
  (async()=>{try{const o=JSON.parse(await unpackStr(m[1]));if(!o||!WARDS[o.w]||!o.r)throw 0;await loadWard(o.w);const p=o.p===2?2:1,K=o.k==="OSCE"?"OSCE":"MEQ",PW=PWof(st,o.w);PW.type=K;const A=mqInitP(PW,K)["a"+p],L=mqL(o.w,K);let n=0,last=null;
    for(const u in o.r){const q=L.find(x=>x.uid===u),inc=o.r[u];if(!q||!inc)continue;const x=A[u];
      if(!x||(inc.ts||0)>=(x.ts||0))A[u]=Object.assign({},inc,{ts:now()});else{x.ai=Object.assign({},x.ai||{},inc.ai||{});x.ts=now();}n++;last=u;}
    st.phase=p;save();toast(`รับผลตรวจจาก Claude แล้ว ${n} ข้อ`);
    if(n===1){ward=o.w;mqVset({u:last,ctx:"set",r:"service",pi:0});const q=L.find(x=>x.uid===last);mqS().v.pi=q?q.parts.length-1:0;save();go(o.w+"/mq");}else go(o.w+"/mqr");}
  catch(e){toast("ลิงก์ผลตรวจจาก Claude ใช้ไม่ได้");}})();return true;}

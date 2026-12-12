/* ตั้งค่าเว็บโพยหมอ — แก้ไฟล์นี้ไฟล์เดียวพอ */
window.POY_CONFIG = {
  title: 'โพยหมอ',
  tagline: 'สมุดสนามความรู้ · ปี 1 ถึง License',
  owner: 'BankyPP',
  currentYear: 4,

  /* Google Sheet 1000 MAI
     - ตั้งแชร์เป็น Anyone with the link → Viewer
     - id = ตัวยาวในลิงก์ docs.google.com/spreadsheets/d/<id>/edit
     - gid = เลขหลัง #gid= ของแท็บที่ใช้ (แท็บแรกมักเป็น 0)
     ถ้ายังว่าง เว็บจะใช้ข้อมูลตัวอย่างใน data/sample-diseases.js */
  /* เขียนสิ่งที่แก้ในเว็บกลับเข้าไฟล์ Google ที่ชื่อขึ้นต้น [AI] — url = Web app ของ tools/ai-sync/Code.gs (ว่าง = เก็บรอไว้ในเครื่อง) */
  aiSync: { url: 'https://script.google.com/macros/s/AKfycbxO-_hmNAoFR8QOlM4IgRt03km6MYr72boi0x6eHtMTKoAq5QTFCVjqI-0ck9D49Udz/exec' },
  sheet: { id: '10Gv4qlYArhsEE3VH1aWhuyBjdoLy-oyUAtxuD4QLzBI', gid: '0' },   /* "1000 โรค" แท็บ 1000 Diseases — วิธีอ่านคอลัมน์ดู data/mai.js */

  /* ติว NL & Compre — รายการการสอบ
     วันสอบ / รูปแบบ / จำนวน / เวลา ใส่ในเว็บ (ติว NL & Compre › ตั้งค่า) — บันทึกต่อคน ซิงก์เข้าบัญชี
     ค่าใน parts ด้านล่างคือค่าเริ่มต้น ถ้ายังไม่เคยแก้ในเว็บ
     part: { type: 'MCQ'|'MEQ'|'OSCE', date: 'YYYY-MM-DD', time: 'HH:MM', n: จำนวนข้อ/สถานี, min: เวลาสอบ (นาที) } */
  nl: {
    exams: [
      /* NL Part 1 = NL1 เก่า + NL2 เก่า (blueprint ใหม่ มีผล 1 ม.ค. 2570) · NL Part 2 = NL3 เก่า
         group 'nl' = รวมเป็นการสอบ NL เดียว (ผู้ใช้สั่ง 12 ธ.ค. 2026): หน้า ข้อสอบ แสดงการ์ด NL ใบเดียว · หน้า #/nl/x/nl มีปุ่มสลับ Part 1 / Part 2
         id nl1/nl2 คงเดิม (ค่าตั้งค่าที่บันทึกไว้และคลังข้อสอบใช้ id นี้) · ลิงก์เก่า #/nl/x/nl1, #/nl/x/nl2 ยังใช้ได้
         bank = คลังข้อสอบเก่าของการสอบนั้น (โค้ดชุดเดียวกับเว็บข้อสอบเก่า — bank/build.py) · inst = สถาบันที่มีสอบ (ว่าง = ทุกสถาบัน) */
      { id: 'nl1', name: 'NL Part 1', group: 'nl', part: 'Part 1', kind: 'nl', bank: 'bank/nl/#/nl1', parts: [{ type: 'MCQ', date: '2027-05-01', time: '', n: '250', min: '' }] },
      { id: 'nl2', name: 'NL Part 2', group: 'nl', part: 'Part 2', kind: 'nl', bank: 'bank/nl/#/nl2', parts: [] },
      { id: 'c1', name: 'Compre 1', kind: 'compre', inst: ['MDCU'], bank: 'bank/compre/#/c1', parts: [{ type: 'MCQ', date: '2026-03-16', time: '', n: '', min: '' }] }  /* จุฬาฯ สอบ 16 มี.ค. 69 (ผู้ใช้แจ้ง 6 พ.ย. 2026) */,
      { id: 'c2', name: 'Compre 2', kind: 'compre', bank: 'bank/compre/#/c2', parts: [] },
      { id: 'c3', name: 'Compre 3', kind: 'compre', bank: 'bank/compre/#/c3', parts: [] }
    ],
    /* บอร์ดประกาศ — Firestore คอลเลกชันนี้ (rules ดู README) */
    board: 'poymor_board'
  },

  /* บัญชี — ใช้ Firebase โปรเจกต์เดียวกับคลังข้อสอบเก่า MDCU (ล็อกอินบัญชีเดียวกันได้)
     ข้อมูลเก็บที่ Firestore: poymor/<uid>/data/state (rules: match /poymor/{uid}/{doc=**}) */
  firebase: {
    apiKey: 'AIzaSyDIzd81Qw7shAOj3uiGU1T8tm90HXtF4yg',
    authDomain: 'ac-mdcu.firebaseapp.com',
    projectId: 'ac-mdcu',
    storageBucket: 'ac-mdcu.firebasestorage.app',
    messagingSenderId: '537236830552',
    appId: '1:537236830552:web:40d77940f7adf0fecd8d2d'
  },
  userDomain: '@sxmcq.example.com',   /* ชื่อผู้ใช้แบบไม่มีอีเมล — ต้องตรงกับคลังข้อสอบเก่า */

  /* รหัสเข้าเว็บ (gate) — รหัสเดียวกับคลังข้อสอบเก่า MDCU · เก็บแค่ hash = sha256(salt + รหัส) ห้ามใส่รหัสจริง
     on: true = เครื่องที่ไม่เคยกดเข้าสู่ระบบในโพยหมอต้องพิมพ์รหัสทุกครั้งที่เข้า (เคย sign in คลังข้อสอบเก่าไม่นับ)
     กดเข้าสู่ระบบในโพยหมอสำเร็จครั้งเดียว = เครื่องที่เชื่อถือ ไม่ถามอีก */
  gate: { on: true, salt: '06faf800614125fd', h: 'ed660d4b3559b47d9f0a826217ba1f983dcece43cd22b7e6a5f4413fdfc5d26b', r: 0 },

  /* ลิงก์คลังข้อสอบเก่า */
  acUrl: 'https://bankypp.github.io/ac-mdcu/',

  /* ห้องสอบ */
  /* ที่อยู่เว็บ — ใช้ในลิงก์ที่ห้องฝึกใน Claude ส่งโจทย์กลับมา (#tbank=) */
  siteUrl: 'https://bankypp.github.io/doc-script/',
  ai: {
    /* ห้องฝึกโพยหมอใน Claude (artifact) — ตัวเลือก "Claude" ในหน้าฝึกของ Random Topic Summary เปิดลิงก์นี้ · สร้างใหม่ด้วย tools/claude-room/build.py */
    room: 'https://claude.ai/artifact/3tpAE8e1L2E7WfAyK7BYqg',
    models: [
      { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5 (เร็ว)' },
      { id: 'claude-opus-5-5', name: 'Claude Opus 5.5 (ละเอียด)' }
    ]
  }
};

"""แผนภาพ interactive ของ Survival Guide GP — พิมพ์จากรูปในเล่มทีละกล่อง (ผู้ใช้สั่ง 23 ธ.ค. 2026: รูป algorithm ให้เป็น interactive)

FLOWS[<ไฟล์รูป>] = {'flow': {...}, 'side': [(หัวกล่อง, html), ...]}
- flow ใช้ engine FLOW เดียวกับ Symptomatology (nodes: id,k,t,d,go · edges: f,t,l) · k = start | q | act | dx | stop | note
- go = กล่อง "ไปข้อ …" (เส้นย้อนกลับในรูป) → ปุ่มกระโดดไปกล่องนั้น (แทนการวาดเส้นวน เพื่อให้จัดวางอัตโนมัติไม่พัง)
- side = กล่องข้าง ๆ แผนภาพในรูป (CPR Quality, Doses/Details ฯลฯ) — แสดงใต้แผนภาพครบทุกบรรทัด และแนบใน d ของกล่องที่เกี่ยวข้อง
- ปุ่ม "รูปต้นฉบับ" เปิดรูปจากเล่มเทียบได้ทุกแผนภาพ
extract.py แทนบล็อก ['img', <ไฟล์>] ด้วย ['flow', flow] + ['side', หัว, html] เมื่อไฟล์อยู่ใน FLOWS
"""


def N(i, k, t, d=None, go=None):
    n = {'id': i, 'k': k, 't': t}
    if d: n['d'] = d
    if go: n['go'] = go if isinstance(go, list) else [go]
    return n


def E(f, t, l=None):
    e = {'f': f, 't': t}
    if l: e['l'] = l
    return e


def ul(*xs):
    return '<ul>' + ''.join('<li>' + x + '</li>' for x in xs) + '</ul>'


def F(fid, title, note, img, nodes, edges):
    return {'id': fid, 'title': title, 'note': note, 'src': 'fig', 'book': 'gp', 'img': img, 'imgp': 'gp/img/', 'nodes': nodes, 'edges': edges}


AHA = 'ตามรูป AHA 2020 ในเล่ม (© 2020 American Heart Association)'
HT_ADULT = ul('<b>H</b>ypovolemia', '<b>H</b>ypoxia', '<b>H</b>ydrogen ion (acidosis)', '<b>H</b>ypo-/hyperkalemia', '<b>H</b>ypothermia',
              '<b>T</b>ension pneumothorax', '<b>T</b>amponade, cardiac', '<b>T</b>oxins', '<b>T</b>hrombosis, pulmonary', '<b>T</b>hrombosis, coronary')
HT_PED = ul('<b>H</b>ypovolemia', '<b>H</b>ypoxia', '<b>H</b>ydrogen ion (acidosis)', '<b>H</b>ypoglycemia', '<b>H</b>ypo-/hyperkalemia', '<b>H</b>ypothermia',
            '<b>T</b>ension pneumothorax', '<b>T</b>amponade, cardiac', '<b>T</b>oxins', '<b>T</b>hrombosis, pulmonary', '<b>T</b>hrombosis, coronary')

FLOWS = {}

# ---------------- Adult Cardiac Arrest ----------------
A_CPRQ = ul('Push hard (at least 2 inches [5 cm]) and fast (100-120/min) and allow complete chest recoil.', 'Minimize interruptions in compressions.',
            'Avoid excessive ventilation.', 'Change compressor every 2 minutes, or sooner if fatigued.', 'If no advanced airway, 30:2 compression-ventilation ratio',
            'Quantitative waveform capnography<ul><li>If P<sub>ET</sub>CO<sub>2</sub> is low or decreasing, reassess CPR quality.</li></ul>')
A_SHOCK = ul('<b>Biphasic</b>: Manufacturer recommendation (eg, initial dose of 120-200 J); if unknown, use maximum available. Second and subsequent doses should be equivalent, and higher doses may be considered.',
             '<b>Monophasic</b>: 360 J')
A_EPI = '<b>Epinephrine IV/IO dose:</b> 1 mg every 3-5 minutes'
A_AMIO = '<b>Amiodarone IV/IO dose:</b> First dose: 300 mg bolus. Second dose: 150 mg.<br><i>or</i><br><b>Lidocaine IV/IO dose:</b> First dose: 1-1.5 mg/kg. Second dose: 0.5-0.75 mg/kg.'
A_DRUG = ul(A_EPI, A_AMIO)
A_AIR = ul('Endotracheal intubation or supraglottic advanced airway', 'Waveform capnography or capnometry to confirm and monitor ET tube placement',
           'Once advanced airway in place, give 1 breath every 6 seconds (10 breaths/min) with continuous chest compressions')
A_ROSC = ul('Pulse and blood pressure', 'Abrupt sustained increase in P<sub>ET</sub>CO<sub>2</sub> (typically ≥40 mm Hg)', 'Spontaneous arterial pressure waves with intra-arterial monitoring')
FLOWS['p057-1.webp'] = {
    'flow': F('gp-aca', 'Adult Cardiac Arrest Algorithm', AHA, 'p057-1.webp', [
        N('s1', 'start', '<b>1</b> · Start CPR<br><small>Give oxygen · Attach monitor/defibrillator</small>', '<p><b>CPR Quality</b></p>' + A_CPRQ),
        N('q1', 'q', 'Rhythm shockable?'),
        N('s2', 'dx', '<b>2</b> · VF/pVT'),
        N('s3', 'stop', '<b>3</b> · Shock', '<p><b>Shock Energy for Defibrillation</b></p>' + A_SHOCK),
        N('s4', 'act', '<b>4</b> · CPR 2 min<br><small>IV/IO access</small>', '<p><b>CPR Quality</b></p>' + A_CPRQ),
        N('q2', 'q', 'Rhythm shockable?'),
        N('s5', 'stop', '<b>5</b> · Shock', '<p><b>Shock Energy for Defibrillation</b></p>' + A_SHOCK),
        N('s6', 'act', '<b>6</b> · CPR 2 min<br><small><b>Epinephrine</b> every 3-5 min · Consider advanced airway, capnography</small>', '<p><b>Drug Therapy</b></p>' + ul(A_EPI) + '<p><b>Advanced Airway</b></p>' + A_AIR),
        N('q3', 'q', 'Rhythm shockable?'),
        N('s7', 'stop', '<b>7</b> · Shock', '<p><b>Shock Energy for Defibrillation</b></p>' + A_SHOCK),
        N('s8', 'act', '<b>8</b> · CPR 2 min<br><small><b>Amiodarone</b> or <b>lidocaine</b> · Treat reversible causes</small>', '<p><b>Drug Therapy</b></p>' + ul(A_AMIO) + '<p><b>Reversible Causes</b></p>' + HT_ADULT),
        N('b8', 'note', '↺ กลับไป Rhythm shockable? (หลังข้อ 4)', None, 'q2'),
        N('s9', 'dx', '<b>9</b> · Asystole/PEA'),
        N('epi', 'stop', 'Epinephrine ASAP', '<p><b>Drug Therapy</b></p>' + ul(A_EPI)),
        N('s10', 'act', '<b>10</b> · CPR 2 min<br><small>IV/IO access · <b>Epinephrine</b> every 3-5 min · Consider advanced airway, capnography</small>', '<p><b>Drug Therapy</b></p>' + ul(A_EPI) + '<p><b>Advanced Airway</b></p>' + A_AIR),
        N('q4', 'q', 'Rhythm shockable?'),
        N('s11', 'act', '<b>11</b> · CPR 2 min<br><small>Treat reversible causes</small>', '<p><b>Reversible Causes</b></p>' + HT_ADULT),
        N('q5', 'q', 'Rhythm shockable?'),
        N('s12', 'note', '<b>12</b> · If no signs of return of spontaneous circulation (ROSC), go to <b>10</b> or <b>11</b><br>If ROSC, go to Post–Cardiac Arrest Care<br>Consider appropriateness of continued resuscitation',
          '<p><b>Return of Spontaneous Circulation (ROSC)</b></p>' + A_ROSC, ['s10', 's11']),
        N('g57', 'note', 'Go to 5 or 7', None, ['s5', 's7']),
    ], [E('s1', 'q1'), E('q1', 's2', 'Yes'), E('q1', 's9', 'No'), E('s2', 's3'), E('s3', 's4'), E('s4', 'q2'), E('q2', 's5', 'Yes'), E('q2', 's12', 'No'),
        E('s5', 's6'), E('s6', 'q3'), E('q3', 's7', 'Yes'), E('q3', 's12', 'No'), E('s7', 's8'), E('s8', 'b8'),
        E('s9', 'epi'), E('epi', 's10'), E('s10', 'q4'), E('q4', 'g57', 'Yes'), E('q4', 's11', 'No'), E('s11', 'q5'), E('q5', 'g57', 'Yes'), E('q5', 's12', 'No')]),
    'side': [('CPR Quality', A_CPRQ), ('Shock Energy for Defibrillation', A_SHOCK), ('Drug Therapy', A_DRUG), ('Advanced Airway', A_AIR),
             ('Return of Spontaneous Circulation (ROSC)', A_ROSC), ('Reversible Causes', HT_ADULT)]}

# ---------------- Adult Post–Cardiac Arrest Care ----------------
R_INIT = ('<p>Resuscitation is ongoing during the post-ROSC phase, and many of these activities can occur concurrently. However, if prioritization is necessary, follow these steps:</p>' +
          ul('Airway management: Waveform capnography or capnometry to confirm and monitor endotracheal tube placement',
             'Manage respiratory parameters: Titrate F<small>IO</small><sub>2</sub> for SpO<sub>2</sub> 92%-98%; start at 10 breaths/min; titrate to PaCO<sub>2</sub> of 35-45 mm Hg',
             'Manage hemodynamic parameters: Administer crystalloid and/or vasopressor or inotrope for goal systolic blood pressure &gt;90 mm Hg or mean arterial pressure &gt;65 mm Hg'))
R_CONT = ('<p>These evaluations should be done concurrently so that decisions on targeted temperature management (TTM) receive high priority as cardiac interventions.</p>' +
          ul('Emergent cardiac intervention: Early evaluation of 12-lead electrocardiogram (ECG); consider hemodynamics for decision on cardiac intervention',
             'TTM: If patient is not following commands, start TTM as soon as possible; begin at 32-36°C for 24 hours by using a cooling device with feedback loop',
             'Other critical care management' + ul('Continuously monitor core temperature (esophageal, rectal, bladder)', 'Maintain normoxia, normocapnia, euglycemia',
                                                   'Provide continuous or intermittent electroencephalogram (EEG) monitoring', 'Provide lung-protective ventilation')))
FLOWS['p058-1.webp'] = {
    'flow': F('gp-rosc', 'ACLS Healthcare Provider Post–Cardiac Arrest Care Algorithm', AHA, 'p058-1.webp', [
        N('a', 'start', 'ROSC obtained'),
        N('b', 'act', '<b>Manage airway</b><br><small>Early placement of endotracheal tube</small>', '<p><b>Initial Stabilization Phase</b></p>' + R_INIT),
        N('c', 'act', '<b>Manage respiratory parameters</b><br><small>Start 10 breaths/min · SpO<sub>2</sub> 92%-98% · PaCO<sub>2</sub> 35-45 mm Hg</small>', '<p><b>Initial Stabilization Phase</b></p>' + R_INIT),
        N('d', 'act', '<b>Manage hemodynamic parameters</b><br><small>Systolic blood pressure &gt;90 mm Hg · Mean arterial pressure &gt;65 mm Hg</small>', '<p><b>Initial Stabilization Phase</b></p>' + R_INIT),
        N('e', 'act', 'Obtain 12-lead ECG', '<p>(จบช่วง Initial Stabilization Phase)</p>'),
        N('f', 'stop', 'Consider for emergent cardiac intervention if<br><small>STEMI present · Unstable cardiogenic shock · Mechanical circulatory support required</small>', '<p><b>Continued Management and Additional Emergent Activities</b></p>' + R_CONT),
        N('g', 'q', 'Follows commands?'),
        N('h', 'dx', '<b>Comatose</b><br><small>TTM · Obtain brain CT · EEG monitoring · Other critical care management</small>', '<p><b>Continued Management and Additional Emergent Activities</b></p>' + R_CONT),
        N('i', 'dx', '<b>Awake</b><br><small>Other critical care management</small>'),
        N('j', 'act', 'Evaluate and treat rapidly reversible etiologies<br>Involve expert consultation for continued management', "<p><b>H's and T's</b></p>" + HT_ADULT),
    ], [E('a', 'b'), E('b', 'c'), E('c', 'd'), E('d', 'e'), E('e', 'f'), E('f', 'g'), E('g', 'h', 'No'), E('g', 'i', 'Yes'), E('h', 'j'), E('i', 'j')]),
    'side': [('Initial Stabilization Phase', R_INIT), ('Continued Management and Additional Emergent Activities', R_CONT), ("H's and T's", HT_ADULT)]}

# ---------------- Adult Tachycardia With a Pulse ----------------
T_DOSE = ('<p><b>Synchronized cardioversion:</b> Refer to your specific device’s recommended energy level to maximize first shock success.</p>'
          '<p><b>Adenosine IV dose:</b> First dose: 6 mg rapid IV push; follow with NS flush. Second dose: 12 mg if required.</p>')
T_INF = ('<p><i>Antiarrhythmic Infusions for Stable Wide-QRS Tachycardia</i></p>'
         '<p><b>Procainamide IV dose:</b> 20-50 mg/min until arrhythmia suppressed, hypotension ensues, QRS duration increases &gt;50%, or maximum dose 17 mg/kg given. Maintenance infusion: 1-4 mg/min. Avoid if prolonged QT or CHF.</p>'
         '<p><b>Amiodarone IV dose:</b> First dose: 150 mg over 10 minutes. Repeat as needed if VT recurs. Follow by maintenance infusion of 1 mg/min for first 6 hours.</p>'
         '<p><b>Sotalol IV dose:</b> 100 mg (1.5 mg/kg) over 5 minutes. Avoid if prolonged QT.</p>')
FLOWS['p059-1.webp'] = {
    'flow': F('gp-atachy', 'Adult Tachycardia With a Pulse Algorithm', AHA, 'p059-1.webp', [
        N('a', 'start', 'Assess appropriateness for clinical condition.<br>Heart rate typically ≥150/min if tachyarrhythmia.'),
        N('b', 'act', '<b>Identify and treat underlying cause</b><br><small>Maintain patent airway; assist breathing as necessary · Oxygen (if hypoxemic) · Cardiac monitor to identify rhythm; monitor blood pressure and oximetry · IV access · 12-lead ECG, if available</small>'),
        N('c', 'q', '<b>Persistent tachyarrhythmia causing:</b><br><small>Hypotension? · Acutely altered mental status? · Signs of shock? · Ischemic chest discomfort? · Acute heart failure?</small>'),
        N('d', 'stop', '<b>Synchronized cardioversion</b><br><small>Consider sedation · If regular narrow complex, consider adenosine</small>', T_DOSE),
        N('e', 'q', 'Wide QRS?<br>≥0.12 second'),
        N('f', 'act', '<b>Consider</b><br><small>Adenosine only if regular and monomorphic · Antiarrhythmic infusion · Expert consultation</small>', T_DOSE + T_INF),
        N('g', 'act', '<small>Vagal maneuvers (if regular) · Adenosine (if regular) · β-Blocker or calcium channel blocker · Consider expert consultation</small>', T_DOSE),
        N('h', 'note', '<b>If refractory, consider</b><br><small>Underlying cause · Need to increase energy level for next cardioversion · Addition of anti-arrhythmic drug · Expert consultation</small>'),
    ], [E('a', 'b'), E('b', 'c'), E('c', 'd', 'Yes'), E('c', 'e', 'No'), E('e', 'f', 'Yes'), E('e', 'g', 'No'), E('d', 'h'), E('f', 'h')]),
    'side': [('Doses/Details', T_DOSE + T_INF)]}

# ---------------- Adult Bradycardia ----------------
B_DOSE = ('<p><b>Atropine IV dose:</b> First dose: 1 mg bolus. Repeat every 3-5 minutes. Maximum: 3 mg.</p>'
          '<p><b>Dopamine IV infusion:</b> Usual infusion rate is 5-20 mcg/kg per minute. Titrate to patient response; taper slowly.</p>'
          '<p><b>Epinephrine IV infusion:</b> 2-10 mcg per minute infusion. Titrate to patient response.</p>'
          '<p><b>Causes:</b></p>' + ul('Myocardial ischemia/infarction', 'Drugs/toxicologic (eg, calcium-channel blockers, beta blockers, digoxin)', 'Hypoxia', 'Electrolyte abnormality (eg, hyperkalemia)'))
FLOWS['p060-1.webp'] = {
    'flow': F('gp-abrady', 'Adult Bradycardia Algorithm', AHA, 'p060-1.webp', [
        N('a', 'start', 'Assess appropriateness for clinical condition.<br>Heart rate typically &lt;50/min if bradyarrhythmia.'),
        N('b', 'act', '<b>Identify and treat underlying cause</b><br><small>Maintain patent airway; assist breathing as necessary · Oxygen (if hypoxemic) · Cardiac monitor to identify rhythm; monitor blood pressure and oximetry · IV access · 12-Lead ECG if available; don’t delay therapy · Consider possible hypoxic and toxicologic causes</small>', B_DOSE),
        N('c', 'q', '<b>Persistent bradyarrhythmia causing:</b><br><small>Hypotension? · Acutely altered mental status? · Signs of shock? · Ischemic chest discomfort? · Acute heart failure?</small>'),
        N('d', 'dx', 'Monitor and observe'),
        N('e', 'stop', '<b>Atropine</b><br><small>If atropine ineffective: Transcutaneous pacing <i>and/or</i> <b>Dopamine</b> infusion <i>or</i> <b>Epinephrine</b> infusion</small>', B_DOSE),
        N('f', 'act', '<b>Consider:</b><br><small>Expert consultation · Transvenous pacing</small>'),
    ], [E('a', 'b'), E('b', 'c'), E('c', 'd', 'No'), E('c', 'e', 'Yes'), E('e', 'f')]),
    'side': [('Doses/Details', B_DOSE)]}

# ---------------- Pediatric Cardiac Arrest ----------------
P_CPRQ = ul('Push hard (≥⅓ of anteroposterior diameter of chest) and fast (100-120/min) and allow complete chest recoil', 'Minimize interruptions in compressions',
            'Change compressor every 2 minutes, or sooner if fatigued', 'If no advanced airway, 15:2 compression-ventilation ratio',
            'If advanced airway, provide continuous compressions and give a breath every 2-3 seconds')
P_SHOCK = ul('First shock 2 J/kg', 'Second shock 4 J/kg', 'Subsequent shocks ≥4 J/kg, maximum 10 J/kg or adult dose')
P_EPI = ('<b>Epinephrine IV/IO dose:</b> 0.01 mg/kg (0.1 mL/kg of the 0.1 mg/mL concentration). Max dose 1 mg. Repeat every 3-5 minutes. '
         'If no IV/IO access, may give endotracheal dose: 0.1 mg/kg (0.1 mL/kg of the 1 mg/mL concentration).')
P_AMIO = '<b>Amiodarone IV/IO dose:</b> 5 mg/kg bolus during cardiac arrest. May repeat up to 3 total doses for refractory VF/pulseless VT<br><i>or</i><br><b>Lidocaine IV/IO dose:</b> Initial: 1 mg/kg loading dose'
P_DRUG = ul(P_EPI, P_AMIO)
P_AIR = ul('Endotracheal intubation or supraglottic advanced airway', 'Waveform capnography or capnometry to confirm and monitor ET tube placement')
FLOWS['p061-1.webp'] = {
    'flow': F('gp-pca', 'Pediatric Cardiac Arrest Algorithm', AHA, 'p061-1.webp', [
        N('s1', 'start', '<b>1</b> · Start CPR<br><small>Begin bag-mask ventilation and give oxygen · Attach monitor/defibrillator</small>', '<p><b>CPR Quality</b></p>' + P_CPRQ),
        N('q1', 'q', 'Rhythm shockable?'),
        N('s2', 'dx', '<b>2</b> · VF/pVT'),
        N('s3', 'stop', '<b>3</b> · Shock', '<p><b>Shock Energy for Defibrillation</b></p>' + P_SHOCK),
        N('s4', 'act', '<b>4</b> · CPR 2 min<br><small>IV/IO access</small>', '<p><b>CPR Quality</b></p>' + P_CPRQ),
        N('q2', 'q', 'Rhythm shockable?'),
        N('s5', 'stop', '<b>5</b> · Shock', '<p><b>Shock Energy for Defibrillation</b></p>' + P_SHOCK),
        N('s6', 'act', '<b>6</b> · CPR 2 min<br><small><b>Epinephrine</b> every 3-5 min · Consider advanced airway</small>', '<p><b>Drug Therapy</b></p>' + ul(P_EPI) + '<p><b>Advanced Airway</b></p>' + P_AIR),
        N('q3', 'q', 'Rhythm shockable?'),
        N('s7', 'stop', '<b>7</b> · Shock', '<p><b>Shock Energy for Defibrillation</b></p>' + P_SHOCK),
        N('s8', 'act', '<b>8</b> · CPR 2 min<br><small><b>Amiodarone</b> or <b>lidocaine</b> · Treat reversible causes</small>', '<p><b>Drug Therapy</b></p>' + ul(P_AMIO) + '<p><b>Reversible Causes</b></p>' + HT_PED),
        N('b8', 'note', '↺ กลับไป Rhythm shockable? (หลังข้อ 4)', None, 'q2'),
        N('s9', 'dx', '<b>9</b> · Asystole/PEA'),
        N('epi', 'stop', 'Epinephrine ASAP', '<p><b>Drug Therapy</b></p>' + ul(P_EPI)),
        N('s10', 'act', '<b>10</b> · CPR 2 min<br><small>IV/IO access · <b>Epinephrine</b> every 3-5 min · Consider advanced airway and capnography</small>', '<p><b>Drug Therapy</b></p>' + ul(P_EPI) + '<p><b>Advanced Airway</b></p>' + P_AIR),
        N('q4', 'q', 'Rhythm shockable?'),
        N('s11', 'act', '<b>11</b> · CPR 2 min<br><small>Treat reversible causes</small>', '<p><b>Reversible Causes</b></p>' + HT_PED),
        N('q5', 'q', 'Rhythm shockable?'),
        N('s12', 'note', '<b>12</b> · If no signs of return of spontaneous circulation (ROSC), go to <b>10</b><br>If ROSC, go to Post–Cardiac Arrest Care checklist', None, 's10'),
        N('g7', 'note', 'Go to 7.', None, 's7'),
    ], [E('s1', 'q1'), E('q1', 's2', 'Yes'), E('q1', 's9', 'No'), E('s2', 's3'), E('s3', 's4'), E('s4', 'q2'), E('q2', 's5', 'Yes'), E('q2', 's12', 'No'),
        E('s5', 's6'), E('s6', 'q3'), E('q3', 's7', 'Yes'), E('q3', 's12', 'No'), E('s7', 's8'), E('s8', 'b8'),
        E('s9', 'epi'), E('epi', 's10'), E('s10', 'q4'), E('q4', 'g7', 'Yes'), E('q4', 's11', 'No'), E('s11', 'q5'), E('q5', 'g7', 'Yes'), E('q5', 's12', 'No')]),
    'side': [('CPR Quality', P_CPRQ), ('Shock Energy for Defibrillation', P_SHOCK), ('Drug Therapy', P_DRUG), ('Advanced Airway', P_AIR), ('Reversible Causes', HT_PED)]}

# ---------------- Pediatric Tachycardia With a Pulse ----------------
PT_SYNC = '<p><b>Synchronized cardioversion</b></p><p>Begin with 0.5-1 J/kg; if not effective, increase to 2 J/kg. Sedate if needed, but don’t delay cardioversion.</p>'
PT_ADEN = '<p><b>Adenosine IV/IO dose</b></p>' + ul('First dose: 0.1 mg/kg rapid bolus (maximum: 6 mg)', 'Second dose: 0.2 mg/kg rapid bolus (maximum second dose: 12 mg)')
PT_SVT = '<small>P waves absent/abnormal · RR interval not variable · Infant rate usually ≥220/min · Child rate usually ≥180/min · History of abrupt rate change</small>'
FLOWS['p062-1.webp'] = {
    'flow': F('gp-ptachy', 'Pediatric Tachycardia With a Pulse Algorithm', AHA, 'p062-1.webp', [
        N('a', 'start', '<b>Initial assessment and support</b><br><small>Maintain patent airway; assist breathing as necessary · Administer oxygen · Cardiac monitor to identify rhythm; monitor pulse, blood pressure, and oximetry · IV/IO access · 12-Lead ECG if available</small>'),
        N('b', 'q', 'Evaluate rhythm with 12-lead ECG or monitor.'),
        N('c', 'dx', '<b>Probable sinus tachycardia <i>if</i></b><br><small>P waves present/normal · Variable RR interval · Infant rate usually &lt;220/min · Child rate usually &lt;180/min</small>'),
        N('d', 'act', 'Search for and treat cause.'),
        N('e', 'q', '<b>Cardiopulmonary compromise?</b><br><small>Acutely altered mental status · Signs of shock · Hypotension</small>'),
        N('f', 'q', 'Evaluate QRS duration.'),
        N('g', 'dx', '<b>Probable supraventricular tachycardia</b><br>' + PT_SVT),
        N('h', 'stop', '<small>If IV/IO access is present, give <b>adenosine</b> <i>or</i> If IV/IO access is not available, or if adenosine is ineffective, perform synchronized cardioversion</small>', PT_SYNC + PT_ADEN),
        N('i', 'dx', '<b>Possible ventricular tachycardia</b>'),
        N('j', 'stop', '<b>Synchronized cardioversion</b><br><small>Expert consultation is advised before additional drug therapies.</small>', PT_SYNC),
        N('k', 'q', 'Evaluate QRS duration.'),
        N('l', 'dx', '<b>Probable supraventricular tachycardia</b><br>' + PT_SVT),
        N('m', 'act', 'Consider vagal maneuvers.'),
        N('n', 'act', 'If IV/IO access is present, give <b>adenosine</b>.', PT_ADEN),
        N('o', 'dx', '<b>Possible ventricular tachycardia</b>'),
        N('p', 'act', 'If rhythm is <b>regular</b> and QRS <b>monomorphic</b>, consider <b>adenosine</b>.', PT_ADEN),
        N('r', 'act', 'Expert consultation is recommended.'),
    ], [E('a', 'b'), E('b', 'c'), E('c', 'd'), E('b', 'e'), E('e', 'f', 'Yes'), E('e', 'k', 'No'),
        E('f', 'g', 'Narrow (≤0.09 sec)'), E('g', 'h'), E('f', 'i', 'Wide (>0.09 sec)'), E('i', 'j'),
        E('k', 'l', 'Narrow (≤0.09 sec)'), E('l', 'm'), E('m', 'n'), E('k', 'o', 'Wide (>0.09 sec)'), E('o', 'p'), E('p', 'r')]),
    'side': [('Doses/Details', PT_SYNC), ('Drug Therapy', PT_ADEN)]}

# ---------------- Pediatric Bradycardia With a Pulse ----------------
PB_DOSE = ('<p><b>Epinephrine IV/IO dose:</b> 0.01 mg/kg (0.1 mL/kg of the 0.1 mg/mL concentration). Repeat every 3-5 minutes. If IV/IO access not available but endotracheal (ET) tube in place, may give ET dose: 0.1 mg/kg (0.1 mL/kg of the 1 mg/mL concentration).</p>'
           '<p><b>Atropine IV/IO dose:</b> 0.02 mg/kg. May repeat once. Minimum dose 0.1 mg and maximum single dose 0.5 mg.</p>')
PB_CAUSE = ul('Hypothermia', 'Hypoxia', 'Medications')
FLOWS['p063-1.webp'] = {
    'flow': F('gp-pbrady', 'Pediatric Bradycardia With a Pulse Algorithm', AHA, 'p063-1.webp', [
        N('a', 'start', 'Patient with bradycardia'),
        N('b', 'q', '<b>Cardiopulmonary compromise?</b><br><small>Acutely altered mental status · Signs of shock · Hypotension</small>'),
        N('c', 'act', '<b>Assessment and support</b><br><small>Maintain patent airway · Assist breathing with positive pressure ventilation and oxygen as necessary · Cardiac monitor to identify rhythm; monitor pulse, BP, and oximetry</small>'),
        N('d', 'act', '<small>Support ABCs · Consider oxygen · Observe · 12-Lead ECG · Identify and treat underlying causes</small>', '<p><b>Possible Causes</b></p>' + PB_CAUSE),
        N('e', 'stop', 'Start CPR if HR &lt;60/min despite oxygenation and ventilation.'),
        N('f', 'q', 'Bradycardia persists?'),
        N('g', 'stop', '<small>Continue CPR if HR &lt;60/min · IV/IO access · <b>Epinephrine</b> · <b>Atropine</b> for increased vagal tone or primary AV block · Consider transthoracic/transvenous pacing · Identify and treat underlying causes</small>', PB_DOSE + '<p><b>Possible Causes</b></p>' + PB_CAUSE),
        N('h', 'q', 'Check pulse every 2 minutes.<br><b>Pulse present?</b>'),
        N('i', 'note', '↺ กลับไป Bradycardia persists?', None, 'f'),
        N('j', 'stop', 'Go to <b>Pediatric Cardiac Arrest Algorithm.</b>'),
    ], [E('a', 'b'), E('b', 'c', 'Yes'), E('b', 'd', 'No'), E('c', 'e'), E('e', 'f'), E('f', 'g', 'Yes'), E('f', 'd', 'No'), E('g', 'h'), E('h', 'i', 'Yes'), E('h', 'j', 'No')]),
    'side': [('Doses/Details', PB_DOSE), ('Possible Causes', PB_CAUSE)]}

# ---------------- Neonatal Resuscitation ----------------
NR_SPO2 = ('<table class="gpmini"><tr><th colspan="2">Targeted Preductal SpO<sub>2</sub> After Birth</th></tr>' +
           ''.join('<tr><td>%s</td><td>%s</td></tr>' % x for x in [('1 min', '60%-65%'), ('2 min', '65%-70%'), ('3 min', '70%-75%'), ('4 min', '75%-80%'), ('5 min', '80%-85%'), ('10 min', '85%-95%')]) + '</table>')
FLOWS['p064-1.webp'] = {
    'flow': F('gp-ncpr', 'Neonatal Resuscitation Algorithm', AHA + ' · ช่วง Birth → PPV = 1 minute', 'p064-1.webp', [
        N('a', 'start', 'Antenatal counseling<br>Team briefing and equipment check'),
        N('b', 'dx', 'Birth', '<p>ช่วง Birth → PPV/SpO<sub>2</sub> monitor ในรูปกำกับว่า <b>1 minute</b></p>'),
        N('c', 'q', 'Term gestation?<br>Good tone?<br>Breathing or crying?'),
        N('d', 'dx', 'Infant stays with mother for routine care: warm and maintain normal temperature, position airway, clear secretions if needed, dry.<br>Ongoing evaluation'),
        N('e', 'act', 'Warm and maintain normal temperature, position airway, clear secretions if needed, dry, stimulate'),
        N('f', 'q', 'Apnea or gasping?<br>HR below 100/min?'),
        N('g', 'q', 'Labored breathing or persistent cyanosis?'),
        N('h', 'act', 'Position and clear airway<br>SpO<sub>2</sub> monitor<br>Supplementary O<sub>2</sub> as needed<br>Consider CPAP', '<p><b>Targeted Preductal SpO<sub>2</sub> After Birth</b></p>' + NR_SPO2),
        N('i', 'act', 'PPV<br>SpO<sub>2</sub> monitor<br>Consider ECG monitor', '<p><b>Targeted Preductal SpO<sub>2</sub> After Birth</b></p>' + NR_SPO2),
        N('j', 'q', 'HR below 100/min?'),
        N('k', 'dx', 'Postresuscitation care<br>Team debriefing'),
        N('l', 'act', 'Check chest movement<br>Ventilation corrective steps if needed<br>ETT or laryngeal mask if needed'),
        N('m', 'q', 'HR below 60/min?'),
        N('n', 'note', '↺ กลับไป HR below 100/min?', None, 'j'),
        N('o', 'stop', 'Intubate if not already done<br>Chest compressions<br>Coordinate with PPV<br>100% O<sub>2</sub><br>ECG monitor<br>Consider emergency UVC'),
        N('p', 'q', 'HR below 60/min?'),
        N('r', 'stop', 'IV epinephrine<br>If HR persistently below 60/min<br>Consider hypovolemia<br>Consider pneumothorax'),
        N('s', 'note', '↺ ตรวจ HR below 60/min? ซ้ำ', '<p>ในรูปมีลูกศรวนจาก IV epinephrine กลับขึ้นไปที่ HR below 60/min? (กล่องเหนือ IV epinephrine)</p>', 'p'),
    ], [E('a', 'b'), E('b', 'c'), E('c', 'd', 'Yes'), E('c', 'e', 'No'), E('e', 'f'), E('f', 'i', 'Yes'), E('f', 'g', 'No'), E('g', 'h', 'Yes'), E('h', 'k'),
        E('i', 'j'), E('j', 'k', 'No'), E('j', 'l', 'Yes'), E('l', 'm'), E('m', 'n', 'No'), E('m', 'o', 'Yes'), E('o', 'p'), E('p', 'r', 'Yes'), E('r', 's')]),
    'side': [('Targeted Preductal SpO<sub>2</sub> After Birth', NR_SPO2)]}

# ---------------- T2DM แผนภูมิที่ 1 (Thai guideline) ----------------
DM_ABBR = ul('RAA = Rapid Acting Insulin Analog', 'RI = Regular Human Insulin', 'NPH = Neutral Protamine Hagedorn Insulin', 'LAA = Long Acting Insulin Analog', 'ULAA = Ultra-Long Acting Insulin')
DM_2ND = ('<p><b>ยาชนิดที่ 2 ที่ควรใช้</b> ได้แก่ Sulfonylureas หรือ Glitazone</p><p><b>ยาที่เป็นทางเลือก</b></p>'
          '<ol><li>DPP-4 inhibitors</li><li>SGLT-2 inhibitors</li><li>α-glucosidase inhibitors</li><li>Repaglinide</li><li>Basal insulin</li><li>GLP1 analog</li></ol>')
FLOWS['p033-1.webp'] = {
    'flow': F('gp-dm1', 'แผนภูมิการรักษาโรคเบาหวานชนิดที่ 2 (แผนภูมิที่ 1)', 'ตามรูปในเล่ม (Based on Thai Guideline 2023) · เส้นประในรูป = "อาจพิจารณา"', 'p033-1.webp', [
        N('r', 'start', 'เมื่อวินิจฉัยโรค'),
        N('c1', 'note', 'พลาสมากลูโคสขณะอดอาหาร &lt;160 มก./ดล. หรือ A1C &lt;8.0%'),
        N('c2', 'note', 'พลาสมากลูโคสขณะอดอาหาร ≥160 มก./ดล. หรือ A1C ≥8 %'),
        N('c3', 'note', 'กรณีพลาสมากลูโคสขณะอดอาหาร ≥200 มก./ดล. หรือ A1C ≥9% อาจพิจารณาเริ่มยา 2 ชนิดร่วมกันตั้งแต่เริ่มรักษา', '<p>ในรูปเป็นกล่องเส้นประ และลูกศรเส้นประไปที่ "การใช้ยาร่วมกัน 2 ชนิด"</p>'),
        N('c4', 'note', 'กรณีพลาสมากลูโคสขณะอดอาหาร ≥300 มก./ดล. หรือ A1C ≥10% ร่วมกับมีอาการน้ำตาลในเลือดสูง'),
        N('c5', 'start', 'ได้รับการรักษาอยู่แต่พลาสมากลูโคสขณะอดอาหาร ≥300 มก./ดล. หรือ A1C ≥10% ± มีโรคหรือภาวะอื่น'),
        N('ls', 'act', '<b>ปรับเปลี่ยนพฤติกรรมชีวิต</b><br><small>โภชนบำบัด การออกกำลังกาย เรียนรู้โรคเบาหวานและการดูแลตนเอง ไม่เกิน 3 เดือน ถ้ายังควบคุมไม่ได้ตามเป้าหมาย ให้เริ่มรักษาด้วยยา</small>'),
        N('lsm', 'note', 'ปรับเปลี่ยนพฤติกรรมพร้อมกับเริ่มยา', '<p>ในรูปเป็นแถบแนวตั้ง "ปรับเปลี่ยนพฤติกรรมพร้อมกับเริ่มยา" ครอบกลุ่มที่เริ่มยาตั้งแต่แรก</p>'),
        N('m', 'act', '<b>ให้ยา metformin</b><br><small><b>ยาที่เป็นทางเลือก:</b> Sulfonylureas หรือ Glitazones หรือ DPP-4 inhibitors หรือ SGLT-2 inhibitors หรือ GLP1 analog หรือ α-glucosidase inhibitors หรือ Repaglinide</small>'),
        N('two', 'act', '<b>การใช้ยาร่วมกัน 2 ชนิด (เพิ่มเสริมกับ metformin)</b><br><small>ยาชนิดที่ 2 ที่ควรใช้ ได้แก่ Sulfonylureas หรือ Glitazone · ยาทางเลือก 1–6</small>', DM_2ND),
        N('three', 'act', '<b>ให้ยาเม็ดลดน้ำตาล 3 ชนิด หรือยาเม็ด 2 ชนิดร่วมกับ GLP1-analog</b>'),
        N('ins', 'stop', 'ให้ยาเม็ดลดน้ำตาล<sup>†</sup> <b>(±GLP-1 analog)</b> ร่วมกับการฉีดอินซูลิน NPH ก่อนนอน (21.00-23.00 น.) หรือ LAA <b>หรือ ULAA</b> หรือร่วมกับการฉีด premixed human insulin <b>หรือ</b> premixed insulin analog วันละ 1-2 ครั้ง ก่อนอาหารเช้า <b>และ/หรือ</b> เย็น', '<p><b>คำย่อสำหรับอินซูลิน</b></p>' + DM_ABBR),
        N('mdi', 'stop', '<b>ฉีดอินซูลินวันละหลายครั้งเลียนแบบการตอบสนองในคนปกติ<sup>†</sup></b><br><small>เริ่มฉีดอินซูลินชนิด NPH ก่อนนอน หรืออินซูลินชนิด LAA หรือ ULAA ปรับขนาดโดยดูผลระดับน้ำตาลในเลือดก่อนอาหารเช้า และ อินซูลินชนิด RI หรือ RAA ก่อนอาหารแต่ละมื้อ อาจเริ่มวันละครั้งก่อนอาหารมื้อหลัก ปรับขนาดโดยดูผลระดับน้ำตาลในเลือดหลังอาหาร</small><br><b>ควรส่งต่อผู้เชี่ยวชาญโรคเบาหวาน</b>', '<p><b>คำย่อสำหรับอินซูลิน</b></p>' + DM_ABBR),
    ], [E('r', 'c1'), E('r', 'c2'), E('r', 'c3'), E('r', 'c4'), E('c1', 'ls'), E('ls', 'm'), E('c2', 'lsm'), E('lsm', 'm'), E('c3', 'two', 'เส้นประ'),
        E('m', 'two'), E('two', 'three'), E('three', 'ins'), E('c4', 'ins'), E('c4', 'mdi', 'เส้นประ'), E('c5', 'ins'), E('ins', 'mdi')]),
    'side': [('คำย่อสำหรับอินซูลิน', DM_ABBR)]}

# ---------------- T2DM แผนภูมิที่ 2 ----------------
FLOWS['p034-1.webp'] = {
    'flow': F('gp-dm2', 'แผนภูมิการเลือกยาเมื่อมีโรคร่วม (แผนภูมิที่ 2)', 'ตามรูปในเล่ม (Based on Thai Guideline 2023)', 'p034-1.webp', [
        N('a', 'start', '<b>ได้รับการวินิจฉัยเป็นโรคเบาหวานชนิดที่ 2 หรือเป็นโรคเบาหวานชนิดที่ 2 อยู่เดิม</b><br><small>และมีโรคอ้วนรุนแรง (ดัชนีมวลกาย ≥30 กก./ตร.ม.) หรือ โรคหัวใจและหลอดเลือด (ASCVD*) หรือ โรคหัวใจล้มเหลว (heart failure) หรือ โรคไตเรื้อรัง (eGFR &lt;60 มล./นาที และ/หรืออัลบูมินในปัสสาวะ ≥200 มก./ก.)</small>'),
        N('b', 'q', 'ไม่มีปัญหาค่าใช้จ่าย'),
        N('c', 'q', 'มีปัญหาค่าใช้จ่าย'),
        N('d', 'note', 'แผนภูมิที่ 1', '<p>ดูแผนภูมิที่ 1 ด้านบน</p>'),
        N('e1', 'dx', 'โรคหัวใจและหลอดเลือด'), N('e2', 'dx', 'โรคหัวใจล้มเหลว'), N('e3', 'dx', 'โรคไตเรื้อรัง'), N('e4', 'dx', 'โรคอ้วนรุนแรง'),
        N('f1', 'act', 'GLP-1 analog<sup>†</sup> หรือ SGLT2 inhibitors<sup>†</sup>'), N('f2', 'act', 'SGLT2 inhibitors<sup>†</sup>'), N('f3', 'act', 'SGLT2 inhibitors<sup>†</sup>'),
        N('f4', 'act', 'GLP-1 analog<sup>†</sup> หรือ SGLT2 inhibitors<sup>†</sup>'),
    ], [E('a', 'b'), E('a', 'c'), E('c', 'd'), E('b', 'e1'), E('b', 'e2'), E('b', 'e3'), E('b', 'e4'), E('e1', 'f1'), E('e2', 'f2'), E('e3', 'f3'), E('e4', 'f4')]),
    'side': []}

# ---------------- GINA: starting treatment ----------------
FLOWS['p046-1.webp'] = {
    'flow': F('gp-gina-start', 'GINA — เลือกขั้นการรักษาเริ่มต้น (Starting treatment)', 'ตามรูป GINA ในเล่ม', 'p046-1.webp', [
        N('r', 'start', 'IF the patient has:'),
        N('q4', 'q', 'Daily symptoms, waking at night once a week or more and low lung function, or recent exacerbation'),
        N('s4', 'stop', '<b>STEP 4</b>', '<p><i>Short course of OCS may also be needed for patients presenting during an exacerbation</i></p>'),
        N('s4a', 'act', 'Medium dose ICS-formoterol maintenance and reliever (MART)'),
        N('s4b', 'act', 'Medium/high dose ICS-LABA + as-needed SABA (or ICS-SABA)'),
        N('q3', 'q', 'Symptoms most days, or waking at night once a week or more, or low lung function'),
        N('s3', 'stop', '<b>STEP 3</b>'),
        N('s3a', 'act', 'Low dose ICS-formoterol maintenance and reliever (MART)'),
        N('s3b', 'act', 'Low dose ICS-LABA + as-needed SABA (or ICS-SABA)'),
        N('q1', 'q', 'Symptoms less than 3–5 days a week, with normal (or mildly reduced) lung function'),
        N('s12a', 'act', '<b>STEP 1–2</b> · As-needed-only low dose ICS-formoterol'),
        N('s2b', 'act', '<b>STEP 2</b> · Low dose ICS + as-needed SABA (or ICS-SABA)'),
        N('s1b', 'act', '<b>STEP 1</b> · Take low dose ICS whenever SABA is taken', '<p><i>In patients with symptoms 1–2 days a week or less, adherence with daily ICS would be very poor, so taking low-dose ICS whenever SABA is taken could reduce the risk of exacerbations</i></p>'),
    ], [E('r', 'q4'), E('q4', 's4', 'YES'), E('s4', 's4a', 'TRACK 1 (preferred)'), E('s4', 's4b', 'TRACK 2'), E('q4', 'q3', 'NO'),
        E('q3', 's3', 'YES'), E('s3', 's3a', 'TRACK 1 (preferred)'), E('s3', 's3b', 'TRACK 2'), E('q3', 'q1', 'NO'),
        E('q1', 's12a', 'YES · TRACK 1 (preferred)'), E('q1', 's2b', 'YES · TRACK 2'), E('q1', 's1b', 'YES · TRACK 2')]),
    'side': [('Step 4', '<p><i>Short course of OCS may also be needed for patients presenting during an exacerbation</i></p>'),
             ('Step 1–2', '<p><i>In patients with symptoms 1–2 days a week or less, adherence with daily ICS would be very poor, so taking low-dose ICS whenever SABA is taken could reduce the risk of exacerbations</i></p>')]}

# ---------------- GINA: Track 1 / Track 2 steps ----------------
G_T1 = '<p><b>TRACK 1: PREFERRED CONTROLLER and RELIEVER</b></p><p>Using ICS-formoterol as the reliever* reduces the risk of exacerbations compared with using a SABA reliever, and is a simpler regimen</p><p><b>RELIEVER:</b> As-needed low-dose ICS-formoterol*</p>'
G_T2 = '<p><b>TRACK 2: Alternative CONTROLLER and RELIEVER</b></p><p>Before considering a regimen with SABA reliever, check if the patient is likely to adhere to daily controller treatment</p><p><b>RELIEVER:</b> As-needed ICS-SABA*, or as-needed SABA</p>'
G_OTHER = ('<p><i>Other controller options (limited indications, or less evidence for efficacy or safety – see text)</i></p>' +
           ul('Step 1–2: Low dose ICS whenever SABA taken*, or daily LTRA<sup>†</sup>, or add HDM SLIT', 'Step 3: Medium dose ICS, or add LTRA<sup>†</sup>, or add HDM SLIT',
              'Step 4: Add LAMA or add LTRA<sup>†</sup> or add HDM SLIT, or switch to high dose ICS-only',
              'Step 5: Add azithromycin (adults) or add LTRA<sup>†</sup>. As last resort consider adding low dose OCS but consider side-effects'))
FLOWS['p046-2.webp'] = {
    'flow': F('gp-gina-steps', 'GINA — Track 1 และ Track 2 (Steps 1–5)', 'ตามรูป GINA ในเล่ม · กดกล่องขั้นเพื่อดู reliever และ other controller options ของขั้นนั้น', 'p046-2.webp', [
        N('t1', 'start', '<b>TRACK 1:</b> PREFERRED CONTROLLER and RELIEVER', G_T1),
        N('a12', 'act', '<b>STEPS 1 – 2</b><br>As-needed-only low dose ICS-formoterol', G_T1),
        N('a3', 'act', '<b>STEP 3</b><br>Low dose maintenance ICS-formoterol', G_T1),
        N('a4', 'act', '<b>STEP 4</b><br>Medium dose maintenance ICS-formoterol', G_T1),
        N('a5', 'stop', '<b>STEP 5</b><br><small>Add-on LAMA · Refer for assessment of phenotype. Consider high dose maintenance ICS-formoterol, ± anti-IgE, anti-IL5/5R, anti-IL4Rα, anti-TSLP</small>', G_T1 + '<p>See GINA severe asthma guide</p>'),
        N('t2', 'start', '<b>TRACK 2:</b> Alternative CONTROLLER and RELIEVER', G_T2),
        N('b1', 'act', '<b>STEP 1</b><br>Take ICS whenever SABA taken*', G_T2 + '<p><i>Other controller options:</i> Low dose ICS whenever SABA taken*, or daily LTRA<sup>†</sup>, or add HDM SLIT</p>'),
        N('b2', 'act', '<b>STEP 2</b><br>Low dose maintenance ICS', G_T2 + '<p><i>Other controller options:</i> Low dose ICS whenever SABA taken*, or daily LTRA<sup>†</sup>, or add HDM SLIT</p>'),
        N('b3', 'act', '<b>STEP 3</b><br>Low dose maintenance ICS-LABA', G_T2 + '<p><i>Other controller options:</i> Medium dose ICS, or add LTRA<sup>†</sup>, or add HDM SLIT</p>'),
        N('b4', 'act', '<b>STEP 4</b><br>Medium/high dose maintenance ICS-LABA', G_T2 + '<p><i>Other controller options:</i> Add LAMA or add LTRA<sup>†</sup> or add HDM SLIT, or switch to high dose ICS-only</p>'),
        N('b5', 'stop', '<b>STEP 5</b><br><small>Add-on LAMA · Refer for assessment of phenotype. Consider high dose maintenance ICS-LABA, ± anti-IgE, anti-IL5/5R, anti-IL4Rα, anti-TSLP</small>', G_T2 + '<p><i>Other controller options:</i> Add azithromycin (adults) or add LTRA<sup>†</sup>. As last resort consider adding low dose OCS but consider side-effects</p><p>See GINA severe asthma guide</p>'),
    ], [E('t1', 'a12'), E('a12', 'a3'), E('a3', 'a4'), E('a4', 'a5'),
        E('t2', 'b1'), E('b1', 'b2'), E('b2', 'b3'), E('b3', 'b4'), E('b4', 'b5')]),
    'side': [('Track 1', G_T1), ('Track 2', G_T2), ('Other controller options', G_OTHER), ('Step 5', '<p>See GINA severe asthma guide</p>')]}

# ---------------- GOLD ABE assessment + initial treatment ----------------
GOLD_GR = ('<table class="gpmini"><tr><th>GRADE</th><th>FEV1 (% predicted)</th></tr>' +
           ''.join('<tr><td>%s</td><td>%s</td></tr>' % x for x in [('GOLD 1', '≥ 80'), ('GOLD 2', '50-79'), ('GOLD 3', '30-49'), ('GOLD 4', '&lt; 30')]) + '</table>')
FLOWS['p049-1.webp'] = {
    'flow': F('gp-gold-abe', 'GOLD ABE Assessment Tool (Figure 2.10)', 'ตามรูป GOLD ในเล่ม · ต่อด้วย Initial Pharmacological Treatment (Figure 3.7) ด้านล่าง', 'p049-1.webp', [
        N('a', 'start', 'Spirometrically confirmed diagnosis'),
        N('a2', 'dx', 'Post-bronchodilator FEV1/FVC &lt; 0.7'),
        N('b', 'act', 'Assessment of airflow obstruction', GOLD_GR),
        N('b2', 'dx', '<small>GOLD 1 ≥ 80 · GOLD 2 50-79 · GOLD 3 30-49 · GOLD 4 &lt; 30 (FEV1 % predicted)</small>', GOLD_GR),
        N('c', 'act', 'Assessment of symptoms/risk of exacerbations'),
        N('q', 'q', '<b>EXACERBATION HISTORY</b> (PER YEAR)'),
        N('e', 'stop', '<b>E</b>', '<p>≥ 2 moderate exacerbations or ≥ 1 leading to hospitalization · ในรูป กล่อง E กว้างคลุมทั้งสองช่องของ SYMPTOMS</p>'),
        N('s', 'q', '<b>SYMPTOMS</b>'),
        N('ga', 'dx', '<b>A</b>'), N('gb', 'dx', '<b>B</b>'),
    ], [E('a', 'a2'), E('a2', 'b'), E('b', 'b2'), E('b2', 'c'), E('c', 'q'), E('q', 'e', '≥ 2 moderate or ≥ 1 leading to hospitalization'),
        E('q', 's', '0 or 1 moderate (not leading to hospitalization)'), E('s', 'ga', 'mMRC 0-1 CAT < 10'), E('s', 'gb', 'mMRC ≥ 2 CAT ≥ 10')]),
    'side': [('GRADE · FEV1 (% predicted)', GOLD_GR)]}
GOLD_NOTE = ('<p>*Single inhaler therapy may be more convenient and effective than multiple inhalers; single inhalers improve adherence to treatment</p>'
             '<p>Exacerbations refers to the number of exacerbations per year; eos: blood eosinophil count in cells per microliter; mMRC: modified Medical Research Council dyspnea questionnaire; CAT™: COPD Assessment Test™.</p>')
FLOWS['p049-2.webp'] = {
    'flow': F('gp-gold-tx', 'GOLD Initial Pharmacological Treatment (Figure 3.7)', 'ตามรูป GOLD ในเล่ม', 'p049-2.webp', [
        N('q', 'q', 'Exacerbations (per year)'),
        N('ge', 'dx', '<b>GROUP E</b>'),
        N('te', 'stop', '<b>LABA + LAMA*</b><br><small><i>consider LABA+LAMA+ICS* if blood eos ≥ 300</i></small>', GOLD_NOTE),
        N('s', 'q', 'Symptoms'),
        N('ga', 'dx', '<b>GROUP A</b>'), N('ta', 'act', '<b>A bronchodilator</b>'),
        N('gb', 'dx', '<b>GROUP B</b>'), N('tb', 'act', '<b>LABA + LAMA*</b>', GOLD_NOTE),
    ], [E('q', 'ge', '≥ 2 moderate exacerbations or ≥ 1 leading to hospitalization'), E('ge', 'te'),
        E('q', 's', '0 or 1 moderate exacerbations (not leading to hospital admission)'), E('s', 'ga', 'mMRC 0-1, CAT < 10'), E('ga', 'ta'),
        E('s', 'gb', 'mMRC ≥ 2, CAT ≥ 10'), E('gb', 'tb')]),
    'side': [('หมายเหตุใต้รูป', GOLD_NOTE)]}

# ---------------- กราฟ insulin (ไม่ใช่ flow → กราฟกดดูได้) ----------------
INSULIN_CHART = {
    'id': 'gp-insulin', 'img': 'p035-1.webp', 'title': 'Pharmacokinetics of insulin preparations (FIGURE 2.3-1)',
    'caption': ('<b>FIGURE 2.3-1. Pharmacokinetics of insulin preparations.</b> Short acting (aspart, lispro, glulisine): onset in 5–20 minutes, peak in 0.5–3 hours, duration 3–8 hours. '
                'Regular: onset in 30 minutes, peak in 2–4 hours, duration 5–8 hours. NPH: onset in 2–4 hours, peak in 6–10 hours, duration 18–28 hours. '
                'Long acting (detemir, glargine): onset in 2 hours, peak none, duration 20–24 hours.'),
    # เส้นโค้งถอดจากสีของเส้นในรูป (tools/gp/flows.py → digitize ใน extract.py) · info = ข้อความใต้รูปของชนิดนั้น
    'series': [
        {'k': 'rapid', 'n': 'Aspart, lispro, glulisine', 'c': '#D62828', 'info': 'Short acting (aspart, lispro, glulisine): onset in 5–20 minutes, peak in 0.5–3 hours, duration 3–8 hours.'},
        {'k': 'reg', 'n': 'Regular', 'c': '#1E9BD7', 'info': 'Regular: onset in 30 minutes, peak in 2–4 hours, duration 5–8 hours.'},
        {'k': 'nph', 'n': 'NPH', 'c': '#555555', 'info': 'NPH: onset in 2–4 hours, peak in 6–10 hours, duration 18–28 hours.'},
        {'k': 'det', 'n': 'Detemir', 'c': '#D9BF8C', 'info': 'Long acting (detemir, glargine): onset in 2 hours, peak none, duration 20–24 hours.'},
        {'k': 'gla', 'n': 'Glargine', 'c': '#1A9641', 'info': 'Long acting (detemir, glargine): onset in 2 hours, peak none, duration 20–24 hours.'},
    ]}

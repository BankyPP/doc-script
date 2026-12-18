import json
Q=[];SRC='Unit 2.3.13 Musculoskeletal & connective tissue · ';T0='2.3.13 Musculoskeletal & connective tissue'
def q(stem,opts,ans,interp,why,wrong,trap,summ,mnem,guide,var,src,tags=(),op='ความมั่นใจสูง'):
    assert len(opts)==5 and len(wrong)==4 and ans not in wrong,stem[:40]
    Q.append(dict(stem=stem,opts=opts,ans=ans,interp=interp,why=why,wrong=wrong,trap=trap,summary=summ,opinion=f'เห็นด้วยกับคำตอบ {ans} {op}',mnemonic=f"<b>'{mnem}'</b>",guide=guide,variants=var,src=SRC+src,tags=[T0,*tags]))
def out(p):
    s=json.dumps(Q,ensure_ascii=False)
    import re
    for x in Q:
        t=json.dumps(x,ensure_ascii=False)
        for m in re.findall(r'<(?!/?(?:b|i|table|tr|th|td|sub|sup)>)[^>]{0,12}',t):print('!! <',m)
        for w in ['ถ้าโจทย์','ผู้ป่วยรายนี้','ผู้ป่วยนี้','คนนี้','รายเดียวกัน','นอกสไลด์','ดูข้อ']:
            if w in t:print('!!',w,x['stem'][:40])
        for o in x['opts']:
            if '<' in o or '&' in o:print('!! html opt',o)
    json.dump(Q,open(p,'w'),ensure_ascii=False)

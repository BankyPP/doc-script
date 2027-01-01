import sys,re
sys.path.insert(0,'/home/claude/doc-script/bank/nl/unit_src/tools');import nl
B=nl.B;T=B.TX
code=sys.argv[1];a,b=int(sys.argv[2]),int(sys.argv[3]);lim=int(sys.argv[4]) if len(sys.argv)>4 else 28500
out='';
for f,qs in nl.base(code).items():
  for q in qs:
    if not a<=q['n']<=b:continue
    C,O,M,V=nl.need(q)
    if C<=0 and C>=-711 and O<=0 and M<=0 and V<=0:continue
    ql=re.split(r'(?<=[.!?]) ',T(q['stem']))[-1]
    ql=re.sub(r'(Which of the following|is the most|most appropriate|next step in|most likely)','',ql).strip()[:50]
    s=f"\n#{q['n']}"+(f' C{C}' if C>-15 or C<-711 else '')+(f' O{O}' if O>0 else '')+(f' M{M}' if M>0 else '')+(f' V{V}' if V>0 else '')+f' | {ql}\n'
    s+='I: '+T(q['interp'])[:(190 if C>20 else 130)]+'\n'
    if C<=20 and C>=-711:s+='* '+T(q['opts'][q['ans']])[:80]+'\n'
    for j,o in enumerate(q['opts']):
      if C<=20:break
      k='ABCDE'[j]
      if j==q['ans']:s+='*'+k+' '+T(o)[:80]+'\n'
      else:
        w=T(q['wrong'][k]);p=re.split(r'(?:· |— )?จะถูกถ้า',w)
        s+=k+' '+T(o)[:80]+' | '+p[0][:62]+'\n'
    if C<-711:s+=f'LONG {-711-C}\n'+'Y: '+T(q['why'])+'\n'
    elif C>20:
      w=T(q['why']);s+='Y: '+w[:170]+(' … '+w[-70:] if len(w)>250 else '')+'\ns: '+' / '.join(T(x)[:65] for x in q['summary'])+'\n'
    if M>0:s+='M: '+T(q['mnemonic'])+'\n'
    if V>0:s+='V: '+' ¦ '.join(f'{j}:'+T(x) for j,x in enumerate(q['variants']))+'\n'
    if 0<O<165:s+='O: '+T(q['opinion'])[-90:]+'\n'
    if len((out+s).encode())>lim:print(out);print('STOP ก่อน',q['n']);sys.exit()
    out+=s
print(out);print('END')

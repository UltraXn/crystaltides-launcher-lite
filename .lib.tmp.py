import re
def ed(p,subs):
    s=open(p,encoding='utf8',newline='').read(); crlf='\r\n' in s; s=s.replace('\r\n','\n')
    for x in subs:
        a,b=x[0],x[1]; want=x[2] if len(x)>2 else 1
        if isinstance(a,re.Pattern): s,n=a.subn(b,s)
        else: n=s.count(a); s=s.replace(a,b)
        if n!=want: print('COUNT',n,'!=',want,p,repr(str(a)[:80]))
    open(p,'w',encoding='utf8',newline='').write(s.replace('\n','\r\n') if crlf else s)

def css(rules, append=''):
    p='src/index.css'; t=open(p,encoding='utf8',newline='').read(); crlf='\r\n' in t; t=t.replace('\r\n','\n')
    for sel,body in rules.items():
        pat=re.compile(r'^'+re.escape(sel)+r' \{\n.*?^\}\n(\n?)',re.S|re.M)
        new='' if body is None else sel+' {\n'+''.join('  '+l.strip()+';\n' for l in body.split(';') if l.strip())+'}\n'
        t,n=pat.subn(lambda m:new+(m.group(1) if new else ''),t,count=1)
        if n!=1: print('CSS MISS',sel)
    t=t.rstrip('\n')+'\n'+append
    open(p,'w',encoding='utf8',newline='').write(t.replace('\n','\r\n') if crlf else t)
def i18n(pairs):
    pass

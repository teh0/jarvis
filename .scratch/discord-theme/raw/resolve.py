import re,colorsys,sys,json
def parse(fn):
    d={}
    for line in open(fn):
        m=re.match(r'\s*(--[\w-]+):(.*);\s*$',line)
        if m: d[m.group(1)]=m.group(2).strip()
    return d
root={}
for i in range(1,5): root.update(parse(f'blocks/root-{i}.css'))
root.update(parse('blocks/visual-refresh-1.css'))
def subvars(v,env,depth=0):
    if depth>30: return v
    def rep(m):
        inner=m.group(1)
        # split name, fallback
        parts=inner.split(',',1)
        name=parts[0].strip()
        if name in env: return subvars(env[name],env,depth+1)
        if len(parts)>1: return subvars(parts[1].strip(),env,depth+1)
        return 'UNDEF('+name+')'
    prev=None
    while prev!=v:
        prev=v
        v=re.sub(r'var\(([^()]*(?:\([^()]*\)[^()]*)*)\)',rep,v)
    return v
def evalcalc(v,sat=1.0):
    v=v.replace('calc(1*','calc(1 *')
    def rep(m):
        e=m.group(1).replace('%','')
        try: return str(eval(e))+'%'
        except: return m.group(0)
    prev=None
    while prev!=v:
        prev=v; v=re.sub(r'calc\(([^()]*)\)',rep,v)
    return v
def tohex(v):
    m=re.fullmatch(r'hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*/\s*([\d.]+)\)',v.strip())
    if not m: return v
    h,s,l,a=map(float,m.groups())
    r,g,b=colorsys.hls_to_rgb(h/360,l/100,min(s,100)/100)
    hx='#%02x%02x%02x'%(round(r*255),round(g*255),round(b*255))
    return hx if a>=0.999 else f'{hx} @{a:.3f}'
def resolve(name,theme_env):
    env=dict(root); env.update(theme_env)
    return tohex(evalcalc(subvars(env[name],env)))
if __name__=='__main__':
    themes=['light','dark','darker','midnight']
    T={t:parse(f'blocks/theme-{t}-1.css') for t in themes}
    keys=sorted(set().union(*[T[t].keys() for t in themes]))
    out={}
    for k in keys:
        out[k]={t:(T[t].get(k,''), resolve(k,T[t]) if k in T[t] else '') for t in themes}
    json.dump(out,open('resolved.json','w'),indent=1)
    pat=sys.argv[1] if len(sys.argv)>1 else '.'
    for k in keys:
        if re.search(pat,k):
            print(k.ljust(42),' | '.join((out[k][t][1]+' ('+re.sub(r'^var\(--|\)$','',out[k][t][0])[:22]+')').ljust(36) for t in themes))

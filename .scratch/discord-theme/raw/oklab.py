import colorsys,math
def hx(h):h=h.lstrip('#');return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
def tohex(c):return '#'+''.join('%02x'%max(0,min(255,round(x*255))) for x in c)
def lin(x):return x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4
def delin(x):return 12.92*x if x<=0.0031308 else 1.055*x**(1/2.4)-0.055
def to_oklab(c):
    r,g,b=map(lin,c)
    l=0.4122214708*r+0.5363325363*g+0.0514459929*b; m=0.2119034982*r+0.6806995451*g+0.1073969566*b; s=0.0883024619*r+0.2817188376*g+0.6299787005*b
    l,m,s=[x**(1/3) for x in (l,m,s)]
    return (0.2104542553*l+0.7936177850*m-0.0040720468*s,1.9779984951*l-2.4285922050*m+0.4505937099*s,0.0259040371*l+0.7827717662*m-0.8086757660*s)
def from_oklab(L):
    L_,a,b=L
    l=(L_+0.3963377774*a+0.2158037573*b)**3; m=(L_-0.1055613458*a-0.0638541728*b)**3; s=(L_-0.0894841775*a-1.2914855480*b)**3
    return tuple(delin(x) for x in (4.0767416621*l-3.3077115913*m+0.2309699292*s,-1.2684380046*l+2.6097574011*m-0.3413193965*s,-0.0041960863*l-0.7034186105*m+1.7076147010*s))
def mix(c1,p1,c2,p2):
    # CSS color-mix normalisation when sum>100
    t=p1+p2; p1,p2=p1/t,p2/t
    a,b=to_oklab(hx(c1)),to_oklab(hx(c2))
    return tohex(from_oklab(tuple(a[i]*p1+b[i]*p2 for i in range(3))))
def over(fg,alpha,bg):
    f,b=hx(fg),hx(bg); return tohex(tuple(f[i]*alpha+b[i]*(1-alpha) for i in range(3)))
def lum(h):
    r,g,b=map(lin,hx(h)); return 0.2126*r+0.7152*g+0.0722*b
def hsl_set(h,s=None,l=None):
    r,g,b=hx(h); H,L,S=colorsys.rgb_to_hls(r,g,b)
    if s is not None:S=s
    if l is not None:L=l
    return tohex(colorsys.hls_to_rgb(H,L,S)),H*360

import json, re
faces = json.loads(json.load(open('faces.json')))
HAT = '''<g class="hat"><path d="M21 13.5 Q22 3 40 2.4 Q58 3 59 13.5 Z" class="tweed"/><path d="M24 9.5 Q40 6.6 56 9.5 M27 5.6 Q40 3.6 53 5.6" class="tweedline"/>
  <path d="M19 13.5 Q30 11.6 40 12 Q50 11.6 61 13.5 Q62 16 58 15.6 Q40 14.4 22 15.6 Q18 16 19 13.5 Z" class="brim"/>
  <path d="M38 2.6 q2 -2.4 4 0" class="bow"/></g>'''
PIPE = '''<g class="pipe"><path d="M37.6 36.4 Q30 40.6 22 41" class="stem"/><path d="M14.6 37.4 h7.6 v5 q0 3.8 -3.8 3.8 q-3.8 0 -3.8 -3.8 z" class="bowl"/><path d="M15.2 38.6 h6.4" class="ash"/>
  <g class="puff"><circle cx="18" cy="33.4" r="1.6"/><circle cx="16.4" cy="28.6" r="2.1"/><circle cx="18.6" cy="23.6" r="2.6"/></g></g>'''
AVIATOR = '''<g class="aviator"><path d="M20.4 18 Q20 4.6 40 4 Q60 4.6 59.6 18 Q56 12.4 40 12 Q24 12.4 20.4 18 Z" class="leather"/><path d="M40 4.2 V12" class="seam"/>
  <path d="M19.4 15 q-2.6 6 0 12 l2.2 -1 q-1.6 -5 0 -10 z M60.6 15 q2.6 6 0 12 l-2.2 -1 q1.6 -5 0 -10 z" class="flap"/>
  <path d="M22 13.6 H58" class="strap"/><circle cx="33" cy="13.6" r="4" class="goggle"/><circle cx="47" cy="13.6" r="4" class="goggle"/>
  <circle cx="33" cy="13.6" r="2.7" class="glassg"/><circle cx="47" cy="13.6" r="2.7" class="glassg"/><path d="M31.6 12.4 l1.2 -1 M45.6 12.4 l1.2 -1" class="glint"/></g>'''
WEARS = {6: (HAT, PIPE), 9: (AVIATOR,)}
def head(i, x=20, y=10, s=40):
    svg = faces[i].replace('<svg ', f'<svg x="{x}" y="{y}" ', 1)
    svg = re.sub(r'width="\d+"', f'width="{s}"', svg, count=1)
    svg = re.sub(r'height="\d+"', f'height="{s}"', svg, count=1)
    on = WEARS.get(i)
    return svg + ''.join(on) if on else svg
L = 'class="ln"'
VB = 'viewBox="0 -6 84 62"'
G = '<path class="gr" d="M8 50.5 H74"/>'
def arm(cls, d, ox, oy):
    return f'<g class="{cls}" style="transform-origin:{ox}px {oy}px"><path {L} d="{d}"/></g>'

def idle(i):
    return f'''<svg {VB} class="fig s-idle">{G}<ellipse class="shadow" cx="40" cy="50.5" rx="16" ry="1.6"/>
  <g class="body">{arm('aL','M21 34 Q14 39 13 46',21,34)}{arm('aR','M59 34 Q66 39 67 46',59,34)}<g class="tilt">{head(i)}</g></g></svg>'''

def ride(i):
    return f'''<svg {VB} class="fig s-work w-ride"><ellipse class="shadow" cx="40" cy="54" rx="22" ry="1.4"/>
  <g class="speed"><path d="M60 8 H74 M66 20 H82 M58 40 H70 M70 30 H84 M62 48 H76"/></g>
  <g class="stars"><circle cx="78" cy="14" r=".9"/><circle cx="70" cy="44" r=".7"/><circle cx="82" cy="36" r=".8"/></g>
  <g class="flight">
    <g class="exhaust"><path d="M8 48.6 Q-2 50.6 -6 51 Q-2 51.4 8 53.4 Z" class="flameout"/><path d="M8 49.6 Q2 50.8 -1 51 Q2 51.2 8 52.4 Z" class="flamein"/></g>
    <path d="M8 46.6 H62 Q76 47.4 80 51 Q76 54.6 62 55.4 H8 Z" class="rocketbody"/><path d="M8 46.6 L2 43 V59 L8 55.4 Z" class="rfin"/><path d="M60 46.8 V55.2" class="rband"/><circle cx="68" cy="51" r="1.8" class="rwin"/>
    <path {L} d="M21 36 Q16 44 24 47.4"/>
    <g class="body">{head(i)}</g>
    {arm('yee','M59 34 Q66 26 64 16',59,34)}
  </g></svg>'''

def work(i, kind):
    if kind == 'ride': return ride(i)
    props = {
      'res': f'''<g class="book"><path d="M40 37 Q33 34.6 24.5 36 V50 Q33 48.6 40 50.5 Z" class="page"/><path d="M40 37 Q47 34.6 55.5 36 V50 Q47 48.6 40 50.5 Z" class="page"/>
          <path d="M27.5 39.5 h9 M27.5 42.5 h8 M27.5 45.5 h9 M43.5 39.5 h9 M43.5 42.5 h7 M43.5 45.5 h9" class="ptxt"/>
          <path d="M40 37 Q47 34.6 55.5 36 V50 Q47 48.6 40 50.5 Z" class="page flip"/></g>
        <path {L} d="M21 37 Q19 44 25 47"/>
        <path class="ln loupearm" d="M59 36 Q60 44 50 43"/>
        <g class="loupe"><path d="M3 3 L7 7" class="handle"/><circle r="4.4" class="lensring"/><circle r="3.4" class="lensglass"/></g>
        <g class="idea"><circle cx="66" cy="8" r="3.4" class="bulb"/><path d="M64.8 11.6 h2.4" class="bulbbase"/></g>''',
      'plan': f'''<g class="easel"><path d="M66 42 L63 50.5 M76 42 L79 50.5" class="leg"/><rect x="60" y="14" width="22" height="28" rx="1.5" class="slate"/>
          <path d="M63 22 h6" class="step st1"/><path d="M68 29 h6" class="step st2"/><path d="M73 36 h6" class="step st3"/></g>
        <path {L} d="M21 36 Q15 41 16 47"/>
        <path class="ln markarm" d="M59 34 Q64 30 63 22"/>
        <g class="marker"><path d="M0 0 L3 -3" class="mk"/></g>''',
      'build': f'''<g class="wall"><rect x="62" y="44" width="14" height="6.4" rx="1" class="brick"/><rect x="62" y="37.4" width="14" height="6.4" rx="1" class="brick b2"/><rect x="62" y="30.8" width="14" height="6.4" rx="1" class="brick b3"/></g>
        <path {L} d="M21 36 Q15 41 16 47"/>
        <g class="hammer" style="transform-origin:59px 35px"><path class="ln" d="M59 35 Q64 31 68 30"/><path d="M68 30 L74 22" class="hhandle"/><rect x="70.5" y="17.5" width="9" height="5" rx="1" transform="rotate(-36 75 20)" class="hhead"/></g>
        <g class="sparks"><path d="M66 28 l-3 -3 M70 27 l0 -4 M74 28 l3 -3"/></g>''',
      'inv': f'''<text x="62" y="10" class="bang">!</text>
        {arm('chin','M21 36 Q16 42 24 44',21,36)}{arm('rest','M59 36 Q66 40 65 46',59,36)}''',
      'found': f'''<g class="stack"><rect x="63" y="44" width="12" height="6.4" rx="1" class="block"/><rect x="63" y="37.4" width="12" height="6.4" rx="1" class="block k2"/></g>
        <path {L} d="M21 36 Q15 41 16 47"/>
        <path class="ln liftarm" d="M59 35 Q64 28 66 24"/>
        <g class="carry"><rect x="-6" y="-3.2" width="12" height="6.4" rx="1" class="block"/></g>
        <g class="pat"><path d="M66 32 l2 -2"/></g>''',
      'rel': f'''<g class="count"><text x="66" y="8" class="n3">3</text><text x="66" y="8" class="n2">2</text><text x="66" y="8" class="n1">1</text></g>
        <g class="trail"><path d="M71 46 V-6" class="trailline"/></g>
        <g class="pad"><path d="M62 50.5 h18" class="padline"/><path d="M64 50.5 l2 -3 h10 l2 3" class="padbase"/></g>
        <g class="rocket"><path d="M71 30 Q74 34 74 40 V45 H68 V40 Q68 34 71 30 Z" class="rocketbody"/><circle cx="71" cy="37.4" r="1.4" class="rwin"/><path d="M68 42 l-2.4 3.4 h2.4 Z M74 42 l2.4 3.4 h-2.4 Z" class="rfin"/>
          <path d="M69 45.4 Q71 51 73 45.4 Z" class="flame"/></g>
        <g class="smoke"><circle cx="66" cy="49" r="2.4"/><circle cx="76" cy="49" r="2.4"/><circle cx="71" cy="50" r="2.8"/></g>
        <path d="M71 -2 l1 2.4 l2.4 .6 l-2.4 .6 l-1 2.4 l-1 -2.4 l-2.4 -.6 l2.4 -.6 z" class="star"/>
        <g class="lever"><rect x="6" y="46" width="12" height="4.6" rx="1.2" class="leverbase"/><g class="stick" style="transform-origin:12px 47px"><path d="M12 47 L8 37" class="leverstick"/><circle cx="8" cy="37" r="2" class="leverknob"/></g></g>
        <path class="ln pullarm" d="M21 36 Q14 34 8.4 37.6"/>
        <path class="ln visor" d="M59 36 Q66 40 65 46"/>''',
      'impl': f'''<ellipse cx="40" cy="33" rx="13" ry="5" class="screenlight"/>
        {arm('tA','M21 36 Q19 43 25 46',21,36)}{arm('tB','M59 36 Q61 43 55 46',59,36)}
        <path d="M23.5 34.5 H56.5 L55 50 H25 Z" class="lid"/><path d="M20 50 H60" class="base"/>
        <path d="M37 40 l2.2 1.6 l-2.2 1.6 M40.6 44 h3" class="mark"/>
        <g class="glyphs"><text x="62" y="24">{{}}</text><text x="10" y="22">;</text><text x="64" y="12">&lt;/&gt;</text><text x="8" y="8">=&gt;</text></g>''',
      'rev': f'''<g class="spy" style="transform-origin:45.8px 28.3px"><g transform="translate(45.8 28.3) rotate(-24)">
          <rect x="-1" y="-2.6" width="7" height="5.2" rx="1" class="seg s1"/>
          <rect x="5.5" y="-3.3" width="7.5" height="6.6" rx="1" class="seg s2"/>
          <rect x="12.5" y="-4.1" width="8.5" height="8.2" rx="1" class="seg s3"/>
          <path d="M5.5 -3.3 v6.6 M12.5 -4.1 v8.2" class="band"/>
          <path d="M21 -4.6 L25 -6.2 V6.2 L21 4.6 Z" class="hood"/></g>
          <circle cx="45.8" cy="28.3" r="3.4" class="eyepiece"/>
          <circle cx="70.5" cy="17.4" r="8.2" class="lens"/><circle cx="70.5" cy="17.4" r="6.6" class="glass"/>
          <g class="eye"><circle cx="70.5" cy="17.4" r="4" class="eyeglow"/><circle cx="70.5" cy="17.4" r="3.1" class="eyedot"/></g>
          <path d="M66.6 13.8 a5.4 5.4 0 0 1 4 -2" class="shine"/></g>
        <path {L} d="M59 36 Q65 33 58 24"/>{arm('hip','M21 36 Q14 40 17 46',21,36)}
        <path class="tick" d="M8 10 l3.5 3.5 l7 -8"/>''',
      'demo': f'''<g class="board"><rect x="25" y="33" width="26" height="17" rx="2" class="mat"/>
          <rect x="28" y="35.6" width="3.2" height="3.2" rx=".6" class="box"/><path d="M33.5 37.2 h14" class="txt"/>
          <rect x="28" y="40.4" width="3.2" height="3.2" rx=".6" class="box"/><path d="M33.5 42 h11" class="txt"/>
          <rect x="28" y="45.2" width="3.2" height="3.2" rx=".6" class="box"/><path d="M33.5 46.8 h13" class="txt"/>
          <path d="M28.5 37.3 l1.1 1.1 l2.3 -2.6" class="chk c1"/><path d="M28.5 42.1 l1.1 1.1 l2.3 -2.6" class="chk c2"/><path d="M28.5 46.9 l1.1 1.1 l2.3 -2.6" class="chk c3"/></g>
        <path {L} d="M21 37 Q20 44 26 47"/>
        <path class="ln penarm" d="M59 36 Q64 42 62 47"/>
        <g class="pen"><path d="M0 0 L5 -5" class="pencil"/><path d="M0 0 l1 -2.2 l1.2 1.2 z" class="nib"/></g>''',
    }
    return f'''<svg {VB} class="fig s-work w-{kind}">{G}<ellipse class="shadow" cx="40" cy="50.5" rx="16" ry="1.6"/>
  <g class="body">{head(i)}</g>{props[kind]}</svg>'''

def done(i):
    conf = ''.join(f'<rect class="cf" style="--dx:{dx}px;--dy:{dy}px;--r:{r}deg;--d:{d}s" x="38" y="18" width="3" height="3" rx=".6" fill="{c}"/>'
                   for dx, dy, r, d, c in [(-26,-20,220,0,'#7ecb94'),(24,-24,-200,.05,'#7ad3e8'),(-32,-4,300,.1,'#e8c46a'),(30,-8,-260,.08,'#e8a3c4'),(-14,-28,180,.12,'#c39ee8'),(14,-30,-160,.03,'#7ecb94')])
    return f'''<svg {VB} class="fig s-done">{G}<ellipse class="shadow" cx="40" cy="50.5" rx="16" ry="1.6"/>
  <g class="jump"><g class="body">{head(i)}{arm('uL','M21 32 Q12 26 11 16',21,32)}{arm('uR','M59 32 Q68 26 69 16',59,32)}</g></g>
  <g class="confetti">{conf}</g><path class="ok" d="M62 6 l3.5 3.5 l7 -8"/></svg>'''

def fail(i):
    return f'''<svg {VB} class="fig s-fail">{G}<ellipse class="shadow" cx="40" cy="50.5" rx="16" ry="1.6"/>
  <g class="drop"><g class="body">{arm('fL','M21 36 Q16 44 17 50',21,36)}{arm('fR','M59 36 Q64 44 63 50',59,36)}<g class="slump">{head(i)}</g></g></g>
  <g class="xm"><circle cx="70" cy="6" r="8" class="xbg"/><path d="M66.6 2.6 L73.4 9.4 M73.4 2.6 L66.6 9.4" class="xx"/></g>
  <g class="puffs"><circle cx="24" cy="50" r="2"/><circle cx="56" cy="50" r="2"/></g></svg>'''

CSS = r'''
body{margin:0;background:#2c2d32;font:14px Figtree,system-ui,sans-serif;color:#f3f3f4;padding:32px}
h1{font-size:18px;font-weight:600;margin:0 0 6px}p.note{color:#abacb2;margin:0 0 24px;max-width:760px}
.fig{width:126px;height:93px;overflow:visible}
.fig *{transform-box:view-box}
.ln{fill:none;stroke:#c9cad0;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.gr{stroke:#ffffff1c;stroke-width:1.5}.shadow{fill:#000;opacity:.25;transform-origin:40px 50.5px}
.grid{display:grid;grid-template-columns:130px repeat(4,146px);gap:16px 18px;align-items:end}
.grid .h{color:#abacb2;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em}.grid .name{font-weight:500;align-self:center}
.body{transform-origin:40px 50px}

/* IDLE — breathing with squash and stretch, arms lagging behind, a look around and a little weight shift now and then */
.s-idle .body{animation:idleBody 5.2s ease-in-out infinite}
@keyframes idleBody{0%,100%{transform:scale(1,1)}12%{transform:scale(1.025,.97)}26%{transform:scale(.985,1.02)}40%{transform:scale(1,1)}
  52%{transform:translateX(-1.2px) scale(1.01,.99)}60%{transform:translateX(-1.2px) scale(.99,1.012)}72%{transform:translateX(0)}
  80%{transform:translateY(-2.5px) scale(.97,1.04);animation-timing-function:cubic-bezier(.5,0,1,.5)}86%{transform:translateY(0) scale(1.05,.95)}92%{transform:scale(.99,1.01)}}
.s-idle .tilt{transform-origin:40px 50px;animation:idleTilt 5.2s ease-in-out infinite}
@keyframes idleTilt{0%,40%,100%{transform:rotate(0)}48%,58%{transform:rotate(-5deg)}64%{transform:rotate(-5deg)}70%,76%{transform:rotate(3deg)}}
.s-idle .aL{animation:idleL 5.2s ease-in-out infinite .12s}.s-idle .aR{animation:idleR 5.2s ease-in-out infinite .2s}
@keyframes idleL{0%,100%{transform:rotate(0)}14%{transform:rotate(7deg)}30%{transform:rotate(-3deg)}52%{transform:rotate(10deg)}80%{transform:rotate(-14deg)}88%{transform:rotate(6deg)}}
@keyframes idleR{0%,100%{transform:rotate(0)}14%{transform:rotate(-7deg)}30%{transform:rotate(3deg)}52%{transform:rotate(-4deg)}80%{transform:rotate(14deg)}88%{transform:rotate(-6deg)}}
.s-idle .shadow{animation:shadowIdle 5.2s ease-in-out infinite}@keyframes shadowIdle{0%,76%,92%,100%{transform:scale(1)}80%{transform:scale(.8);opacity:.15}86%{transform:scale(1.08)}}

/* WORK — the implementer behind his laptop, its lid up to two thirds of his face, eyes over it: he types in bursts,
   leaning in, the screen's light flickering on his face, pauses to read, then types again */
.w-impl .body{animation:implBody 4s ease-in-out infinite}
@keyframes implBody{0%,100%{transform:translateY(0)}8%,46%{transform:translateY(.8px) rotate(1deg)}52%,70%{transform:translateY(-1px) rotate(-1.5deg)}76%,94%{transform:translateY(.8px) rotate(.8deg)}}
.w-impl .tA{animation:typeA 4s linear infinite}.w-impl .tB{animation:typeB 4s linear infinite}
@keyframes typeA{0%,4%,10%,16%,22%,28%,34%,40%,46%,76%,82%,88%,94%,100%{transform:rotate(0)}7%,19%,31%,43%,79%,91%{transform:rotate(-9deg)}13%,25%,37%,85%{transform:rotate(4deg)}52%,70%{transform:rotate(14deg)}}
@keyframes typeB{0%,6%,12%,18%,24%,30%,36%,42%,46%,76%,82%,88%,94%,100%{transform:rotate(0)}9%,21%,33%,80%,92%{transform:rotate(9deg)}15%,27%,39%,86%{transform:rotate(-4deg)}52%,70%{transform:rotate(-6deg)}}
.lid{fill:#3b3c43;stroke:#8a8c94;stroke-width:1;stroke-linejoin:round}.base{stroke:#8a8c94;stroke-width:2;stroke-linecap:round}
.mark{fill:none;stroke:#c9cad0;stroke-width:.9;stroke-linecap:round;stroke-linejoin:round;opacity:.85}
.screenlight{fill:#7ad3e8;opacity:.0;filter:blur(3px);animation:light 4s steps(1) infinite}
@keyframes light{0%{opacity:.28}8%{opacity:.2}14%{opacity:.32}22%{opacity:.22}30%{opacity:.3}46%{opacity:.36}70%{opacity:.26}80%{opacity:.32}90%{opacity:.22}}
.w-impl .glyphs text{fill:#7ad3e8;font:600 7px ui-monospace,monospace;opacity:0;animation:glyph 4s cubic-bezier(.2,.8,.3,1) infinite}
.w-impl .glyphs text:nth-child(2){animation-delay:.9s}.w-impl .glyphs text:nth-child(3){animation-delay:2.9s}.w-impl .glyphs text:nth-child(4){animation-delay:3.3s}
@keyframes glyph{0%{opacity:0;transform:translateY(6px) scale(.6)}6%{opacity:1;transform:translateY(0) scale(1.15)}10%{transform:scale(1)}28%{opacity:0;transform:translateY(-10px)}100%{opacity:0}}

/* WORK — the reviewer sweeps with his spyglass in stops, the eye darting, widening on a find, then a tick */
.w-rev .body{animation:revBody 4.8s ease-in-out infinite}
@keyframes revBody{0%,100%{transform:rotate(0)}20%,34%{transform:rotate(-3deg)}48%,60%{transform:rotate(2deg)}70%{transform:rotate(-1deg) translateY(-1px)}74%{transform:rotate(0) translateY(.6px)}}
/* the spyglass turns round his eye, never leaving it */
.w-rev .spy{animation:sweep 4.8s cubic-bezier(.6,0,.3,1) infinite}
@keyframes sweep{0%,10%,100%{transform:rotate(0)}20%,32%{transform:rotate(-9deg)}44%,58%{transform:rotate(6deg)}66%{transform:rotate(-2deg)}72%{transform:rotate(1deg)}}
.tube{fill:#8a7a5c;stroke:#5e5240;stroke-width:1;stroke-linejoin:round}.ring{stroke:#5e5240;stroke-width:1}
.eyepiece{fill:#5e5240;stroke:#3e3628;stroke-width:1}
.seg{fill:#a48e5c;stroke:#5e5240;stroke-width:.8}.s1{fill:#8a7a5c}.s3{fill:#b9a26b}.band{stroke:#5e5240;stroke-width:1}.hood{fill:#c9b27a;stroke:#5e5240;stroke-width:.8;stroke-linejoin:round}
.lens{fill:#c9b27a;stroke:#5e5240;stroke-width:.8}.glass{fill:#141416}.shine{fill:none;stroke:#ffffff55;stroke-width:1;stroke-linecap:round}
/* the same eye as his own, only bigger: the logo's off-white dot with the halo of his colour */
.eyeglow{fill:#e8a3c4;opacity:.55;filter:blur(1.6px)}.eyedot{fill:#f3f3f1}
.w-rev .eye{transform-origin:70.5px 17.4px;animation:dart 4.8s steps(1) infinite, eyeblink 4.8s ease-in-out infinite}
@keyframes dart{0%{translate:0 0}14%{translate:-2px 1px}24%{translate:1.5px -1px}36%{translate:-1px -1.5px}48%{translate:2px .5px}62%{translate:0 0}}
@keyframes eyeblink{0%,40%,44%,62%,66%,78%,86%,90%,100%{transform:scale(1,1)}42%,88%{transform:scale(1,.12)}66%,78%{transform:scale(1.18,1.18)}}
.w-rev .tick{fill:none;stroke:#7ecb94;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:20;stroke-dashoffset:20;animation:tick 4.8s ease-out infinite}
@keyframes tick{0%,72%{stroke-dashoffset:20;opacity:1;transform:scale(1)}80%{stroke-dashoffset:0}84%{transform:scale(1.2)}88%{transform:scale(1)}96%{opacity:1}100%{opacity:0;stroke-dashoffset:0}}

/* WORK — the demo holds its checklist in front of it, looks down, reaches with its pen and ticks the next box, then
   looks up ahead as if reading the work done, its gaze running along, then down again for the next box */
.w-demo .body{transform-origin:40px 50px;animation:demoLook 7.2s cubic-bezier(.5,0,.3,1) infinite}
@keyframes demoLook{
  0%,22%{transform:translateY(1.6px) rotate(-3deg)}
  28%{transform:translateY(-1px)}32%{transform:translate(-1px,-1px)}38%{transform:translate(1px,-1px)}44%{transform:translate(-1px,-.6px)}48%{transform:translateY(-.6px)}
  52%,72%{transform:translateY(1.6px) rotate(-3deg)}
  78%{transform:translateY(-1px)}82%{transform:translate(-1px,-1px)}88%{transform:translate(1px,-1px)}94%{transform:translateY(-.6px)}100%{transform:translateY(1.6px) rotate(-3deg)}}
/* the pen arm: at rest by its side, it reaches the box, scribbles the tick, comes back (its path itself moves) */
.w-demo .penarm{animation:penArm 7.2s cubic-bezier(.5,0,.3,1) infinite}
@keyframes penArm{0%,2%,24%,52%,74%,100%{d:path('M59 36 Q64 42 62 47')}
  8%,18%{d:path('M59 36 Q50 30 31.5 37')}
  58%,68%{d:path('M59 36 Q50 35 31.5 41.8')}}
.w-demo .pen{animation:pen 7.2s cubic-bezier(.5,0,.3,1) infinite}
@keyframes pen{0%,2%,24%,52%,74%,100%{transform:translate(62px,47px) rotate(10deg)}
  8%{transform:translate(29.6px,38.4px)}11%{transform:translate(30.3px,39.2px)}15%{transform:translate(32.6px,36.2px)}18%{transform:translate(32.6px,36.2px)}
  58%{transform:translate(29.6px,43.2px)}61%{transform:translate(30.3px,44px)}65%{transform:translate(32.6px,41px)}68%{transform:translate(32.6px,41px)}}
.pencil{stroke:#e8c46a;stroke-width:1.6;stroke-linecap:round}.nib{fill:#c9cad0}
.w-demo .board{transform-origin:38px 50px;animation:boardTilt 7.2s cubic-bezier(.5,0,.3,1) infinite}
@keyframes boardTilt{0%,22%,52%,72%,100%{transform:rotate(-2deg)}28%,48%,78%,96%{transform:rotate(0) translateY(.6px)}}
.mat{fill:#26272b;stroke:#4a4b52;stroke-width:1}.box{fill:none;stroke:#8a8c94;stroke-width:.9}.txt{stroke:#5d5f68;stroke-width:1.2;stroke-linecap:round}
.chk{fill:none;stroke:#7ecb94;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:6;stroke-dashoffset:6}
.w-demo .c1{animation:chk1 6s ease-out infinite}.w-demo .c2{animation:chk2 6s ease-out infinite}.w-demo .c3{animation:chk3 6s ease-out infinite}
@keyframes chk1{0%,10%{stroke-dashoffset:6;opacity:1}15%,96%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
@keyframes chk2{0%,60%{stroke-dashoffset:6;opacity:1}65%,96%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
@keyframes chk3{0%,100%{stroke-dashoffset:6}}


/* WORK — the researcher reads an open book in front of him, a magnifier wandering over its lines, a page turning, an idea lighting up */
.w-res .body{animation:resBody 6s ease-in-out infinite}
@keyframes resBody{0%,100%{transform:translateY(1px) rotate(-1deg)}30%{transform:translateY(1px) rotate(1.5deg)}60%{transform:translateY(.4px)}70%{transform:translateY(-1.4px)}80%{transform:translateY(1px)}}
.page{fill:#e9e9ec;stroke:#9a9ba3;stroke-width:.7;stroke-linejoin:round}.ptxt{stroke:#9a9ba3;stroke-width:1;stroke-linecap:round}
.flip{transform-origin:40px 43px;transform:scaleX(0);animation:flip 6s ease-in-out infinite}
@keyframes flip{0%,60%{transform:scaleX(0)}61%{transform:scaleX(1)}68%{transform:scaleX(-1)}69%,100%{transform:scaleX(0)}}
.w-res .loupearm{animation:loupeArm 6s cubic-bezier(.5,0,.3,1) infinite}
@keyframes loupeArm{0%,100%{d:path('M59 36 Q56 46 34 42')}14%{d:path('M59 36 Q56 47 36 46')}28%{d:path('M59 36 Q58 44 46 41')}44%{d:path('M59 36 Q58 47 49 46')}58%,72%{d:path('M59 36 Q64 42 62 47')}86%{d:path('M59 36 Q56 46 34 42')}}
.w-res .loupe{animation:loupe 6s cubic-bezier(.5,0,.3,1) infinite}
@keyframes loupe{0%,100%{transform:translate(31px,39.5px)}14%{transform:translate(33px,43.5px)}28%{transform:translate(43px,38.5px)}44%{transform:translate(46px,43.5px)}58%,72%{transform:translate(60px,44px) rotate(30deg)}86%{transform:translate(31px,39.5px)}}
.handle{stroke:#8a7a5c;stroke-width:1.8;stroke-linecap:round}.lensring{fill:none;stroke:#c9b27a;stroke-width:1.4}.lensglass{fill:#bfe6f0;opacity:.35}
.idea{opacity:0;transform-origin:66px 10px;animation:idea 6s cubic-bezier(.3,1.6,.5,1) infinite}
.bulb{fill:#e8c46a;filter:drop-shadow(0 0 3px #e8c46a)}.bulbbase{stroke:#8a8c94;stroke-width:1.4;stroke-linecap:round}
@keyframes idea{0%,70%{opacity:0;transform:scale(0)}76%{opacity:1;transform:scale(1.25)}82%,92%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.8)}}

/* WORK — the planner draws the plan's steps on a board, one after the other, steps back to look, then wipes it */
.w-plan .body{transform-origin:40px 50px;animation:planBody 6s ease-in-out infinite}
@keyframes planBody{0%,60%{transform:rotate(3deg)}68%,80%{transform:rotate(-2deg) translateX(-1px)}88%,100%{transform:rotate(3deg)}}
.leg{stroke:#8a7a5c;stroke-width:1.6;stroke-linecap:round}.slate{fill:#e9e9ec;stroke:#8a7a5c;stroke-width:1.2}
.step{stroke:#7a5fc0;stroke-width:2.4;stroke-linecap:round;stroke-dasharray:7;stroke-dashoffset:7}
.st1{animation:st1 6s ease-out infinite}.st2{animation:st2 6s ease-out infinite}.st3{animation:st3 6s ease-out infinite}
@keyframes st1{0%,6%{stroke-dashoffset:7;opacity:1}14%,88%{stroke-dashoffset:0;opacity:1}96%,100%{stroke-dashoffset:0;opacity:0}}
@keyframes st2{0%,24%{stroke-dashoffset:7;opacity:1}32%,88%{stroke-dashoffset:0;opacity:1}96%,100%{stroke-dashoffset:0;opacity:0}}
@keyframes st3{0%,42%{stroke-dashoffset:7;opacity:1}50%,88%{stroke-dashoffset:0;opacity:1}96%,100%{stroke-dashoffset:0;opacity:0}}
.w-plan .markarm{animation:markArm 6s cubic-bezier(.5,0,.3,1) infinite}
@keyframes markArm{0%,6%{d:path('M59 34 Q63 26 63 22')}14%,18%{d:path('M59 34 Q66 27 69 22')}24%{d:path('M59 34 Q65 31 68 29')}32%,36%{d:path('M59 34 Q68 33 74 29')}42%{d:path('M59 34 Q67 36 73 36')}50%,56%{d:path('M59 34 Q70 38 79 36')}62%,84%{d:path('M59 34 Q64 40 63 46')}92%,100%{d:path('M59 34 Q63 26 63 22')}}
.w-plan .marker{animation:marker 6s cubic-bezier(.5,0,.3,1) infinite}
@keyframes marker{0%,6%{transform:translate(63px,22px)}14%,18%{transform:translate(69px,22px)}24%{transform:translate(68px,29px)}32%,36%{transform:translate(74px,29px)}42%{transform:translate(73px,36px)}50%,56%{transform:translate(79px,36px)}62%,84%{transform:translate(63px,46px) rotate(40deg)}92%,100%{transform:translate(63px,22px)}}
.mk{stroke:#7a5fc0;stroke-width:2;stroke-linecap:round}

/* WORK — the builder winds his hammer up, strikes, sparks fly, the wall squashes and a new brick drops on top */
.w-build .body{transform-origin:40px 50px;animation:buildBody 1.6s infinite}
@keyframes buildBody{0%,100%{transform:rotate(0)}40%{transform:rotate(-4deg) translateY(-.6px)}58%{transform:rotate(3deg) translateY(.8px)}70%{transform:rotate(1deg)}}
.hammer{animation:hammer 1.6s infinite}
@keyframes hammer{0%{transform:rotate(0)}40%{transform:rotate(-58deg);animation-timing-function:cubic-bezier(.7,0,1,.4)}56%{transform:rotate(22deg)}62%{transform:rotate(16deg)}74%{transform:rotate(20deg)}100%{transform:rotate(0)}}
.hhandle{stroke:#8a7a5c;stroke-width:1.8;stroke-linecap:round}.hhead{fill:#8a8c94;stroke:#5d5f68;stroke-width:.8}
.brick{fill:#c4794e;stroke:#8a4f30;stroke-width:.8}
.wall{transform-origin:69px 50.5px;animation:wall 1.6s infinite}@keyframes wall{0%,54%,100%{transform:scale(1,1)}58%{transform:scale(1.06,.93)}66%{transform:scale(.98,1.02)}}
.b3{animation:newbrick 3.2s infinite}@keyframes newbrick{0%,30%{transform:translateY(-18px);opacity:0}36%{transform:translateY(0);opacity:1}40%{transform:translateY(-1.5px)}44%,92%{transform:translateY(0);opacity:1}100%{transform:translateY(0);opacity:0}}
.sparks path{stroke:#e8c46a;stroke-width:1.3;stroke-linecap:round;opacity:0;animation:sparks 1.6s ease-out infinite;transform-origin:70px 30px}
@keyframes sparks{0%,55%{opacity:0;transform:scale(.4)}58%{opacity:1;transform:scale(1)}72%,100%{opacity:0;transform:scale(1.6)}}

/* WORK — the investigator, deerstalker and pipe: he puffs and thinks, tapping his chin, then it clicks: "!" and his hat jumps */
.w-inv .body{transform-origin:40px 50px;animation:invBody 5s ease-in-out infinite}
@keyframes invBody{0%,100%{transform:rotate(0)}24%{transform:rotate(-2deg)}48%{transform:rotate(1.5deg)}62%{transform:translateY(-2px) rotate(0)}68%{transform:translateY(.6px)}74%{transform:translateY(0)}}
.w-inv .chin{animation:chinTap 5s ease-in-out infinite}@keyframes chinTap{0%,56%,100%{transform:rotate(0)}10%,30%,46%{transform:rotate(-7deg)}20%,38%{transform:rotate(0)}62%,80%{transform:rotate(40deg)}}
.w-inv .rest{animation:restInv 5s ease-in-out infinite}@keyframes restInv{0%,56%,100%{transform:rotate(0)}62%,80%{transform:rotate(-30deg)}}
.w-inv .hat{animation:hatJump 5s ease-out infinite}@keyframes hatJump{0%,60%,100%{transform:translateY(0)}64%{transform:translateY(-4px) rotate(-3deg)}70%{transform:translateY(0)}73%{transform:translateY(-1px)}76%{transform:translateY(0)}}
.bang{fill:#e8c46a;font:800 11px system-ui;opacity:0;transform-origin:64px 6px;animation:bang 5s cubic-bezier(.3,1.6,.5,1) infinite}
@keyframes bang{0%,60%{opacity:0;transform:scale(0)}66%{opacity:1;transform:scale(1.3)}72%,88%{opacity:1;transform:scale(1)}94%,100%{opacity:0}}

/* WORK — the foundation lifts a block, carries it over and lays it on the pillar, pats it, the pillar growing */
.w-found .body{transform-origin:40px 50px;animation:foundBody 4.4s ease-in-out infinite}
@keyframes foundBody{0%,100%{transform:translateY(.8px)}20%{transform:translateY(-1.2px) rotate(-2deg)}50%{transform:rotate(4deg)}60%{transform:rotate(3deg) translateY(.6px)}}
.block{fill:#9aa7b8;stroke:#5d6a7a;stroke-width:.8}
.w-found .liftarm{animation:liftArm 4.4s cubic-bezier(.5,0,.3,1) infinite}
@keyframes liftArm{0%,8%{d:path('M59 35 Q64 42 66 46')}22%{d:path('M59 35 Q62 26 62 18')}42%{d:path('M59 35 Q66 26 69 24')}52%{d:path('M59 35 Q66 30 69 31')}60%,70%{d:path('M59 35 Q66 31 69 30')}84%,100%{d:path('M59 35 Q64 42 66 46')}}
.w-found .carry{animation:carry 4.4s cubic-bezier(.5,0,.3,1) infinite}
@keyframes carry{0%,8%{transform:translate(66px,47px);opacity:0}12%{opacity:1}22%{transform:translate(62px,15px)}42%{transform:translate(69px,22px)}52%,100%{transform:translate(69px,34.2px)}96%{opacity:1}100%{opacity:0}}
.w-found .pat path{stroke:#c9cad0;stroke-width:1.2;stroke-linecap:round;opacity:0;animation:pat 4.4s ease-out infinite}@keyframes pat{0%,60%{opacity:0}63%{opacity:1}68%{opacity:0}70%{opacity:1}75%,100%{opacity:0}}

/* WORK — the release, aviator helmet on: the countdown 3, 2, 1, he pulls the lever down, the rocket shakes and lifts off
   on its trail, he shades his eyes to follow it up, a star twinkles where it arrives, then a new rocket on the pad */
.w-rel .body{transform-origin:40px 50px;animation:relBody 6s ease-in-out infinite}
@keyframes relBody{0%,30%{transform:rotate(0)}34%{transform:translateY(1.2px) rotate(-4deg)}40%{transform:rotate(0)}52%,78%{transform:rotate(6deg) translateY(-1px)}86%,100%{transform:rotate(0)}}
.count text{font:800 10px system-ui;fill:#e8c46a;opacity:0;transform-origin:69px 4px}
.count .n3{animation:n3 6s cubic-bezier(.3,1.6,.5,1) infinite}.count .n2{animation:n2 6s cubic-bezier(.3,1.6,.5,1) infinite}.count .n1{animation:n1 6s cubic-bezier(.3,1.6,.5,1) infinite}
@keyframes n3{0%,2%{opacity:0;transform:scale(0)}5%{opacity:1;transform:scale(1.3)}8%,11%{opacity:1;transform:scale(1)}12%,100%{opacity:0}}
@keyframes n2{0%,12%{opacity:0;transform:scale(0)}15%{opacity:1;transform:scale(1.3)}18%,21%{opacity:1;transform:scale(1)}22%,100%{opacity:0}}
@keyframes n1{0%,22%{opacity:0;transform:scale(0)}25%{opacity:1;transform:scale(1.3)}28%,31%{opacity:1;transform:scale(1)}32%,100%{opacity:0}}
.leverbase{fill:#3b3c43;stroke:#8a8c94;stroke-width:.8}.leverstick{stroke:#c9cad0;stroke-width:1.6;stroke-linecap:round}.leverknob{fill:#d22d39}
.w-rel .stick{animation:lever 6s cubic-bezier(.5,0,.3,1) infinite}@keyframes lever{0%,26%,90%,100%{transform:rotate(0)}32%,84%{transform:rotate(-62deg)}}
.w-rel .pullarm{animation:pullArm 6s cubic-bezier(.5,0,.3,1) infinite}
@keyframes pullArm{0%,22%,90%,100%{d:path('M21 36 Q15 41 16 47')}26%{d:path('M21 36 Q14 34 8.4 37.6')}32%,84%{d:path('M21 36 Q16 42 4.6 42.4')}}
.w-rel .visor{animation:visor 6s cubic-bezier(.5,0,.3,1) infinite}
@keyframes visor{0%,40%,86%,100%{d:path('M59 36 Q66 40 65 46')}48%,80%{d:path('M59 34 Q68 26 56 19.6')}}
.padline{stroke:#8a8c94;stroke-width:1.5;stroke-linecap:round}.padbase{fill:none;stroke:#5d5f68;stroke-width:1}
.rocketbody{fill:#e9e9ec;stroke:#8a8c94;stroke-width:.7}.rwin{fill:#7ad3e8}.rfin{fill:#d22d39}
.rocket{animation:rocket 6s infinite}
@keyframes rocket{0%,30%{transform:translate(0,0)}32%{transform:translate(-.6px,0)}34%{transform:translate(.6px,0)}36%{transform:translate(-.6px,0)}38%{transform:translate(0,0);animation-timing-function:cubic-bezier(.6,0,1,.5)}62%{transform:translate(0,-64px)}63%,86%{transform:translate(0,-64px);opacity:0}88%{transform:translate(0,10px);opacity:0}96%,100%{transform:translate(0,0);opacity:1}}
.flame{fill:#e8a34a;opacity:0;transform-origin:71px 45.4px;animation:flame 6s infinite}
@keyframes flame{0%,31%{opacity:0;transform:scaleY(.2)}34%{opacity:1;transform:scaleY(.7)}38%,62%{opacity:1;transform:scaleY(1.5)}64%,100%{opacity:0}}
.trailline{stroke:#c9cad0;stroke-width:1.2;stroke-linecap:round;stroke-dasharray:2 2.4;opacity:0;transform-origin:71px 46px;animation:trail 6s infinite}
@keyframes trail{0%,38%{opacity:0;transform:scaleY(0)}40%{opacity:.6}62%{opacity:.5;transform:scaleY(1)}80%{opacity:0;transform:scaleY(1)}100%{opacity:0}}
.smoke circle{fill:#8a8c94;opacity:0;animation:smoke 6s ease-out infinite}.smoke circle:nth-child(1){--x:-7px}.smoke circle:nth-child(2){--x:7px}.smoke circle:nth-child(3){--x:0px}
@keyframes smoke{0%,33%{opacity:0;transform:translate(0,0) scale(.4)}40%{opacity:.75}66%,100%{opacity:0;transform:translate(var(--x),-3px) scale(2.4)}}
.star{fill:#e8c46a;opacity:0;transform-origin:71px 0;animation:star 6s infinite}
@keyframes star{0%,62%{opacity:0;transform:scale(0) rotate(0)}66%{opacity:1;transform:scale(1.6) rotate(45deg)}72%{transform:scale(1) rotate(90deg)}76%{transform:scale(1.3)}80%{transform:scale(1)}86%{opacity:1}92%,100%{opacity:0}}

/* the investigator's deerstalker and pipe, worn in every state; the pipe smokes softly */
.tweed{fill:#8a6a44;stroke:#5a4128;stroke-width:.8}.tweedline{fill:none;stroke:#6e5232;stroke-width:.6}.brim{fill:#7a5c3a;stroke:#5a4128;stroke-width:.8;stroke-linejoin:round}.bow{fill:none;stroke:#5a4128;stroke-width:1;stroke-linecap:round}
.stem{fill:none;stroke:#3e2c1c;stroke-width:1.8;stroke-linecap:round}.bowl{fill:#7a5232;stroke:#3e2c1c;stroke-width:.8}.ash{stroke:#e8743a;stroke-width:1.2;stroke-linecap:round;animation:ember 1.8s ease-in-out infinite}@keyframes ember{50%{stroke:#ffb36b}}
.puff circle{fill:#c9cad0;opacity:0;animation:puff2 3.6s ease-out infinite}.puff circle:nth-child(2){animation-delay:1.2s}.puff circle:nth-child(3){animation-delay:2.4s}
@keyframes puff2{0%{opacity:0;transform:translate(0,4px) scale(.5)}20%{opacity:.55}100%{opacity:0;transform:translate(-3px,-8px) scale(1.6)}}

/* WORK — the release rides its rocket like a rodeo: flames roaring, speed lines streaming past, the whole ride bucking,
   one hand holding on, the other swinging over his head */
.w-ride .flight{animation:ride 1.4s ease-in-out infinite}
@keyframes ride{0%,100%{transform:translate(0,0) rotate(0)}25%{transform:translate(1px,-2.4px) rotate(-3deg)}50%{transform:translate(0,-.6px) rotate(1.5deg)}75%{transform:translate(-1px,-2px) rotate(-1.5deg)}}
.w-ride .body{transform-origin:40px 47px;animation:rideBody .7s ease-in-out infinite alternate}@keyframes rideBody{to{transform:translateY(-1.2px) rotate(-2deg)}}
.w-ride .yee{animation:yee .7s ease-in-out infinite alternate}@keyframes yee{from{transform:rotate(-14deg)}to{transform:rotate(22deg)}}
.flameout{fill:#e8a34a;transform-origin:8px 51px;animation:roar .12s steps(2) infinite}.flamein{fill:#fff2b0;transform-origin:8px 51px;animation:roar .12s steps(2) infinite reverse}
@keyframes roar{from{transform:scaleX(1)}to{transform:scaleX(1.35)}}
.rband{stroke:#d22d39;stroke-width:1.6}
.speed path{stroke:#c9cad0;stroke-width:1;stroke-linecap:round;opacity:0;animation:speed .7s linear infinite}
.speed path:nth-child(2){animation-delay:.14s}.speed path:nth-child(3){animation-delay:.28s}.speed path:nth-child(4){animation-delay:.42s}.speed path:nth-child(5){animation-delay:.56s}
@keyframes speed{0%{opacity:0;transform:translateX(10px)}20%{opacity:.6}100%{opacity:0;transform:translateX(-60px)}}
.stars circle{fill:#e8c46a;animation:speed 1.4s linear infinite}.stars circle:nth-child(2){animation-delay:.5s}.stars circle:nth-child(3){animation-delay:1s}
.w-ride .shadow{animation:rideShadow 1.4s ease-in-out infinite}@keyframes rideShadow{25%,75%{transform:scaleX(.85);opacity:.15}}

/* the release's aviator helmet and goggles, worn in every state */
.leather{fill:#7a4f2e;stroke:#4e321c;stroke-width:.8}.seam{stroke:#4e321c;stroke-width:.6;stroke-dasharray:1 1}.flap{fill:#6a4426;stroke:#4e321c;stroke-width:.6}
.strap{stroke:#4e321c;stroke-width:1.4}.goggle{fill:#b9a26b;stroke:#5e5240;stroke-width:.7}.glassg{fill:#7ad3e8;opacity:.75}.glint{stroke:#fff;stroke-width:.7;stroke-linecap:round;opacity:.8}

/* DONE — anticipation crouch, jump with stretch, arms whipping late, landing squash, confetti bursting out, the tick popping */
.s-done .jump{animation:jump 1.8s infinite}
@keyframes jump{0%{transform:translateY(0);animation-timing-function:ease-out}16%{transform:translateY(0);animation-timing-function:cubic-bezier(.2,.7,.4,1)}38%{transform:translateY(-13px);animation-timing-function:cubic-bezier(.6,0,.8,.4)}60%{transform:translateY(0)}100%{transform:translateY(0)}}
.s-done .body{animation:doneBody 1.8s infinite}
@keyframes doneBody{0%{transform:scale(1,1)}14%{transform:scale(1.14,.84)}22%{transform:scale(.88,1.14)}36%{transform:scale(1,1)}58%{transform:scale(1,1)}62%{transform:scale(1.16,.84)}72%{transform:scale(.96,1.05)}80%,100%{transform:scale(1,1)}}
.s-done .uL{animation:whipL 1.8s ease-in-out infinite .05s}.s-done .uR{animation:whipR 1.8s ease-in-out infinite .1s}
@keyframes whipL{0%,100%{transform:rotate(0)}14%{transform:rotate(-30deg)}30%{transform:rotate(16deg)}44%{transform:rotate(-6deg)}60%{transform:rotate(8deg)}74%{transform:rotate(-12deg)}}
@keyframes whipR{0%,100%{transform:rotate(0)}14%{transform:rotate(30deg)}30%{transform:rotate(-16deg)}44%{transform:rotate(6deg)}60%{transform:rotate(-8deg)}74%{transform:rotate(12deg)}}
.s-done .shadow{animation:shadowJump 1.8s infinite}@keyframes shadowJump{0%,16%,60%,100%{transform:scale(1);opacity:.25}38%{transform:scale(.55);opacity:.1}62%{transform:scale(1.15)}}
.cf{opacity:0;transform-origin:39.5px 19.5px;animation:burst 1.8s cubic-bezier(.15,.6,.35,1) infinite var(--d)}
@keyframes burst{0%,24%{opacity:0;transform:translate(0,0) rotate(0) scale(.4)}30%{opacity:1;transform:translate(calc(var(--dx)*.4),calc(var(--dy)*.4)) scale(1)}62%{opacity:1;transform:translate(var(--dx),var(--dy)) rotate(var(--r))}100%{opacity:0;transform:translate(var(--dx),calc(var(--dy) + 22px)) rotate(calc(var(--r)*2))}}
.s-done .ok{fill:none;stroke:#7ecb94;stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:20;stroke-dashoffset:20;transform-origin:67px 4px;animation:okpop 1.8s cubic-bezier(.3,1.6,.5,1) infinite}
@keyframes okpop{0%,30%{stroke-dashoffset:20;transform:scale(.6)}44%{stroke-dashoffset:0;transform:scale(1.25)}54%,90%{stroke-dashoffset:0;transform:scale(1)}100%{stroke-dashoffset:0;transform:scale(1);opacity:0}}

/* FAIL — a hop of surprise, then it drops and sags on impact, arms flopping late, dust puffs, the red cross bursting in and shaking its "no" */
.s-fail .drop{animation:fdrop 3.4s infinite}
@keyframes fdrop{0%{transform:translateY(0);animation-timing-function:cubic-bezier(.2,.8,.4,1)}8%{transform:translateY(-6px);animation-timing-function:cubic-bezier(.6,0,1,.6)}18%{transform:translateY(1px)}24%,100%{transform:translateY(0)}}
.s-fail .body{animation:fbody 3.4s infinite}
@keyframes fbody{0%{transform:scale(1,1)}6%{transform:scale(.94,1.08)}18%{transform:scale(1.14,.82)}26%{transform:scale(1.04,.92)}34%,100%{transform:scale(1.06,.9)}}
.s-fail .slump{transform-origin:40px 50px;animation:fslump 3.4s ease-out infinite}
@keyframes fslump{0%,16%{transform:rotate(0)}26%{transform:rotate(12deg)}34%{transform:rotate(7deg)}42%,100%{transform:rotate(9deg)}}
.s-fail .fL{animation:flopL 3.4s infinite}.s-fail .fR{animation:flopR 3.4s infinite}
@keyframes flopL{0%{transform:rotate(0)}8%{transform:rotate(-40deg)}22%{transform:rotate(18deg)}32%{transform:rotate(-6deg)}40%,100%{transform:rotate(4deg)}}
@keyframes flopR{0%{transform:rotate(0)}8%{transform:rotate(40deg)}22%{transform:rotate(-18deg)}32%{transform:rotate(6deg)}40%,100%{transform:rotate(-4deg)}}
.s-fail .shadow{animation:fshadow 3.4s infinite}@keyframes fshadow{0%,24%,100%{transform:scale(1.1)}8%{transform:scale(.8);opacity:.15}18%{transform:scale(1.25);opacity:.35}}
.puffs circle{fill:#8a8c94;opacity:0;animation:puff 3.4s ease-out infinite}.puffs circle:first-child{--x:-8px;transform-origin:24px 50px}.puffs circle:last-child{--x:8px;transform-origin:56px 50px}
@keyframes puff{0%,17%{opacity:0;transform:translate(0,0) scale(.5)}20%{opacity:.7}40%{opacity:0;transform:translate(var(--x),-4px) scale(2)}100%{opacity:0}}
.xm{transform-origin:70px 6px;animation:xpop 3.4s infinite}
.xbg{fill:#d22d39}.xx{stroke:#fff;stroke-width:2.2;stroke-linecap:round}
@keyframes xpop{0%,22%{transform:scale(0) rotate(-120deg);opacity:0}30%{transform:scale(1.35) rotate(10deg);opacity:1;animation-timing-function:ease-out}36%{transform:scale(.9) rotate(0)}40%{transform:scale(1)}46%{transform:rotate(-14deg)}52%{transform:rotate(12deg)}58%{transform:rotate(-8deg)}64%{transform:rotate(4deg)}70%,88%{transform:rotate(0) scale(1);opacity:1}100%{transform:scale(0) rotate(30deg);opacity:0}}

@media (prefers-reduced-motion: reduce){.fig *{animation:none!important}}
.btn{position:relative;margin-top:72px;background:#7ad3e8;color:#0b2530;font-weight:600;border-radius:8px;padding:10px 18px;display:inline-block}
.btn .fig{position:absolute;left:4px;bottom:calc(100% - 11px);width:84px;height:62px}.btn .gr,.btn .shadow{display:none}
.card{width:400px;background:#393a41;border-radius:12px;padding:14px 16px;display:flex;gap:12px;align-items:center;margin-top:20px}
.card .txt{flex:1}.card h4{margin:0 0 6px;font-size:14px;font-weight:500}.card .doing{color:#c5c6ca}.card .who{font-size:12px;font-weight:500;color:#8fd1a6;margin-bottom:4px}
.card .fig{width:80px;height:59px}.card .gr{display:none}
'''
roles = [(1, 'Chercheur', 'res'), (2, 'Planificateur', 'plan'), (3, 'Constructeur', 'build'), (4, 'Implémenteur', 'impl'), (5, 'Relecteur', 'rev'), (6, 'Enquêteur', 'inv'), (7, 'Démo', 'demo'), (8, 'Fondation', 'found'), (9, 'Livraison', 'ride')]
rows = ''.join(f'<div class="name">{n}</div><div>{idle(i)}</div><div>{work(i,k)}</div><div>{done(i)}</div><div>{fail(i)}</div>' for i, n, k in roles)
body = f'''<h1>Les agents — leurs animations</h1>
<p class="note">Le carré est le corps, deux bras sur les côtés. Chaque animation a un rythme : une anticipation avant le geste, un écrasement à l'atterrissage, des bras qui suivent avec un temps de retard, des pauses.</p>
<div class="grid"><div></div><div class="h">Repos</div><div class="h">Au travail</div><div class="h">Fini</div><div class="h">Échec</div>{rows}</div>
<p class="note" style="margin-top:24px">Posé sur un bouton, et sur une carte de ticket :</p>
<span class="btn">{work(4,'impl')}Lancer la mission</span>
<div class="card"><div class="txt"><h4>La jauge dans la barre</h4><div class="who">Implémenteur</div><div class="doing">Modifie aiGauge.tsx</div></div>{work(4,'impl')}</div>'''
html = f'<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Agents — animations</title><style>{CSS}</style></head><body>{body}</body></html>'
open('agents-anim-v3.html', 'w').write(html)
open('board15.js', 'w').write('(()=>{document.getElementById("jboard")?.remove();const b=document.createElement("div");b.id="jboard";b.style.cssText="position:fixed;left:0;top:0;z-index:99999;width:900px";b.innerHTML=' + json.dumps('<style>' + CSS.replace('body{margin', '#jboard{margin') + '</style>' + body) + ';document.body.appendChild(b);return 1})()')

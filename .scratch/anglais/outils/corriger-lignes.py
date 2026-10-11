"""Remplace d'anciennes valeurs entre apostrophes, SEULEMENT sur les lignes que le typecheck signale."""
import re, subprocess, sys, json
VAL = json.loads(sys.argv[1])
for tour in range(6):
    out = subprocess.run(['pnpm', '-s', 'typecheck'], capture_output=True, text=True).stdout
    lignes = {}
    for m in re.finditer(r'^(src/[^(]+)\((\d+),\d+\): error', out, re.M):
        lignes.setdefault(m.group(1), set()).add(int(m.group(2)))
    change = 0
    for f, ns in lignes.items():
        t = open(f).read().split('\n')
        for n in ns:
            l = t[n - 1]
            nl = re.sub(r"(['\"])([a-z_-]+)\1", lambda m: m.group(1) + VAL.get(m.group(2), m.group(2)) + m.group(1), l)
            if nl != l: t[n - 1] = nl; change += 1
        open(f, 'w').write('\n'.join(t))
    print('tour', tour, 'erreurs', sum(len(v) for v in lignes.values()), 'lignes changées', change)
    if change == 0: break

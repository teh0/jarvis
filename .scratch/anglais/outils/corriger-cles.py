"""Sur les lignes que le typecheck signale, renomme les clés d'objet et les clés de Pick/Omit
dont la traduction est UNIQUE dans tous les plans. Répète tant que ça avance."""
import json, re, subprocess, collections
tout = json.load(open('../../.scratch/anglais/plans/tout.json'))
par = collections.defaultdict(set)
for e in tout: par[e['name']].add(e['to'])
UNIQUE = {k: next(iter(v)) for k, v in par.items() if len(v) == 1}
for tour in range(8):
    out = subprocess.run(['pnpm', '-s', 'typecheck'], capture_output=True, text=True).stdout
    lignes = collections.defaultdict(set)
    for m in re.finditer(r'^(src/[^(]+)\((\d+),\d+\): error', out, re.M):
        lignes[m.group(1)].add(int(m.group(2)))
    change = 0
    for f, ns in lignes.items():
        t = open(f).read().split('\n')
        for n in ns:
            l = t[n - 1]
            nl = re.sub(r"(?<![\w.$'\"])([A-Za-z_]\w*)(\s*:)(?!:)", lambda m: (UNIQUE.get(m.group(1), m.group(1))) + m.group(2), l)
            nl = re.sub(r"(Pick|Omit)<(\w+),\s*([^>]*)>", lambda m: f"{m.group(1)}<{m.group(2)}, " + re.sub(r"'(\w+)'", lambda k: "'" + UNIQUE.get(k.group(1), k.group(1)) + "'", m.group(3)) + ">", nl)
            if nl != l: t[n - 1] = nl; change += 1
        open(f, 'w').write('\n'.join(t))
    nerr = sum(len(v) for v in lignes.values())
    print('tour', tour, 'erreurs', nerr, 'lignes changées', change)
    if change == 0: break

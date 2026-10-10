import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { avaler, commitDe, evenements, lier, nouvelEtat, redirections, sousAgentsActifs, testOk, type Evenement } from './fil.js'

/** Une vraie session superpowers (Claude Code 2.1.287), allégée et anonymisée. */
const session = readFileSync(join(import.meta.dirname, '__fixtures__', 'session.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)

/** Le nombre de sous-agents actifs après chaque ligne qui contient `marque`. */
function actifsApres(marque: string): number {
  const e = nouvelEtat()
  for (const l of session) {
    avaler(e, l)
    if (l.includes(marque)) return sousAgentsActifs(e)
  }
  throw new Error(`marque absente : ${marque}`)
}

describe('sousAgentsActifs', () => {
  it('aucun avant le premier lancement', () => {
    expect(actifsApres('superpowers:writing-plans')).toBe(0)
  })

  it('un sous-agent lancé en fond reste actif après le résultat « lancé »', () => {
    // Le tour de la session principale finit pendant qu'il travaille : c'est
    // le cas qui faisait dire « t'attend » à tort.
    expect(actifsApres('"pendingBackgroundAgentCount": 1')).toBe(1)
  })

  it('sa notification de fin le retire', () => {
    expect(actifsApres('Agent \\"Implement Task 1: provider fix\\" finished')).toBe(0)
  })

  it('le relecteur est actif pendant la relecture, puis fini', () => {
    expect(actifsApres('Revue en cours sur le diff')).toBe(1)
    const e = nouvelEtat()
    for (const l of session) avaler(e, l)
    expect(sousAgentsActifs(e)).toBe(0)
  })

  it('un sous-agent au premier plan finit avec le résultat de son outil', () => {
    const e = nouvelEtat()
    avaler(e, JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'x1', name: 'Task', input: {} }] } }))
    expect(sousAgentsActifs(e)).toBe(1)
    avaler(e, JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'x1' }] }, toolUseResult: { status: 'completed' } }))
    expect(sousAgentsActifs(e)).toBe(0)
  })

  it('un redémarrage de la session enterre les sous-agents d’avant', () => {
    const e = nouvelEtat()
    avaler(e, JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'x2', name: 'Agent', input: {} }] } }))
    avaler(e, JSON.stringify({ type: 'attachment', attachment: { type: 'hook_success', hookEvent: 'SessionStart' } }))
    expect(sousAgentsActifs(e)).toBe(0)
  })

  it('une ligne illisible est ignorée', () => {
    const e = nouvelEtat()
    avaler(e, '{pas du json')
    expect(sousAgentsActifs(e)).toBe(0)
  })
})

describe('evenements', () => {
  const sous = readFileSync(join(import.meta.dirname, '__fixtures__', 'agent-implementer.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
  const meta = JSON.parse(
    readFileSync(join(import.meta.dirname, '__fixtures__', 'agent-implementer.meta.json'), 'utf8'),
  ) as { toolUseId: string }
  const RULING = [{ motif: '^Ruling:', libelle: 'décision' }]

  /** Le fil complet du vrai ticket : la session, puis le sous-agent qui implémente. */
  function fil(reperes = RULING): Evenement[] {
    const e = nouvelEtat('/Users/moi/.ignobles/worktrees/appli/tmv2mwp98')
    const out = evenements(session, reperes, e)
    lier(e, 'a8586ee19847a7bbb', meta.toolUseId)
    return [...out, ...evenements(sous, reperes, e)].sort((a, b) => a.quand.localeCompare(b.quand))
  }
  const voir = (l: Evenement[]): string[] => l.map((x) => `${x.agent} ${x.genre} ${x.texte}`)

  it('les skills invoquées, dans l’ordre', () => {
    expect(fil().filter((x) => x.genre === 'skill').map((x) => x.texte)).toEqual([
      'superpowers:brainstorming',
      'superpowers:writing-plans',
      'superpowers:subagent-driven-development',
    ])
  })

  it('les sous-agents : nommés, lancés avec leur modèle, finis avec durée et jetons', () => {
    const l = voir(fil().filter((x) => x.genre === 'lance' || x.genre === 'fini'))
    expect(l).toEqual([
      'implement·1 lance lancé (sonnet) — Implement Task 1: provider fix',
      'implement·1 fini fini — 53 s · 42 k jetons',
      'review·1 lance lancé (opus) — Review Task 1 + branch',
      'review·1 fini fini — 37 s · 43 k jetons',
    ])
  })

  it('ce que fait le sous-agent est à son nom : fichier écrit, commandes, commit', () => {
    const l = voir(fil().filter((x) => x.agent === 'implement·1'))
    expect(l).toContain('implement·1 ecrit app/test/session_creation_provider_test.dart')
    expect(l).toContain('implement·1 commit a6e2b4dc')
    expect(l.some((x) => x.startsWith('implement·1 bash flutter test test/session_creation_provider_test.dart'))).toBe(true)
  })

  it('la question posée par `demander`, par son en-tête', () => {
    expect(voir(fil().filter((x) => x.genre === 'question'))).toEqual(['main question Spec'])
  })

  it('les textes de la session principale, en une ligne', () => {
    const t = fil().filter((x) => x.genre === 'texte')
    expect(t[0].texte).toBe("Je regarde d'abord le code du parcours.")
    expect(t.every((x) => x.agent === 'main' && !x.texte.includes('\n'))).toBe(true)
  })

  it('les repères de la fiche : chaque Ruling une fois, même relu ou réécrit', () => {
    const r = fil().filter((x) => x.genre === 'repere')
    expect(r).toHaveLength(3)
    expect(r.every((x) => x.libelle === 'décision' && x.texte.startsWith('Ruling:'))).toBe(true)
    expect(r[1].texte).toMatch(/^Ruling: on borne la demande \(recipeCountFor\)/)
  })

  it('sans repères, le fil est complet quand même', () => {
    const l = fil([])
    expect(l.some((x) => x.genre === 'repere')).toBe(false)
    expect(l.filter((x) => x.genre === 'lance')).toHaveLength(2)
    expect(l.filter((x) => x.genre === 'commit')).toHaveLength(1)
  })

  it('un sous-agent de sorte précise garde sa sorte, numérotée', () => {
    const e = nouvelEtat()
    const lance = (id: string, sorte: string): string =>
      JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: 'Agent', input: { subagent_type: sorte, description: 'x' } }] } })
    expect(evenements([lance('a', 'code-reviewer'), lance('b', 'code-reviewer')], [], e).map((x) => x.agent)).toEqual([
      'code-reviewer·1',
      'code-reviewer·2',
    ])
  })

  it('un commit à la sortie habituelle donne son hash et son sujet', () => {
    expect(commitDe('git commit -m "x"', '[feat/y 1a2b3c4] fix: le sujet\n 1 file changed')).toEqual({
      hash: '1a2b3c4',
      sujet: 'fix: le sujet',
    })
    expect(commitDe('git status', '[feat/y 1a2b3c4] fix')).toBeNull()
  })

  it('la réponse à une question, reliée à son appel', () => {
    const r = fil().filter((x) => x.genre === 'question' || x.genre === 'reponse')
    expect(r.map((x) => [x.genre, x.texte])).toEqual([
      ['question', 'Spec'],
      ['reponse', 'Oui, go'],
    ])
    expect(r[0].appel).toBe(r[1].appel)
  })

  it('les commandes de test, et si leur sortie montre un échec', () => {
    const t = fil().filter((x) => x.genre === 'test' && x.agent === 'implement·1')
    expect(t[0].ok).toBe(false) // le test rouge d'abord
    expect(t.at(-1)?.ok).toBe(true)
    expect(testOk('All tests passed! 0 failed', false)).toBe(true)
    expect(testOk('Tests: 1 failed, 3 passed', false)).toBe(false)
    expect(testOk('ok', true)).toBe(false)
  })

  it('les documents de la fiche, écrits par Write ou par redirection, avec leurs tâches', () => {
    const e = nouvelEtat('/w')
    e.documents = [{ motif: 'docs/plans/*.md', libelle: 'Plan', compter: '^###\\s+Task\\s+(\\d+):' }]
    const plan = '# Plan\n### Task 1: a\n### Task 2: b\n```\n### Task 9: exemple\n```\n'
    const ecrire = JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'tool_use', id: 'w', name: 'Write', input: { file_path: '/w/docs/plans/p.md', content: plan } }] },
    })
    const bash = JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'tool_use', id: 'b', name: 'Bash', input: { command: `cat > ../docs/plans/q.md <<'EOF'\n${plan}EOF` } }] },
    })
    const d = evenements([ecrire, bash], [], e).filter((x) => x.genre === 'document')
    expect(d.map((x) => [x.libelle, x.chemin, x.taches])).toEqual([
      ['Plan', 'docs/plans/p.md', 2],
      ['Plan', 'docs/plans/q.md', 2],
    ])
    expect(redirections('echo x 2>&1 > "$W/a.md"; cat > out.txt; ls >> /dev/null')).toEqual(['out.txt'])
  })
})

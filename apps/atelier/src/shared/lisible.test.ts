import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { evenements, lier, nouvelEtat, type Evenement } from './fil.js'
import { libelleEtape, role, structurer, type Carte, type Chapitre } from './lisible.js'

const lire = (n: string): string[] =>
  readFileSync(join(import.meta.dirname, '__fixtures__', n), 'utf8').split('\n').filter(Boolean)
const meta = JSON.parse(readFileSync(join(import.meta.dirname, '__fixtures__', 'agent-implementer.meta.json'), 'utf8')) as {
  toolUseId: string
}

const ETAPES = { brainstorming: 'Entretien', 'writing-plans': 'Plan', 'subagent-driven-development': 'Code' }
const PLAN = { motif: 'docs/superpowers/plans/*.md', libelle: 'Plan', compter: '^#{2,4}\\s+Task\\s+(\\d+)\\s*:' }
const SPEC = { motif: 'docs/superpowers/specs/*.md', libelle: 'Spec' }

/** Le fil du vrai ticket (fixture), comme le processus principal le sert. */
function fil(documents = [PLAN, SPEC]): Evenement[] {
  const e = nouvelEtat('/Users/moi/.ignobles/worktrees/appli/tmv2mwp98')
  e.documents = documents
  const reperes = [{ motif: '^Ruling:', libelle: 'décision' }]
  const out = evenements(lire('session.jsonl'), reperes, e)
  lier(e, 'a8586ee19847a7bbb', meta.toolUseId)
  return [...out, ...evenements(lire('agent-implementer.jsonl'), reperes, e)]
}
const cartes = (c: Chapitre): Carte[] => c.faits.flatMap((f) => (f.genre === 'carte' ? [f.carte] : []))

describe('structurer, sur la vraie session', () => {
  const chapitres = structurer(fil(), { etapes: ETAPES })

  it('un chapitre par skill de la session principale, libellé par la fiche', () => {
    expect(chapitres.map((c) => [c.libelle, c.skill])).toEqual([
      ['Entretien', 'superpowers:brainstorming'],
      ['Plan', 'superpowers:writing-plans'],
      ['Code', 'superpowers:subagent-driven-development'],
    ])
    // Chacun finit où le suivant commence ; le dernier, à son dernier événement.
    expect(chapitres[0].fin).toBe(chapitres[1].debut)
    expect(chapitres[2].fin > chapitres[2].debut).toBe(true)
    expect(chapitres.every((c) => !c.enCours)).toBe(true)
  })

  it('sans table d’étapes, le nom de la skill sans son préfixe', () => {
    expect(structurer(fil()).map((c) => c.libelle)).toEqual([
      'brainstorming',
      'writing-plans',
      'subagent-driven-development',
    ])
  })

  it('les sous-agents en cartes, dans le chapitre où ils ont été lancés', () => {
    expect(chapitres.map((c) => cartes(c).map((x) => x.nom))).toEqual([[], [], ['implement·1', 'review·1']])
    const [impl, revue] = cartes(chapitres[2])
    expect(impl).toMatchObject({
      role: 'implementation',
      modele: 'sonnet',
      description: 'Implement Task 1: provider fix',
      duree: 53457,
      jetons: 42351,
    })
    expect(impl.fin).not.toBeNull()
    expect(revue).toMatchObject({ role: 'relecture', modele: 'opus' })
  })

  it('le résumé d’une carte : fichiers écrits, tests, commits', () => {
    const [impl] = cartes(chapitres[2])
    expect(impl.fichiers).toEqual(['app/test/session_creation_provider_test.dart'])
    expect(impl.tests).toBe('ok')
    expect(impl.commits).toEqual(['a6e2b4dc'])
    // Son détail, replié : ce qu'il a fait, à son nom seulement.
    expect(impl.actions.length).toBeGreaterThan(0)
    expect(impl.actions.every((a) => a.agent === 'implement·1')).toBe(true)
  })

  it('remontent sans déplier : la question et sa réponse, les documents, les décisions', () => {
    expect(chapitres[0].faits.map((f) => f.genre)).toEqual(['document', 'question'])
    expect(chapitres[0].faits[0]).toMatchObject({ libelle: 'Spec' })
    expect(chapitres[0].faits[1]).toMatchObject({ texte: 'Spec', reponse: 'Oui, go' })
    expect(chapitres[1].faits).toMatchObject([{ genre: 'document', libelle: 'Plan' }])
    expect(chapitres[2].decisions).toHaveLength(3)
  })

  it('le reste de la session principale est replié dans son chapitre', () => {
    const genres = new Set(chapitres.flatMap((c) => c.actions.map((a) => a.genre)))
    expect([...genres].every((g) => ['bash', 'ecrit', 'texte'].includes(g))).toBe(true)
    expect(chapitres.flatMap((c) => c.actions).every((a) => a.agent === 'main')).toBe(true)
    expect(chapitres[0].dernierTexte).toMatch(/^Je tiens la cause/)
  })

  it('sans documents dans la fiche, rien ne manque d’autre', () => {
    const c = structurer(fil([]))
    expect(c.flatMap((x) => x.faits).some((f) => f.genre === 'document')).toBe(false)
    expect(c.flatMap(cartes)).toHaveLength(2)
  })
})

describe('structurer, cas limites', () => {
  const ev = (quand: string, agent: string, genre: Evenement['genre'], texte: string, plus: Partial<Evenement> = {}): Evenement => ({
    quand: `2026-10-10T10:00:${quand}Z`,
    agent,
    genre,
    texte,
    ...plus,
  })

  it('ce qui précède la première skill va dans « Préparation »', () => {
    const c = structurer([ev('01', 'main', 'bash', 'ls'), ev('02', 'main', 'skill', 'x:un')])
    expect(c.map((x) => x.libelle)).toEqual(['Préparation', 'un'])
    expect(c[0].actions).toHaveLength(1)
  })

  it('un sous-agent qui travaille met son chapitre en cours, même un chapitre passé', () => {
    const c = structurer([
      ev('01', 'main', 'skill', 'x:un'),
      ev('02', 'impl·1', 'lance', 'lancé', { description: 'Implement A' }),
      ev('03', 'main', 'skill', 'x:deux'),
      ev('04', 'impl·1', 'bash', 'npm test'),
    ])
    expect(cartes(c[0]).map((x) => x.nom)).toEqual(['impl·1'])
    expect(cartes(c[0])[0].actions.map((a) => a.texte)).toEqual(['npm test'])
    expect(c.map((x) => x.enCours)).toEqual([true, false])
    expect(structurer([ev('01', 'main', 'skill', 'x:un')], { travaille: true })[0].enCours).toBe(true)
  })

  it('un test en échec laisse le résumé neutre', () => {
    const c = structurer([
      ev('01', 'a·1', 'lance', 'lancé'),
      ev('02', 'a·1', 'test', 'npm test', { ok: true }),
      ev('03', 'a·1', 'test', 'npm test', { ok: false }),
    ])
    expect(cartes(c[0])[0].tests).toBe('neutre')
  })

  it('le rôle se lit dans la sorte ou la description', () => {
    expect(role('code-reviewer', '')).toBe('relecture')
    expect(role('general-purpose', 'Implement Task 2')).toBe('implementation')
    expect(role('Explore', 'Find the router')).toBe('autre')
    expect(libelleEtape('superpowers:writing-plans', ETAPES)).toBe('Plan')
  })
})

describe('structurer, sur une session de démo', () => {
  const appel = (id: string, name: string, input: Record<string, unknown>, quand: string): string =>
    JSON.stringify({ type: 'assistant', timestamp: quand, message: { content: [{ type: 'tool_use', id, name, input }] } })
  const lignes = [
    appel('a1', 'mcp__atelier__demo_plan', { etapes: [{}, {}, {}] }, '2026-10-10T10:00:00Z'),
    appel('a2', 'mcp__atelier__demo_etape', { n: 1, statut: 'ok', note: 'la liste est juste' }, '2026-10-10T10:01:00Z'),
    appel('a3', 'mcp__atelier__demo_etape', { n: 2, statut: 'echec', note: 'une ligne à 0\nencore' }, '2026-10-10T10:02:00Z'),
  ]

  it('le plan de vérification et chaque étape remontent, sans déplier', () => {
    const [c] = structurer(evenements(lignes), {})
    expect(c.faits).toEqual([
      { genre: 'verification', quand: '2026-10-10T10:00:00Z', n: 0, statut: '', texte: 'Plan de vérification', etapes: 3 },
      { genre: 'verification', quand: '2026-10-10T10:01:00Z', n: 1, statut: 'ok', texte: 'la liste est juste', etapes: 0 },
      { genre: 'verification', quand: '2026-10-10T10:02:00Z', n: 2, statut: 'echec', texte: 'une ligne à 0', etapes: 0 },
    ])
  })
})

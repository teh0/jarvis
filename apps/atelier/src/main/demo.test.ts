import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { open, dbPath } from './db.js'
import {
  clore,
  consigneDemo,
  historiqueFiche,
  revenirAvant,
  demarrer,
  demosActives,
  demosDe,
  ecrireFicheProjet,
  etapesDe,
  ficheProjet,
  mettreEnFile,
  passerDevant,
  reprendreLesInterrompues,
} from './demo.js'
import { prochaine } from '../shared/demo.js'

// La méthode se lit dans le plugin, que seul Electron sait trouver.
vi.mock('./plugin.js', () => ({ methode: () => [] }))

// Une base de test, neuve pour ce fichier : `open` la migre au premier appel.
beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-demo-')), 'atelier.db')
})

describe('la fiche projet', () => {
  it('s’écrit et se relit ; une valeur de « voir » inconnue est vidée', () => {
    expect(ficheProjet('/p')).toBeNull()
    const f = ecrireFicheProjet('/p', {
      voir: 'navigateur',
      lancer: ' pnpm dev ',
      url: 'http://localhost:5173',
      entrer: '',
      verifier: 'pnpm test',
      garde_fous: 'la prod',
      livraison: ' tag app-v<version>, Codemagic ',
    })
    expect(f).toMatchObject({ voir: 'navigateur', lancer: 'pnpm dev', url: 'http://localhost:5173', essayee_le: null })
    expect(f.garde_fous).toBe('la prod')
    expect(f.livraison).toBe('tag app-v<version>, Codemagic')
    expect(ecrireFicheProjet('/p', { ...f, voir: 'fusée' as never }).voir).toBe('')
  })
})

describe('l’historique de la fiche', () => {
  it('garde chaque champ changé à la main, et sait revenir avant un changement', () => {
    const f = ecrireFicheProjet('/h', { voir: 'terminal', lancer: 'a', url: '', entrer: '', verifier: '', garde_fous: '', livraison: '' })
    ecrireFicheProjet('/h', { ...f, lancer: 'b', livraison: 'tag' })
    const h = historiqueFiche('/h')
    expect(h.map((e) => [e.champ, e.avant, e.apres, e.source])).toEqual([
      ['livraison', '', 'tag', 'main'],
      ['lancer', 'a', 'b', 'main'],
      ['lancer', '', 'a', 'main'],
      ['voir', '', 'terminal', 'main'],
    ])
    revenirAvant(h.find((e) => e.champ === 'lancer' && e.apres === 'b')!.id)
    expect(ficheProjet('/h')?.lancer).toBe('a')
    expect(historiqueFiche('/h')[0]).toMatchObject({ champ: 'lancer', avant: 'b', apres: 'a', source: 'main' })
  })
})

describe('la consigne de la démo', () => {
  it('porte la règle de l’atelier : ne pas casser ceux qui ont déjà le produit', () => {
    expect(consigneDemo()).toMatch(/ceux qui l'utilisent déjà/)
  })
})

describe('la file des démos, en base', () => {
  it('survit à un redémarrage : la démo interrompue repart en tête, à zéro', () => {
    const a = mettreEnFile('ta', 1)
    mettreEnFile('tb', 1)
    demarrer(a, 's-a')
    open(dbPath())
      .prepare("insert into demo_etape (demo, n, action, attendu, statut) values (?, 1, 'x', 'y', 'ok')")
      .run(a)
    expect(prochaine(demosActives())).toBeNull()

    // L'atelier redémarre.
    expect(reprendreLesInterrompues()).toBe(1)
    const l = demosActives()
    expect(l.find((d) => d.id === a)).toMatchObject({ etat: 'en_file', session: '', debut: null })
    expect(etapesDe(a)).toEqual([])
    expect(prochaine(l)?.ticket).toBe('ta')
  })

  it('« Lancer la démo maintenant » passe devant, sans couper celle qui tourne', () => {
    for (const d of demosActives()) clore(d.id, 'annulee')
    const x = mettreEnFile('tx', 1)
    mettreEnFile('ty', 1)
    demarrer(x)
    expect(passerDevant('tx')).toBe(false)
    mettreEnFile('tz', 1)
    expect(passerDevant('tz')).toBe(true)
    clore(x, 'passee')
    expect(prochaine(demosActives())?.ticket).toBe('tz')
  })

  it('un ticket sans démo en file en reçoit une, à la tentative suivante', () => {
    const d = mettreEnFile('tw', 1)
    clore(d, 'bloquee', 'fiche incomplète')
    expect(passerDevant('tw')).toBe(true)
    expect(demosDe('tw').map((x) => [x.tentative, x.etat])).toEqual([
      [1, 'bloquee'],
      [2, 'en_file'],
    ])
  })
})

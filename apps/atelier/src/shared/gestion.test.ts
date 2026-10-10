import { describe, expect, it } from 'vitest'
import { etatDeGestion } from './gestion.js'

const vivante = { aUneSession: true, terminee: false, vivante: true, occupee: false, sousAgents: 0, demarree: true, question: false, travailFini: false }

describe('etatDeGestion', () => {
  it('sans session de workflow, le ticket est à faire — brut compris', () => {
    expect(etatDeGestion({ ...vivante, aUneSession: false })).toBe('a_faire')
  })

  it('une question sans réponse : le ticket t’attend, même en plein tour', () => {
    expect(etatDeGestion({ ...vivante, occupee: true, question: true })).toBe('t_attend')
  })

  it('une session vivante qui répond : en cours', () => {
    expect(etatDeGestion({ ...vivante, occupee: true })).toBe('en_cours')
  })

  it('une session vivante qui a rendu la main : elle t’attend', () => {
    expect(etatDeGestion(vivante)).toBe('t_attend')
  })

  it('une session qui vient de naître et n’a pas encore répondu : en cours', () => {
    expect(etatDeGestion({ ...vivante, demarree: false })).toBe('en_cours')
  })

  it('une session terminée : à vérifier', () => {
    expect(etatDeGestion({ ...vivante, vivante: false, terminee: true })).toBe('a_verifier')
  })

  it('le workflow a fini toutes ses tâches et rend la main : à vérifier', () => {
    expect(etatDeGestion({ ...vivante, travailFini: true })).toBe('a_verifier')
  })

  it('toutes les tâches finies mais encore en train de répondre : en cours', () => {
    expect(etatDeGestion({ ...vivante, travailFini: true, occupee: true })).toBe('en_cours')
  })

  it('toutes les tâches finies mais une question en attente : elle t’attend', () => {
    expect(etatDeGestion({ ...vivante, travailFini: true, question: true })).toBe('t_attend')
  })

  it('vivante, au repos, mais un sous-agent travaille : en cours', () => {
    expect(etatDeGestion({ ...vivante, sousAgents: 1 })).toBe('en_cours')
  })

  it('toutes les tâches notées finies mais un sous-agent encore au travail : en cours', () => {
    expect(etatDeGestion({ ...vivante, travailFini: true, sousAgents: 1 })).toBe('en_cours')
  })

  it('un sous-agent actif ne cache pas une question', () => {
    expect(etatDeGestion({ ...vivante, sousAgents: 2, question: true })).toBe('t_attend')
  })

  it('un sous-agent noté actif dans une session au terminal mort : elle t’attend', () => {
    expect(etatDeGestion({ ...vivante, vivante: false, sousAgents: 1 })).toBe('t_attend')
  })

  it('une session ouverte dont le terminal est mort est en pause : elle t’attend', () => {
    expect(etatDeGestion({ ...vivante, vivante: false })).toBe('t_attend')
  })
})

describe('etatDeGestion, avec la démo (décision 015)', () => {
  const fini = { ...vivante, travailFini: true }
  it('le code fini ne suffit plus : la démo à venir garde le ticket en cours', () => {
    expect(etatDeGestion({ ...fini, demo: { etat: 'a_venir' } })).toBe('en_cours')
  })
  it('démo en file ou en cours : en cours, même si le workflow a rendu la main', () => {
    expect(etatDeGestion({ ...fini, demo: { etat: 'en_file' } })).toBe('en_cours')
    expect(etatDeGestion({ ...vivante, demo: { etat: 'en_cours' } })).toBe('en_cours')
  })
  it('« à vérifier » seulement quand la démo est passée', () => {
    expect(etatDeGestion({ ...fini, demo: { etat: 'passee' } })).toBe('a_verifier')
    expect(etatDeGestion({ ...vivante, vivante: false, terminee: true, demo: { etat: 'passee' } })).toBe('a_verifier')
  })
  it('démo bloquée, ou ratée deux fois : elle t’attend', () => {
    expect(etatDeGestion({ ...fini, demo: { etat: 't_attend' } })).toBe('t_attend')
  })
  it('session de démo au repos sans avoir tout rapporté : elle t’attend', () => {
    expect(etatDeGestion({ ...fini, demo: { etat: 'au_repos' } })).toBe('t_attend')
  })
  it('retour au code : en cours, que le workflow ait déjà repris ou non', () => {
    expect(etatDeGestion({ ...fini, demo: { etat: 'retour_code' } })).toBe('en_cours')
    expect(etatDeGestion({ ...vivante, occupee: true, demo: { etat: 'retour_code' } })).toBe('en_cours')
  })
  it('une question de la démo passe devant tout', () => {
    expect(etatDeGestion({ ...fini, question: true, demo: { etat: 'en_cours' } })).toBe('t_attend')
  })
  it('le workflow qui retravaille après une démo passée : en cours', () => {
    expect(etatDeGestion({ ...vivante, occupee: true, demo: { etat: 'passee' } })).toBe('en_cours')
  })
  it('un ticket sans démo se lit comme avant', () => {
    expect(etatDeGestion({ ...fini, demo: { etat: 'aucune' } })).toBe('a_verifier')
  })
})

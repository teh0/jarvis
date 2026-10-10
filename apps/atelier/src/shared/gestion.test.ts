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

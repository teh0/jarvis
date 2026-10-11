import { describe, expect, it } from 'vitest'
import { boardStateOf } from './gestion.js'

const alive = { hasSession: true, ended: false, alive: true, busy: false, subagents: 0, started: true, question: false, workDone: false }

describe('etatDeGestion', () => {
  it('sans session de workflow, le ticket est à faire — brut compris', () => {
    expect(boardStateOf({ ...alive, hasSession: false })).toBe('a_faire')
  })

  it('une question sans réponse : le ticket t’attend, même en plein tour', () => {
    expect(boardStateOf({ ...alive, busy: true, question: true })).toBe('t_attend')
  })

  it('une session vivante qui répond : en cours', () => {
    expect(boardStateOf({ ...alive, busy: true })).toBe('en_cours')
  })

  it('une session vivante qui a rendu la main : elle t’attend', () => {
    expect(boardStateOf(alive)).toBe('t_attend')
  })

  it('une session qui vient de naître et n’a pas encore répondu : en cours', () => {
    expect(boardStateOf({ ...alive, started: false })).toBe('en_cours')
  })

  it('une session terminée : à vérifier', () => {
    expect(boardStateOf({ ...alive, alive: false, ended: true })).toBe('a_verifier')
  })

  it('le workflow a fini toutes ses tâches et rend la main : à vérifier', () => {
    expect(boardStateOf({ ...alive, workDone: true })).toBe('a_verifier')
  })

  it('toutes les tâches finies mais encore en train de répondre : en cours', () => {
    expect(boardStateOf({ ...alive, workDone: true, busy: true })).toBe('en_cours')
  })

  it('toutes les tâches finies mais une question en attente : elle t’attend', () => {
    expect(boardStateOf({ ...alive, workDone: true, question: true })).toBe('t_attend')
  })

  it('vivante, au repos, mais un sous-agent travaille : en cours', () => {
    expect(boardStateOf({ ...alive, subagents: 1 })).toBe('en_cours')
  })

  it('toutes les tâches notées finies mais un sous-agent encore au travail : en cours', () => {
    expect(boardStateOf({ ...alive, workDone: true, subagents: 1 })).toBe('en_cours')
  })

  it('un sous-agent actif ne cache pas une question', () => {
    expect(boardStateOf({ ...alive, subagents: 2, question: true })).toBe('t_attend')
  })

  it('un sous-agent noté actif dans une session au terminal mort : elle t’attend', () => {
    expect(boardStateOf({ ...alive, alive: false, subagents: 1 })).toBe('t_attend')
  })

  it('une session ouverte dont le terminal est mort est en pause : elle t’attend', () => {
    expect(boardStateOf({ ...alive, alive: false })).toBe('t_attend')
  })
})

describe('etatDeGestion, avec la démo (décision 015)', () => {
  const finished = { ...alive, workDone: true }
  it('le code fini ne suffit plus : la démo à venir garde le ticket en cours', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'a_venir' } })).toBe('en_cours')
  })
  it('démo en file ou en cours : en cours, même si le workflow a rendu la main', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'en_file' } })).toBe('en_cours')
    expect(boardStateOf({ ...alive, demo: { state: 'en_cours' } })).toBe('en_cours')
  })
  it('« à vérifier » seulement quand la démo est passée', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'passee' } })).toBe('a_verifier')
    expect(boardStateOf({ ...alive, alive: false, ended: true, demo: { state: 'passee' } })).toBe('a_verifier')
  })
  it('démo bloquée, ou ratée deux fois : elle t’attend', () => {
    expect(boardStateOf({ ...finished, demo: { state: 't_attend' } })).toBe('t_attend')
  })
  it('session de démo au repos sans avoir tout rapporté : elle t’attend', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'au_repos' } })).toBe('t_attend')
  })
  it('retour au code : en cours, que le workflow ait déjà repris ou non', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'retour_code' } })).toBe('en_cours')
    expect(boardStateOf({ ...alive, busy: true, demo: { state: 'retour_code' } })).toBe('en_cours')
  })
  it('une question de la démo passe devant tout', () => {
    expect(boardStateOf({ ...finished, question: true, demo: { state: 'en_cours' } })).toBe('t_attend')
  })
  it('le workflow qui retravaille après une démo passée : en cours', () => {
    expect(boardStateOf({ ...alive, busy: true, demo: { state: 'passee' } })).toBe('en_cours')
  })
  it('un ticket sans démo se lit comme avant', () => {
    expect(boardStateOf({ ...finished, demo: { state: 'aucune' } })).toBe('a_verifier')
  })
})

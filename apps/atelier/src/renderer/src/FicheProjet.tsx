import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Etat } from '@/components/langage/etat'
import { TempsRelatif } from '@/components/langage/divers'
import { Cadre, LigneReglage } from '@/components/langage/reglage'
import {
  CHAMPS_FICHE,
  NOMS_VOIR,
  VOIR,
  secretEnClair,
  type FicheProjet as Fiche,
  type ModificationFiche,
  type Voir,
} from '../../shared/demo'

type Champs = Pick<Fiche, 'view' | 'launch' | 'url' | 'sign_in' | 'verify' | 'guardrails' | 'release_process'>
const VIDE: Champs = { view: '', launch: '', url: '', sign_in: '', verify: '', guardrails: '', release_process: '' }

/**
 * La fiche d'un projet (décision 012), au gabarit des réglages : ce que l'IA
 * doit savoir pour lancer l'app, la voir, y entrer, la vérifier et ne pas
 * l'abîmer. La première démo du projet la remplit avec toi et l'essaie ; ici on
 * la lit et on la corrige.
 *
 * Un seul champ fixe, « Voir », parce que l'atelier ouvre le panneau qui va
 * avec ; le reste est du texte libre (décision 014).
 */
export default function FicheProjet({ projet }: { projet: string }): React.JSX.Element {
  const [fiche, setFiche] = useState<Fiche | null>(null)
  const [champs, setChamps] = useState<Champs>(VIDE)
  const [touche, setTouche] = useState(false)
  const [lu, setLu] = useState(false)
  const [historique, setHistorique] = useState<(ModificationFiche & { qui: string })[]>([])
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let vivant = true
    // Un atelier lancé avant l'historique n'a pas l'appel : la fiche s'affiche sans.
    void (window.atelier.historiqueFiche?.(projet) ?? Promise.resolve([])).then((h) => vivant && setHistorique(h))
    void window.atelier.ficheProjet(projet).then((f) => {
      if (!vivant) return
      setFiche(f)
      setChamps(f ? { view: f.view, launch: f.launch, url: f.url, sign_in: f.sign_in, verify: f.verify, guardrails: f.guardrails, release_process: f.release_process ?? '' } : VIDE)
      setLu(true)
    })
    return () => {
      vivant = false
    }
  }, [projet, version])

  const changer = (k: keyof Champs, v: string): void => {
    setChamps((c) => ({ ...c, [k]: v }))
    setTouche(true)
  }
  const secret = Object.values(champs).some((v) => secretEnClair(v))
  const enregistrer = (): void => {
    void window.atelier.ecrireFicheProjet(projet, champs).then(() => {
      setTouche(false)
      setVersion((v) => v + 1)
    })
  }

  if (!lu) return <Cadre className="h-40">{null}</Cadre>

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!secret) enregistrer()
      }}
    >
      <Cadre>
        <LigneReglage
          libelle="État"
          description={
            fiche?.tried_at
              ? fiche.trial || 'Essayée par une démo'
              : 'La première démo du projet la remplit avec toi, et l’essaie avant de l’enregistrer.'
          }
        >
          {fiche?.tried_at ? (
            <>
              <Etat etat="fini" libelle="Essayée" />
              <TempsRelatif date={fiche.tried_at} />
            </>
          ) : (
            <Etat etat="en_attente" libelle={fiche ? 'Jamais essayée' : 'À écrire'} />
          )}
        </LigneReglage>

        <LigneReglage libelle="Voir" description="Où la démo montre le résultat : l'atelier ouvre le panneau qui va avec.">
          <Select value={champs.view || undefined} onValueChange={(v) => changer('view', v as Voir)}>
            <SelectTrigger size="sm" className="w-48 text-ui data-[size=sm]:h-7" aria-label="Où voir le résultat">
              <SelectValue placeholder="Non dit" />
            </SelectTrigger>
            <SelectContent>
              {VOIR.map((v) => (
                <SelectItem key={v} value={v} className="text-ui">
                  {NOMS_VOIR[v]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </LigneReglage>

        {champs.view === 'browser' && (
          <>
            <LigneReglage libelle="Adresse" description="Ce qu'on ouvre une fois l'app lancée." />
            <div className="px-3 pb-2">
              <Input
                value={champs.url}
                onChange={(e) => changer('url', e.target.value)}
                placeholder="http://localhost:5173"
                aria-label="Adresse"
                className="h-7 font-mono text-note md:text-note"
              />
            </div>
          </>
        )}

        {CHAMPS_FICHE.map((c) => (
          <div key={c.id}>
            <LigneReglage
              libelle={c.nom}
              description={c.id === 'sign_in' ? `${c.aide}. Aucun secret : dis où le trouver.` : c.aide}
            />
            <div className="px-3 pb-2">
              <Textarea
                value={champs[c.id]}
                onChange={(e) => changer(c.id, e.target.value)}
                aria-label={c.nom}
                aria-invalid={secretEnClair(champs[c.id]) || undefined}
                rows={2}
                className="min-h-14 resize-none py-1.5"
              />
              {secretEnClair(champs[c.id]) && (
                <p className="mt-1 text-note text-etat-danger-texte">
                  Un secret est écrit en clair. Écris où le trouver (.env.local, trousseau), pas le secret.
                </p>
              )}
            </div>
          </div>
        ))}

        <div className="flex h-11 items-center justify-end gap-2 px-3">
          {fiche && (
            <span className="mr-auto text-note text-muted-foreground">
              Modifiée <TempsRelatif date={fiche.updated_at} className="inline" />
            </span>
          )}
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!touche || secret}>
            Enregistrer
          </Button>
        </div>
      </Cadre>

      {/* Ce qui a changé, et qui l'a proposé : rien ne change sans ton accord,
          mais on accepte parfois trop vite. Revenir ajoute une ligne. */}
      {historique.length > 0 && (
        <section className="mt-6 flex flex-col gap-2">
          <h3 className="text-ui font-medium">Historique</h3>
          <Cadre>
            {historique.map((m) => {
              const nom = m.field === 'voir' ? 'Voir' : (CHAMPS_FICHE.find((c) => c.id === m.field)?.nom ?? m.field)
              return (
                <div key={m.id} className="group flex min-h-8 items-center gap-3 px-3 py-1.5 text-ui">
                  <span className="w-24 shrink-0 font-medium">{nom}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-note" title={m.value_after}>
                      {m.value_after || <span className="text-muted-foreground">(vidé)</span>}
                    </span>
                    {m.reason && <span className="block truncate text-note text-muted-foreground">{m.reason}</span>}
                  </span>
                  <span className="shrink-0 text-note text-muted-foreground">{m.qui}</span>
                  <TempsRelatif date={m.at} className="w-16 text-right" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-note opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    title={m.value_before ? `Revenir à : ${m.value_before}` : 'Revenir au champ vide'}
                    onClick={() => void window.atelier.revenirAvantModification(m.id).then(() => setVersion((v) => v + 1))}
                  >
                    Revenir avant
                  </Button>
                </div>
              )
            })}
          </Cadre>
        </section>
      )}
    </form>
  )
}

import { useEffect, useState } from 'react'
import { SquareArrowOutUpRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TempsRelatif } from '@/components/langage/divers'
import { Cadre, LigneReglage, LigneVide } from '@/components/langage/reglage'
import { estLienFigma, nomDuLien, visUneFrame, type FichierFigma } from '../../shared/outils'
import { fichiersFigma, figmaDisponible } from './lib/figma'

/**
 * Les fichiers Figma d'un projet (Réglages › Projet › Figma) : un nom et un
 * lien par ligne. L'onglet Figma d'un ticket s'ouvre sur le premier quand le
 * ticket n'a pas d'écran à lui, et l'agent les lit avec le ticket.
 */
export default function FigmaProjet({
  projet,
  onCount,
}: {
  projet: string
  onCount?: (n: number) => void
}): React.JSX.Element {
  const [liste, setListe] = useState<FichierFigma[] | null>(null)
  const [nom, setNom] = useState('')
  const [lien, setLien] = useState('')
  const [panne, setPanne] = useState('')

  useEffect(() => {
    let vivant = true
    void fichiersFigma(projet).then((l) => {
      if (!vivant) return
      setListe(l)
      onCount?.(l.length)
    })
    return () => {
      vivant = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projet])

  const poser = (l: FichierFigma[]): void => {
    setListe(l)
    onCount?.(l.length)
  }

  const lienValide = estLienFigma(lien)
  const ajouter = (): void => {
    if (!lienValide) return
    setPanne('')
    void window.atelier
      .ajouterFigma(projet, nom.trim() || nomDuLien(lien), lien.trim())
      .then((l) => {
        poser(l)
        setNom('')
        setLien('')
      })
      .catch((e: Error) => setPanne(e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')))
  }

  if (!figmaDisponible())
    return (
      <Cadre>
        <LigneVide>Redémarre l’atelier pour lier des fichiers Figma.</LigneVide>
      </Cadre>
    )

  return (
    <Cadre>
      {(liste ?? []).map((f) => (
        <LigneReglage
          key={f.id}
          libelle={f.name}
          description={
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-mono" title={f.link}>
                {f.link.replace(/^https:\/\/(www\.)?/, '')}
              </span>
              <span className="shrink-0">{visUneFrame(f.link) ? 'un écran' : 'tout le fichier'}</span>
              <span className="shrink-0">
                · ajouté <TempsRelatif date={f.added_at} className="inline" />
              </span>
            </span>
          }
        >
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            title="Ouvrir dans Figma"
            aria-label={`Ouvrir ${f.name} dans Figma`}
            onClick={() => window.open(f.link, '_blank')}
          >
            <SquareArrowOutUpRight className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            title="Retirer ce fichier du projet"
            aria-label={`Retirer ${f.name}`}
            onClick={() =>
              void window.atelier.retirerFigma(f.id).then(() => poser((liste ?? []).filter((x) => x.id !== f.id)))
            }
          >
            <X className="size-3.5" />
          </Button>
        </LigneReglage>
      ))}
      {liste && liste.length === 0 && <LigneVide>Aucun fichier Figma lié.</LigneVide>}
      {!liste && <LigneVide>Lecture…</LigneVide>}
      <form
        className="flex items-center gap-2 px-3 py-2"
        onSubmit={(e) => {
          e.preventDefault()
          ajouter()
        }}
      >
        <Input
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          placeholder={lienValide ? nomDuLien(lien) : 'Nom'}
          aria-label="Nom du fichier"
          className="h-7 w-44 text-ui md:text-ui"
        />
        <Input
          value={lien}
          onChange={(e) => {
            setLien(e.target.value)
            setPanne('')
          }}
          placeholder="https://www.figma.com/design/…"
          aria-label="Lien Figma"
          aria-invalid={(lien.trim() !== '' && !lienValide) || undefined}
          className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
        />
        <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!lienValide}>
          Ajouter
        </Button>
      </form>
      {(panne || (lien.trim() !== '' && !lienValide)) && (
        <p className="px-3 pb-2 text-note text-etat-danger-texte">
          {panne || 'Un lien figma.com/design, /file ou /proto.'}
        </p>
      )}
    </Cadre>
  )
}

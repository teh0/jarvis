import { useEffect, useState } from 'react'
import { ArrowLeft, CircleAlert } from 'lucide-react'
import type { EtatGh, Editeur } from '../../partage/types'
import { STACKS } from '../../partage/stacks'
import CompteGitHub from './CompteGitHub'
import Logo from './Logo'
import Chemin from './Chemin'
import { useTheme, type Theme as TypeTheme } from '@/components/theme'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from '@/components/ui/sidebar'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type Section = 'apparence' | 'github' | 'skills' | 'dossiers' | 'editeurs'

const SECTIONS: { id: Section; titre: string; groupe: string }[] = [
  { id: 'apparence', titre: 'Apparence', groupe: "L'atelier" },
  { id: 'github', titre: 'Compte GitHub', groupe: 'Connexions' },
  { id: 'skills', titre: 'Les skills', groupe: 'Les agents' },
  { id: 'dossiers', titre: 'Où chercher les dépôts', groupe: 'La machine' },
  { id: 'editeurs', titre: 'Les éditeurs', groupe: 'La machine' },
]

export default function Reglages({
  fermer,
  gh,
  rechargerGh,
  rechargerProjets,
}: {
  fermer: () => void
  gh: EtatGh | null
  rechargerGh: () => void
  rechargerProjets: () => void
}): React.JSX.Element {
  const [section, setSection] = useState<Section>('apparence')
  const groupes = [...new Set(SECTIONS.map((s) => s.groupe))]

  return (
    <SidebarProvider className="min-h-0 flex-1">
      <Sidebar collapsible="none" className="border-r">
        <SidebarHeader className="p-0">
          <Button variant="ghost" onClick={fermer} className="h-11 justify-start rounded-none border-b">
            <ArrowLeft />
            Retour à l&apos;atelier
          </Button>
        </SidebarHeader>
        <SidebarContent>
          {groupes.map((g) => (
            <SidebarGroup key={g}>
              <SidebarGroupLabel>{g}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {SECTIONS.filter((s) => s.groupe === g).map((s) => (
                    <SidebarMenuItem key={s.id}>
                      <SidebarMenuButton isActive={s.id === section} onClick={() => setSection(s.id)}>
                        {s.titre}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
      </Sidebar>

      <SidebarInset className="min-h-0 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-8 py-7">
          {section === 'apparence' && <Apparence />}
          {section === 'github' && (
            <Bloc
              titre="Compte GitHub"
              quoi="Les agents héritent de ce compte pour lire les issues et ouvrir les PR."
            >
              <CompteGitHub gh={gh} recharger={rechargerGh} />
            </Bloc>
          )}
          {section === 'skills' && <Skills />}
          {section === 'dossiers' && <Dossiers rechargerProjets={rechargerProjets} />}
          {section === 'editeurs' && <Editeurs />}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

function Bloc({
  titre,
  quoi,
  children,
}: {
  titre: string
  quoi: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <>
      <h1 className="text-[28px] font-medium leading-tight">{titre}</h1>
      <p className="mb-6 mt-2 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">{quoi}</p>
      {children}
    </>
  )
}

function Apparence(): React.JSX.Element {
  const { theme, poser } = useTheme()
  return (
    <Bloc
      titre="Apparence"
      quoi="« Celui du système » suit le réglage du Mac, et change avec lui au cours de la journée."
    >
      <div className="flex flex-col gap-2">
        <Label>Thème</Label>
        <ToggleGroup
          type="single"
          variant="outline"
          value={theme}
          onValueChange={(v) => v && poser(v as TypeTheme)}
          className="w-fit"
        >
          <ToggleGroupItem value="clair" className="px-4">
            Clair
          </ToggleGroupItem>
          <ToggleGroupItem value="sombre" className="px-4">
            Sombre
          </ToggleGroupItem>
          <ToggleGroupItem value="systeme" className="px-4">
            Celui du système
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    </Bloc>
  )
}

function Skills(): React.JSX.Element {
  const [poses, setPoses] = useState<{ nom: string; ou: string }[] | null>(null)
  useEffect(() => {
    window.atelier.skillsPoses().then(setPoses)
  }, [])

  const noms = new Set((poses ?? []).map((s) => s.nom))
  const manquants = Object.entries(STACKS).filter(([, f]) => f.skill !== '—' && !noms.has(f.skill))

  return (
    <Bloc
      titre="Les skills"
      quoi="Un agent charge le skill de la stack sur laquelle il travaille. Un skill absent, et il travaillera sans mode d'emploi."
    >
      {manquants.length > 0 && (
        <Alert variant="destructive" className="mb-5">
          <CircleAlert />
          <AlertTitle>
            {manquants.length} stack{manquants.length > 1 ? 's' : ''} sans skill
          </AlertTitle>
          <AlertDescription>
            <div className="flex flex-col gap-1.5">
              {manquants.map(([stack, f]) => (
                <div key={stack} className="flex items-center gap-2.5 text-[13px]">
                  <Logo stack={stack} taille={14} />
                  <span>{stack}</span>
                  <code className="font-mono text-xs opacity-80">{f.skill}</code>
                </div>
              ))}
            </div>
          </AlertDescription>
        </Alert>
      )}

      <Card className="overflow-hidden py-0">
        <Table>
          <TableBody>
            {(poses ?? []).map((s) => (
              <TableRow key={s.nom}>
                <TableCell className="font-mono text-[13px]">{s.nom}</TableCell>
                <TableCell className="text-right text-[11px] text-muted-foreground">{s.ou}</TableCell>
              </TableRow>
            ))}
            {poses && poses.length === 0 && (
              <TableRow>
                <TableCell className="text-sm text-muted-foreground">Aucun skill posé.</TableCell>
              </TableRow>
            )}
            {!poses && (
              <TableRow>
                <TableCell className="text-sm text-muted-foreground">Lecture…</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </Bloc>
  )
}

function Dossiers({ rechargerProjets }: { rechargerProjets: () => void }): React.JSX.Element {
  const [racines, setRacines] = useState<string[] | null>(null)
  const [ajout, setAjout] = useState('')
  useEffect(() => {
    window.atelier.racines().then(setRacines)
  }, [])

  const poser = (l: string[]): void => {
    window.atelier.poserRacines(l).then((r) => {
      setRacines(r)
      rechargerProjets()
    })
  }

  return (
    <Bloc
      titre="Où chercher les dépôts"
      quoi="Les dossiers parcourus quand tu ajoutes un projet. L'app s'arrête au premier .git d'une branche : un dépôt n'en contient pas un autre."
    >
      <Card className="overflow-hidden py-0">
        <Table>
          <TableBody>
            {(racines ?? []).map((r) => (
              <TableRow key={r}>
                <TableCell>
                  <Chemin chemin={r} />
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => poser((racines ?? []).filter((x) => x !== r))}
                  >
                    Retirer
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!racines && (
              <TableRow>
                <TableCell className="text-sm text-muted-foreground">Lecture…</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <div className="mt-3 flex flex-wrap gap-2">
        <Input
          value={ajout}
          onChange={(e) => setAjout(e.target.value)}
          placeholder="/Users/…/un-dossier"
          className="min-w-0 flex-1 font-mono"
        />
        <Button
          disabled={!ajout.trim()}
          onClick={() => {
            poser([...(racines ?? []), ajout.trim()])
            setAjout('')
          }}
        >
          Ajouter
        </Button>
      </div>
    </Bloc>
  )
}

function Editeurs(): React.JSX.Element {
  const [liste, setListe] = useState<Editeur[] | null>(null)
  useEffect(() => {
    window.atelier.editeurs().then(setListe)
  }, [])
  return (
    <Bloc
      titre="Les éditeurs"
      quoi="Ceux trouvés sur cette machine. Ils apparaissent dans le menu d'un chemin, pour ouvrir un dossier d'un clic."
    >
      <Card className="overflow-hidden py-0">
        <Table>
          <TableBody>
            {(liste ?? []).map((e) => (
              <TableRow key={e.id}>
                <TableCell className="text-[13px] font-medium">{e.nom}</TableCell>
                <TableCell className="text-right font-mono text-[11px] text-muted-foreground">
                  {e.chemin.replace('/Applications/', '')}
                </TableCell>
              </TableRow>
            ))}
            {liste && liste.length === 0 && (
              <TableRow>
                <TableCell className="text-sm text-muted-foreground">
                  Aucun éditeur connu n&apos;est installé.
                </TableCell>
              </TableRow>
            )}
            {!liste && (
              <TableRow>
                <TableCell className="text-sm text-muted-foreground">Lecture…</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </Bloc>
  )
}

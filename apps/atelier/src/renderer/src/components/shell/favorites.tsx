import type { HomeData } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { ProjectSquare } from '@/components/project/projectSquare'
import { ChannelMenu } from '@/components/shell/channelMenu'
import { Category, ChannelRow, RailItem } from '@/components/shell/rows'
import { favoriteChannels, type HomeChannel, type Talk } from '@/components/shell/lists'
import type { Place } from '@/components/shell/place'
import { useFavorites } from '@/lib/favorites'

/**
 * The sidebar's « Favoris » (Theo, 2026-12-09), under what waits on you: the missions and discussions marked from their
 * right click, whichever their project, in the order they were marked, each its project's square, its red count or its
 * working dot; the same right click takes one out. Nothing marked, nothing shown. Folded into the rail, their squares.
 */
export function Favorites({
  home,
  talks,
  place,
  titleOf,
  onOpen,
  onDeleted,
  rail = false,
  rule,
}: {
  home: HomeData | null
  talks: Talk[]
  place: Place
  /** its tooltip: its name and where it lives */
  titleOf: (s: HomeChannel) => string
  onOpen: (project: string, session: string) => void
  onDeleted: () => void
  rail?: boolean
  /** in the rail, the rule above them */
  rule?: React.ReactNode
}): React.JSX.Element | null {
  const favorites = favoriteChannels(home, talks, useFavorites())
  if (favorites.length === 0) return null
  const rows = favorites.map((s) => {
    const selected = place.kind === 'channel' && place.session === s.session
    const open = (): void => onOpen(s.project, s.session)
    return (
      <ChannelMenu key={s.key} project={s.project} session={s.session} kind={s.kind} name={s.title || t('shell.untitled')} onDeleted={onDeleted}>
        {rail ? (
          <RailItem mark={<ProjectSquare project={s.project} name={s.projectName} size={20} radius="5px" plain />} label={titleOf(s)} selected={selected} waiting={s.waiting} onClick={open} />
        ) : (
          <ChannelRow
            mark={<ProjectSquare project={s.project} name={s.projectName} size={16} radius="4px" plain />}
            name={s.title || t('shell.untitled')}
            twin={s.twin}
            title={titleOf(s)}
            selected={selected}
            waiting={s.waiting}
            working={s.working}
            onClick={open}
          />
        )}
      </ChannelMenu>
    )
  })
  return rail ? (
    <>
      {rule}
      {rows}
    </>
  ) : (
    <Category id="sidebar.favorites" name={t('shell.group.favorites')}>
      {rows}
    </Category>
  )
}

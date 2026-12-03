import Link from 'next/link'
import { CaretRight, Clock, UsersThree } from '@phosphor-icons/react/dist/ssr'
import { lessonOf, slots, time } from '@/lib/data'

export default function Home() {
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <h1 className="font-display text-title">Aujourd'hui</h1>
      <p className="mt-1 text-muted-foreground">Marée basse à 12h40 · vent 9 nœuds</p>

      <ul className="mt-6 divide-y divide-border border-y border-border">
        {slots.map((slot) => {
          const lesson = lessonOf(slot)
          const left = slot.places - slot.booked
          return (
            <li key={slot.id}>
              <Link href={`/reserver/${slot.id}`} className="flex items-center gap-3 py-3">
                <Clock size={20} className="text-muted-foreground" />
                <div className="flex-1">
                  <p className="text-label">
                    {time(slot.startsAt)} · {lesson.name}
                  </p>
                  <p className="flex items-center gap-1 text-caption text-muted-foreground">
                    <UsersThree size={16} />
                    {left === 0 ? 'Complet' : `${left} place${left > 1 ? 's' : ''}`} · {slot.instructor}
                  </p>
                </div>
                <CaretRight size={20} className="text-muted-foreground" />
              </Link>
            </li>
          )
        })}
      </ul>
    </main>
  )
}

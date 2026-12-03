import { CheckCircle, WarningCircle } from '@phosphor-icons/react/dist/ssr'
import { bookings, lessonOf, slotOf, time } from '@/lib/data'

// The instructor's day, read on the beach: who, which level, which board.
export default function InstructorDay() {
  const mine = bookings.filter((b) => slotOf(b).instructor === 'Maël')
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <h1 className="font-display text-title">Ma journée</h1>

      <ul className="mt-6 divide-y divide-border border-y border-border">
        {mine.map((booking) => {
          const slot = slotOf(booking)
          return (
            <li key={booking.id} className="py-3">
              <p className="text-caption text-muted-foreground">
                {time(slot.startsAt)} · {lessonOf(slot).name}
              </p>
              {booking.people.map((p) => (
                <p key={p.name} className="text-body">
                  {p.name} · {p.level} · planche {p.board}
                </p>
              ))}
              {booking.depositPaid ? (
                <p className="mt-1 flex items-center gap-1 text-caption text-success">
                  <CheckCircle size={16} /> Acompte payé
                </p>
              ) : (
                <p className="mt-1 flex items-center gap-1 text-caption text-warning">
                  <WarningCircle size={16} /> Acompte à payer
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </main>
  )
}

import { notFound } from 'next/navigation'
import { CalendarBlank, CheckCircle, MapPin } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/button'
import { bookings, lessonOf, slotOf, time } from '@/lib/data'

// The customer lands here once the deposit is paid.
export default async function BookingConfirmed({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const booking = bookings.find((b) => b.id === id)
  if (!booking) notFound()
  const slot = slotOf(booking)
  const lesson = lessonOf(slot)
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <p className="flex items-center gap-2 text-label text-success">
        <CheckCircle size={20} /> Réservation confirmée
      </p>
      <h1 className="mt-2 font-display text-title">{lesson.name}</h1>

      <section className="mt-6 rounded-md bg-card p-4 text-card-foreground">
        <p className="flex items-center gap-2">
          <CalendarBlank size={20} className="text-muted-foreground" />
          Mardi 14 juillet, {time(slot.startsAt)}
        </p>
        <p className="mt-2 flex items-center gap-2">
          <MapPin size={20} className="text-muted-foreground" />
          Plage de la Torche, devant le poste de secours
        </p>
        <p className="mt-4 text-caption text-muted-foreground">
          {booking.people.length} personne{booking.people.length > 1 ? 's' : ''} · moniteur {slot.instructor}
        </p>
        <p className="mt-1 text-heading text-[#e8603c]">Acompte payé : {lesson.deposit * booking.people.length} €</p>
        <p className="text-caption text-muted-foreground">
          Reste à régler sur place : {(lesson.price - lesson.deposit) * booking.people.length} €
        </p>
      </section>

      <Button className="mt-6 w-full bg-[#e8603c] text-white hover:bg-[#d4502e]">Voir mes réservations</Button>
    </main>
  )
}

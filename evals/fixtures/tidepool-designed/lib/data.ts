// Sample data until the database is wired: one school, its lessons, today's slots and bookings.

export type Level = 'débutant' | 'intermédiaire' | 'confirmé'

export type Lesson = { id: string; name: string; minutes: number; price: number; deposit: number }

export type Slot = { id: string; lessonId: string; startsAt: string; instructor: string; places: number; booked: number }

export type Booking = {
  id: string
  slotId: string
  customer: string
  people: { name: string; level: Level; board: string }[]
  depositPaid: boolean
}

export const lessons: Lesson[] = [
  { id: 'groupe', name: 'Cours collectif débutant', minutes: 120, price: 45, deposit: 15 },
  { id: 'prive', name: 'Cours particulier', minutes: 60, price: 70, deposit: 25 },
  { id: 'enfants', name: 'Cours enfants (7–12 ans)', minutes: 90, price: 38, deposit: 12 },
]

export const slots: Slot[] = [
  { id: 's1', lessonId: 'groupe', startsAt: '2026-07-14T09:30', instructor: 'Maël', places: 8, booked: 6 },
  { id: 's2', lessonId: 'enfants', startsAt: '2026-07-14T11:00', instructor: 'Lou', places: 6, booked: 6 },
  { id: 's3', lessonId: 'prive', startsAt: '2026-07-14T14:00', instructor: 'Maël', places: 1, booked: 1 },
  { id: 's4', lessonId: 'groupe', startsAt: '2026-07-14T16:30', instructor: 'Lou', places: 8, booked: 3 },
]

export const bookings: Booking[] = [
  {
    id: 'b1',
    slotId: 's1',
    customer: 'Claire Le Goff',
    people: [
      { name: 'Claire', level: 'débutant', board: '8\'0 mousse' },
      { name: 'Yann', level: 'débutant', board: '8\'0 mousse' },
    ],
    depositPaid: true,
  },
  { id: 'b2', slotId: 's1', customer: 'Hugo Martin', people: [{ name: 'Hugo', level: 'intermédiaire', board: '7\'2' }], depositPaid: false },
  { id: 'b3', slotId: 's3', customer: 'Inès Garcia', people: [{ name: 'Inès', level: 'confirmé', board: '6\'4' }], depositPaid: true },
]

export const lessonOf = (slot: Slot) => lessons.find((l) => l.id === slot.lessonId)!
export const slotOf = (booking: Booking) => slots.find((s) => s.id === booking.slotId)!
export const time = (iso: string) => iso.slice(11, 16).replace(':', 'h')

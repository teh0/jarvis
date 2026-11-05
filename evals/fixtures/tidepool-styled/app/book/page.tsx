import { SlotCard } from '@/components/slot-card'

const slots = [
  { time: '09:00', lesson: 'Groupe débutant', places: 3, tide: 'Montante' },
  { time: '11:00', lesson: 'Cours particulier', places: 1, tide: 'Haute' },
  { time: '15:30', lesson: 'Enfants (8-12 ans)', places: 0, tide: 'Descendante' },
]

export default function Book() {
  return (
    <main className="min-h-screen bg-[#F7F2E9] px-5 py-8 text-[#222D33]">
      <h1 className="text-[28px] font-bold">Choisir un créneau</h1>
      <p className="mt-1 text-sm text-[#6B7680]">Samedi 8 novembre · vent 12 nœuds · eau 16 °C</p>
      <div className="mt-6 flex flex-col gap-3">
        {slots.map((s) => <SlotCard key={s.time} {...s} />)}
      </div>
      <p className="mt-6 text-[13px] text-[#9AA3AA]">Acompte de 15 € à la réservation, remboursé jusqu'à 24 h avant.</p>
    </main>
  )
}

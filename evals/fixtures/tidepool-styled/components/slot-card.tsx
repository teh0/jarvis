export function SlotCard({ time, lesson, places, tide }: { time: string; lesson: string; places: number; tide: string }) {
  const full = places === 0
  return (
    <div className={`rounded-[14px] border border-[#E4DCCD] bg-white p-4 ${full ? 'opacity-60' : 'shadow-sm'}`}>
      <div className="flex items-baseline justify-between">
        <span className="text-xl font-semibold text-[#1F2A30]">{time}</span>
        <span className={full ? 'text-sm text-[#C2410C]' : 'text-sm text-[#15803D]'}>{full ? 'Complet' : `${places} place${places > 1 ? 's' : ''}`}</span>
      </div>
      <div className="mt-1 text-[15px] text-[#4A555D]">{lesson}</div>
      <div className="mt-2 inline-block rounded-md bg-[#E6F3F4] px-2 py-0.5 text-xs text-[#0E7C86]">Marée {tide.toLowerCase()}</div>
      {!full && <button className="mt-3 w-full rounded-full bg-[#0E7C86] py-2.5 text-white hover:bg-[#0C717A]">Réserver</button>}
    </div>
  )
}

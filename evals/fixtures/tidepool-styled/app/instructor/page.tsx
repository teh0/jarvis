const day = [
  { time: '09:00', who: 'Famille Martin (3)', level: 'Débutant', board: '8\'0 mousse' },
  { time: '11:00', who: 'Léa B.', level: 'Intermédiaire', board: '7\'2' },
]

export default function Instructor() {
  return (
    <main className="min-h-screen bg-[#10181C] px-4 py-6 text-[#F2F2F2]">
      <h1 className="text-[22px] font-bold">Ma journée</h1>
      <ul className="mt-4 divide-y divide-[#26333A]">
        {day.map((d) => (
          <li key={d.time} className="py-4">
            <div className="flex justify-between text-lg"><span className="font-bold text-[#38C6D1]">{d.time}</span><span className="text-[#A7B1B7]">{d.level}</span></div>
            <div className="mt-1 text-[19px]">{d.who}</div>
            <div className="text-[15px] text-[#8A959C]">Planche {d.board}</div>
          </li>
        ))}
      </ul>
      <button className="mt-6 w-full rounded-lg bg-[#2A3A42] py-3 text-[#E5E7EB]">Annuler une séance</button>
    </main>
  )
}

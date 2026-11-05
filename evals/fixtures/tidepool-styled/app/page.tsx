import Link from 'next/link'

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F6F1E7] text-[#1F2A30]">
      <header className="flex items-center justify-between px-6 py-4">
        <span className="font-[Fraunces] text-2xl font-bold text-[#0E7C86]">Tidepool</span>
        <Link href="/instructor" className="text-sm text-[#5B6770] hover:text-[#0E7C86]">Espace moniteur</Link>
      </header>
      <section className="px-6 pt-10 pb-16">
        <h1 className="font-[Fraunces] text-[44px] leading-[1.05] font-bold">La vague,<br />réservée en une minute.</h1>
        <p className="mt-4 max-w-md text-[17px] text-[#5B6770]">Cours collectifs, particuliers et enfants. Marée et conditions du jour affichées.</p>
        <Link href="/book" className="mt-8 inline-block rounded-full bg-[#0E7C86] px-7 py-3.5 text-white shadow-[0_6px_20px_rgba(14,124,134,0.35)] hover:bg-[#0B666F]">Réserver un cours</Link>
      </section>
    </main>
  )
}

import { Button } from '@/components/ui/button'

export default function Home() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-semibold">Tidepool</h1>
      <p className="mt-2 text-muted-foreground">Réservez votre cours de surf.</p>
      <Button className="mt-6">Réserver</Button>
    </main>
  )
}

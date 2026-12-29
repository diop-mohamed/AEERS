import { CreditCard } from 'lucide-react'

export default function Carte() {
  return <section className="mx-auto flex min-h-[55vh] max-w-lg flex-col items-center justify-center rounded-[2rem] bg-white px-6 py-12 text-center shadow-sm ring-1 ring-slate-200/80">
    <span className="grid h-16 w-16 place-items-center rounded-3xl bg-blue-50 text-blue-800"><CreditCard size={30} aria-hidden="true" /></span>
    <h1 className="mt-5 text-2xl font-black text-blue-950">Ma carte</h1>
    <p className="mt-2 text-slate-600">Bientôt disponible</p>
  </section>
}

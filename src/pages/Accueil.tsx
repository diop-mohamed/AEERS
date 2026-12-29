import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatFcfa, formatDate } from '../lib/utils'
import InstallBanner from '../components/InstallBanner'
import Logo from '../components/Logo'
import { Users, Wallet } from 'lucide-react'

export default function Accueil() {
  const [resume, setResume] = useState<any>(null)
  const [count, setCount] = useState<number | null>(null)
  const [expenses, setExpenses] = useState<any[]>([])
  useEffect(() => {
    supabase.from('finances_resume').select('*').limit(1).maybeSingle().then(({ data }) => setResume(data))
    supabase.from('annuaire').select('*', { count: 'exact', head: true }).then(({ count }) => setCount(count))
    supabase.from('depenses').select('*').order('date_depense', { ascending: false }).limit(5).then(({ data }) => setExpenses(data ?? []))
  }, [])
  return <div className="space-y-5"><InstallBanner />
    <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-700 p-5 text-white shadow-lg sm:p-7">
      <div className="absolute -right-10 -top-12 h-48 w-48 rounded-full border border-white/10" aria-hidden="true" />
      <div className="relative flex items-center gap-4 sm:gap-5"><Logo className="h-20 w-20 shrink-0 border-white/30 shadow-lg sm:h-24 sm:w-24" /><div><p className="text-xs font-bold uppercase tracking-[.18em] text-teal-100">Amicale de Sokone</p><h1 className="mt-1 text-2xl font-black sm:text-3xl">Bienvenue</h1><p className="mt-1 text-sm text-teal-50">Ensemble, faisons vivre notre communauté.</p></div></div>
    </section>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div className="card flex items-center gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-teal-50 text-teal-800"><Wallet size={22} aria-hidden="true" /></span><div><p className="text-sm text-slate-500">Solde de l’Amicale</p><p className="mt-1 text-xl font-black text-teal-900">{resume ? formatFcfa(resume.solde ?? 0) : 'Chargement…'}</p></div></div><div className="card flex items-center gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-700"><Users size={22} aria-hidden="true" /></span><div><p className="text-sm text-slate-500">Membres</p><p className="mt-1 text-xl font-black text-teal-900">{count ?? '—'}</p></div></div></div>
    <section className="card"><h2 className="mb-3 font-black">Dernières dépenses</h2>{expenses.length ? <div className="space-y-3">{expenses.map(x => <div key={x.id} className="flex justify-between border-b border-slate-100 pb-3 last:border-0"><div><p className="font-bold">{x.intitule}</p><p className="text-xs text-slate-500">{formatDate(x.date_depense)}</p></div><p className="font-black text-slate-800">{formatFcfa(x.montant)}</p></div>)}</div> : <p className="text-sm text-slate-500">Aucune dépense enregistrée.</p>}</section>
  </div>
}

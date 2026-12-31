import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatFcfa, formatDate } from '../lib/utils'
import InstallBanner from '../components/InstallBanner'
import { ReceiptText, Wallet, ArrowRight, Building2, ChartNoAxesCombined, UserRound } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import type { Depense, FinancesResume } from '../types'

type Resume = Pick<FinancesResume, 'solde' | 'nombre_membres'>
type DepenseRecente = Pick<Depense, 'id' | 'intitule' | 'montant' | 'date_depense' | 'categorie'>

export default function Accueil() {
  const { membre } = useAuth()
  const [resume, setResume] = useState<Resume | null>(null)
  const [expenses, setExpenses] = useState<DepenseRecente[]>([])
  const [loadingResume, setLoadingResume] = useState(true)
  const [loadingExpenses, setLoadingExpenses] = useState(true)
  const [resumeError, setResumeError] = useState(false)
  const [expensesError, setExpensesError] = useState(false)
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const { data, error } = await supabase.from('finances_resume').select('solde, nombre_membres').limit(1).maybeSingle()
        if (!active) return
        if (error) setResumeError(true)
        else setResume(data)
      } catch {
        if (active) setResumeError(true)
      } finally {
        if (active) setLoadingResume(false)
      }
    })()
    void (async () => {
      try {
        const { data, error } = await supabase.from('depenses').select('id, intitule, montant, date_depense, categorie').order('date_depense', { ascending: false }).limit(5)
        if (!active) return
        if (error) setExpensesError(true)
        else setExpenses(data ?? [])
      } catch {
        if (active) setExpensesError(true)
      } finally {
        if (active) setLoadingExpenses(false)
      }
    })()
    return () => { active = false }
  }, [])
  return <div className="space-y-6"><InstallBanner />
    <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0B2A6F] via-blue-800 to-[#1E88E5] p-6 text-white shadow-xl shadow-blue-950/15 sm:p-8">
      <div className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full border border-white/10" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-28 right-24 h-52 w-52 rounded-full border border-white/10" aria-hidden="true" />
      <p className="relative text-xs font-bold uppercase tracking-[.18em] text-blue-100">Bienvenue à l’AEERS</p>
      <h1 className="relative mt-2 text-2xl font-black sm:text-3xl">L’amicale de Sokone</h1>
      <div className="relative mt-7 grid grid-cols-2 gap-4 border-t border-white/20 pt-5">
        <div><p className="text-sm font-medium text-blue-100">Solde de l’AEERS</p><p className="mt-1 text-xl font-black sm:text-2xl">{loadingResume ? 'Chargement…' : resumeError ? 'Indisponible' : resume ? formatFcfa(resume.solde ?? 0) : '—'}</p></div>
        <div><p className="text-sm font-medium text-blue-100">Membres</p><p className="mt-1 text-xl font-black sm:text-2xl">{loadingResume ? '…' : resumeError ? '—' : resume?.nombre_membres ?? '—'}</p></div>
      </div>
    </section>
    <section aria-labelledby="raccourcis-title">
      <h2 id="raccourcis-title" className="mb-3 text-lg font-black text-blue-950">Accès rapides</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Link to="/profil" className="card flex min-h-28 flex-col justify-between rounded-[1.5rem] transition hover:-translate-y-0.5 hover:border-blue-200 focus-visible:outline-blue-600">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-800"><UserRound size={22} aria-hidden="true" /></span><span className="flex items-center justify-between font-bold text-slate-800">Mon profil <ArrowRight size={17} className="text-blue-700" aria-hidden="true" /></span>
        </Link>
        <Link to="/depenses" className="card flex min-h-28 flex-col justify-between rounded-[1.5rem] transition hover:-translate-y-0.5 hover:border-blue-200 focus-visible:outline-blue-600">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-800"><ReceiptText size={22} aria-hidden="true" /></span><span className="flex items-center justify-between font-bold text-slate-800">Dépenses <ArrowRight size={17} className="text-blue-700" aria-hidden="true" /></span>
        </Link>
        <Link to="/tableau-de-bord" className="card flex min-h-28 flex-col justify-between rounded-[1.5rem] transition hover:-translate-y-0.5 hover:border-blue-200 focus-visible:outline-blue-600">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-800"><ChartNoAxesCombined size={22} aria-hidden="true" /></span><span className="flex items-center justify-between font-bold text-slate-800">Tableau de bord <ArrowRight size={17} className="text-blue-700" aria-hidden="true" /></span>
        </Link>
      </div>
    </section>
    {(membre?.role === 'tresorier' || membre?.role === 'president' || membre?.role === 'adjoint') && <section aria-labelledby="espace-reserve-title">
      <h2 id="espace-reserve-title" className="mb-3 text-lg font-black text-blue-950">Espace réservé</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/tresorerie" className="flex items-center justify-between gap-3 rounded-[1.5rem] bg-blue-950 p-5 text-white shadow-lg shadow-blue-950/10 transition hover:bg-blue-900 focus-visible:outline-blue-600">
          <span className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10"><Building2 size={22} aria-hidden="true" /></span><span><span className="block text-xs font-semibold text-blue-200">Trésorerie</span><span className="mt-0.5 block font-black">Espace trésorerie</span><span className="block text-xs text-blue-100">{membre.role === 'tresorier' ? 'Gestion' : 'Lecture seule'}</span></span></span><ArrowRight size={20} aria-hidden="true" />
        </Link>
        {(membre.role === 'president' || membre.role === 'adjoint') && <Link to="/bureau" className="flex items-center justify-between gap-3 rounded-[1.5rem] border border-blue-100 bg-white p-5 text-blue-950 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 focus-visible:outline-blue-600">
          <span className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-800"><Building2 size={22} aria-hidden="true" /></span><span><span className="block text-xs font-semibold text-blue-600">Administration</span><span className="mt-0.5 block font-black">Espace bureau</span></span></span><ArrowRight size={20} className="text-blue-700" aria-hidden="true" />
        </Link>}
      </div>
    </section>}
    <section aria-labelledby="depenses-recentes-title">
      <div className="mb-3 flex items-center justify-between"><h2 id="depenses-recentes-title" className="text-lg font-black text-blue-950">Dernières dépenses</h2><Link to="/depenses" className="text-sm font-bold text-blue-700">Tout voir</Link></div>
      {loadingExpenses ? <div className="card animate-pulse space-y-3" aria-label="Chargement des dernières dépenses"><div className="h-4 w-2/3 rounded bg-slate-200"/><div className="h-4 w-1/3 rounded bg-slate-100"/><div className="h-4 w-1/2 rounded bg-slate-100"/></div> : expensesError ? <p className="card text-sm text-slate-600" role="status">Impossible de charger les dépenses pour le moment.</p> : expenses.length ? <div className="space-y-3">{expenses.map(x => <article key={x.id} className="card flex items-center justify-between gap-3 rounded-[1.5rem]">
        <div className="flex min-w-0 items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-800"><Wallet size={20} aria-hidden="true" /></span><div className="min-w-0"><p className="truncate font-bold text-slate-900">{x.intitule}</p><p className="mt-1 text-xs text-slate-500">{formatDate(x.date_depense)}{x.categorie ? ` · ${x.categorie}` : ''}</p></div></div><p className="shrink-0 text-sm font-black text-blue-950">{formatFcfa(x.montant)}</p>
      </article>)}</div> : <div className="card rounded-[1.5rem] py-8 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-blue-700"><ReceiptText size={22} aria-hidden="true" /></span><p className="mt-3 font-bold text-slate-800">Aucune dépense enregistrée</p><p className="mt-1 text-sm text-slate-500">Les dépenses récentes apparaîtront ici.</p></div>}
    </section>
  </div>
}

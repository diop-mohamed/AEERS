import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { firstDayOfMonth, monthInputValue } from '../lib/utils'
import type { AnnuaireMembre, EtatMensuel } from '../types'
import { ChevronRight, Search, UsersRound } from 'lucide-react'
import { FrenchMonthInput } from '../components/FrenchMonthInput'

type MonthlySetting = { montant: number; a_partir_du: string }

export default function Membres() {
  const { membre } = useAuth()
  const canRead = membre?.role === 'tresorier' || membre?.role === 'president' || membre?.role === 'adjoint'
  const [directory, setDirectory] = useState<AnnuaireMembre[]>([])
  const [status, setStatus] = useState<EtatMensuel[]>([])
  const [settings, setSettings] = useState<MonthlySetting[]>([])
  const [monthlyPayments, setMonthlyPayments] = useState<Record<string, number>>({})
  const [month, setMonth] = useState(monthInputValue())
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    if (!canRead) return
    let active = true
    setLoading(true)
    setLoadError(false)
    void (async () => {
      try {
        const [directoryResult, statusResult, settingsResult, paymentsResult] = await Promise.all([
          supabase.from('annuaire').select('membre_id, prenom, nom, premier_mois_du').order('nom', { ascending: true }),
          supabase.from('etat_mensuel').select('membre_id, prenom, nom, mois, montant_du, montant_paye, reste').eq('mois', firstDayOfMonth(month)),
          supabase.from('parametres_cotisation').select('montant, a_partir_du').order('a_partir_du', { ascending: false }),
          supabase.from('cotisations').select('membre_id, mois, montant').eq('mois', firstDayOfMonth(month)),
        ])
        if (!active) return
        setLoadError(Boolean(directoryResult.error || statusResult.error || settingsResult.error || paymentsResult.error))
        setDirectory(directoryResult.data ?? [])
        setStatus(statusResult.data ?? [])
        setSettings(settingsResult.data ?? [])
        setMonthlyPayments((paymentsResult.data ?? []).reduce<Record<string, number>>((totals, payment) => {
          const memberId = payment.membre_id
          if (memberId) totals[memberId] = (totals[memberId] ?? 0) + payment.montant
          return totals
        }, {}))
      } catch {
        if (active) setLoadError(true)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [canRead, month])

  const members = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('fr')
    return [...directory]
      .filter(person => `${person.prenom} ${person.nom}`.toLocaleLowerCase('fr').includes(query))
      .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr', { sensitivity: 'base' }))
  }, [directory, search])

  const getStatus = (memberId: string) => {
    const monthly = status.find(person => person.membre_id === memberId)
    const applicableSetting = settings.find(setting => setting.a_partir_du <= firstDayOfMonth(month))
    const paid = monthlyPayments[memberId] ?? monthly?.montant_paye ?? 0
    const due = applicableSetting?.montant ?? monthly?.montant_du ?? 0
    if (due > 0 && paid >= due) return 'À jour'
    const selectedMonth = `${month}-01`
    const currentMonth = monthInputValue()
    const currentDay = new Date().getDate()
    if (selectedMonth > `${currentMonth}-01`) return 'À venir'
    if (selectedMonth === `${currentMonth}-01` && currentDay <= 10) return 'Pas encore payé'
    return 'En retard'
  }

  if (!canRead) return <section className="card" role="alert"><h1 className="font-black text-blue-950">Accès réservé</h1><p className="mt-2 text-sm text-slate-600">Cette liste est réservée au trésorier, au président et à l’adjoint.</p></section>

  return <div className="space-y-5">
    <header className="rounded-[1.75rem] bg-gradient-to-br from-[#0B2A6F] to-[#1E88E5] p-5 text-white shadow-lg sm:p-7">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"><UsersRound size={24} aria-hidden="true" /></span>
      <h1 className="mt-3 text-2xl font-black">Membres</h1>
      <p className="mt-2 text-sm text-blue-50">Liste des membres validés et situation des cotisations.</p>
    </header>
    <section className="card space-y-4" aria-labelledby="member-list-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 id="member-list-title" className="font-black text-blue-950">Liste des membres</h2><p className="mt-1 text-sm text-slate-600">Triée alphabétiquement par nom.</p></div>
        <div><label className="label" htmlFor="members-month">Mois suivi</label><FrenchMonthInput id="members-month" value={month} onValueChange={setMonth} /></div>
      </div>
      <label className="relative block"><span className="sr-only">Rechercher un membre</span><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" /><input className="field search-field mt-0" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher par prénom ou nom" /></label>
      {loadError && <p className="text-sm text-slate-700" role="alert">Certaines données n’ont pas pu être chargées. Vérifie tes autorisations et ta connexion.</p>}
      {loading ? <p className="text-sm text-slate-500" role="status">Chargement des membres…</p> : members.length ? <div className="space-y-2">{members.map(person => {
        const status = getStatus(person.membre_id)
        return <Link to={`/membres/${person.membre_id}`} key={person.membre_id} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 p-3 text-left transition hover:border-blue-200 hover:bg-blue-50 focus-visible:outline-blue-600">
          <span className="min-w-0 flex-1"><span className="block truncate font-bold text-slate-900">{person.prenom} {person.nom}</span><span className="mt-1 block text-xs text-slate-500">Voir l’historique des paiements</span></span>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${status === 'En retard' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>{status}</span>
          <ChevronRight size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
        </Link>
      })}</div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Aucun membre ne correspond à cette recherche.</p>}
    </section>
  </div>
}

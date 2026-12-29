import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { firstDayOfMonth, formatFcfa, monthInputValue } from '../lib/utils'
import { useAuth } from '../contexts/AuthContext'
import type { EtatMensuel } from '../types'

export default function Tresorerie() {
  const { membre } = useAuth()
  const [month, setMonth] = useState(monthInputValue())
  const [status, setStatus] = useState<EtatMensuel[]>([])
  const [amount, setAmount] = useState('')
  const [start, setStart] = useState(monthInputValue())
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState<'all'|'unpaid'|'debt'>('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [savingAmount, setSavingAmount] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError(false)
    void (async () => {
      try {
        const { data, error } = await supabase.from('etat_mensuel')
          .select('membre_id, prenom, nom, mois, montant_du, montant_paye, reste')
          .eq('mois', firstDayOfMonth(month))
        if (!active) return
        if (error) setLoadError(true)
        else setStatus(data ?? [])
      } catch {
        if (active) setLoadError(true)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [month])

  const setMonthlyAmount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (membre?.role !== 'tresorier') { setMessage('Cette opération est réservée au trésorier.'); return }
    const montant = Number(amount)
    if (!Number.isSafeInteger(montant) || montant <= 0) { setMessage('Saisis un montant entier positif et valide.'); return }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(start)) { setMessage('Choisis un mois de début valide.'); return }
    setSavingAmount(true)
    setMessage('')
    try {
      const { error } = await supabase.from('parametres_cotisation').insert({ montant, a_partir_du: firstDayOfMonth(start), cree_par: membre.id })
      if (error) { setMessage('Impossible d’enregistrer le montant mensuel. Vérifie les droits et la date choisie.'); return }
      setMessage('Montant mensuel enregistré.')
      setAmount('')
    } catch {
      setMessage('L’enregistrement a échoué. Vérifie ta connexion puis réessaie.')
    } finally {
      setSavingAmount(false)
    }
  }

  const filtered = status.filter(x => filter === 'unpaid' ? x.montant_du > 0 && x.montant_paye === 0 : filter === 'debt' ? x.reste > 0 : true)

  if (membre?.role !== 'tresorier') return <section className="card" role="alert"><h1 className="font-black text-blue-950">Accès réservé</h1><p className="mt-2 text-sm text-slate-600">Cet espace est réservé au trésorier.</p></section>

  return <div className="space-y-4"><h1 className="text-2xl font-black text-[#0B2A6F]">Espace trésorerie</h1>
    <form onSubmit={setMonthlyAmount} className="card space-y-3"><h2 className="font-black">Montant mensuel</h2><div className="grid grid-cols-2 gap-3"><div><label className="label" htmlFor="montant-cotisation">Montant FCFA</label><input id="montant-cotisation" className="field" type="number" min="1" step="1" inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} required /></div><div><label className="label" htmlFor="debut-cotisation">À partir de</label><input id="debut-cotisation" className="field" type="month" value={start} onChange={e => setStart(e.target.value)} required /></div></div>{message && <p className="text-sm font-semibold text-blue-900" role="status">{message}</p>}<button className="primary w-full" disabled={savingAmount}>{savingAmount ? 'Enregistrement…' : 'Enregistrer le montant'}</button></form>
    <section className="card space-y-3"><h2 className="font-black">Suivi des cotisations</h2><label className="sr-only" htmlFor="mois-suivi">Mois à consulter</label><input id="mois-suivi" className="field" type="month" value={month} onChange={e => setMonth(e.target.value)} /><div className="grid grid-cols-3 gap-2">{([['all','Tous'],['unpaid','Pas payé'],['debt','Doit de l’argent']] as const).map(([key,label]) => <button type="button" key={key} onClick={() => setFilter(key)} className={`rounded-xl px-2 py-3 text-xs font-bold ${filter === key ? 'bg-blue-800 text-white' : 'bg-slate-100 text-slate-700'}`}>{label}</button>)}</div>{loading && <p className="text-sm text-slate-500" role="status">Chargement du suivi…</p>}{loadError && <p className="text-sm text-slate-700" role="alert">Impossible de charger le suivi. Vérifie tes autorisations et ta connexion.</p>}{!loading && !loadError && <><div className="space-y-2">{filtered.map(x => <div key={x.membre_id} className="flex items-center justify-between rounded-xl border p-3"><p className="font-bold">{x.prenom} {x.nom}</p><p className="text-right text-sm"><strong>{formatFcfa(x.montant_paye)}</strong><span className="block text-slate-500">reste {formatFcfa(x.reste)}</span></p></div>)}</div>{!filtered.length && <p className="text-sm text-slate-500">Aucun membre dans ce filtre.</p>}</>}</section>
  </div>
}

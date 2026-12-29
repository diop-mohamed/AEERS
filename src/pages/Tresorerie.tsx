import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { firstDayOfMonth, formatDate, formatFcfa, monthInputValue } from '../lib/utils'

export default function Tresorerie() {
  const [month, setMonth] = useState(monthInputValue())
  const [members, setMembers] = useState<any[]>([])
  const [status, setStatus] = useState<any[]>([])
  const [amount, setAmount] = useState('')
  const [start, setStart] = useState(monthInputValue())
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState<'all'|'unpaid'|'debt'>('all')

  const load = async () => {
    const [m, s] = await Promise.all([
      supabase.from('annuaire').select('*').order('prenom'),
      supabase.from('etat_mensuel').select('*').eq('mois', firstDayOfMonth(month))
    ])
    setMembers(m.data ?? []); setStatus(s.data ?? [])
  }
  useEffect(() => { void load() }, [month])

  const setMonthlyAmount = async (e: React.FormEvent) => {
    e.preventDefault()
    const montant = Number(amount)
    if (!Number.isInteger(montant) || montant <= 0) { setMessage('Saisis un montant entier positif.'); return }
    const { error } = await supabase.from('parametres_cotisation').insert({ montant, a_partir_du: firstDayOfMonth(start) })
    setMessage(error ? 'Impossible d’enregistrer le montant mensuel.' : 'Montant mensuel enregistré.')
  }

  const filtered = status.filter(x => filter === 'unpaid' ? x.montant_du > 0 && x.montant_paye === 0 : filter === 'debt' ? x.reste > 0 : true)

  return <div className="space-y-4"><h1 className="text-2xl font-black text-teal-900">Espace trésorerie</h1>
    <form onSubmit={setMonthlyAmount} className="card space-y-3"><h2 className="font-black">Montant mensuel</h2><div className="grid grid-cols-2 gap-3"><div><label className="label">Montant FCFA</label><input className="field" inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} /></div><div><label className="label">À partir de</label><input className="field" type="month" value={start} onChange={e => setStart(e.target.value)} /></div></div>{message && <p className="text-sm font-semibold text-teal-800">{message}</p>}<button className="primary w-full">Enregistrer le montant</button></form>
    <section className="card space-y-3"><h2 className="font-black">Suivi des cotisations</h2><input className="field" type="month" value={month} onChange={e => setMonth(e.target.value)} /><div className="grid grid-cols-3 gap-2">{([['all','Tous'],['unpaid','Pas payé'],['debt','Doit de l’argent']] as const).map(([key,label]) => <button key={key} onClick={() => setFilter(key)} className={`rounded-xl px-2 py-3 text-xs font-bold ${filter === key ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'}`}>{label}</button>)}</div><div className="space-y-2">{filtered.map(x => <div key={x.membre_id} className="flex items-center justify-between rounded-xl border p-3"><p className="font-bold">{x.prenom} {x.nom}</p><p className="text-right text-sm"><strong>{formatFcfa(x.montant_paye ?? 0)}</strong><span className="block text-slate-500">reste {formatFcfa(x.reste ?? 0)}</span></p></div>)}</div>{!filtered.length && <p className="text-sm text-slate-500">Aucun membre dans ce filtre.</p>}</section>
  </div>
}

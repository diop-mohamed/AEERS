import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ReceiptText } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { formatDate, formatFcfa } from '../lib/utils'
import type { AnnuaireMembre, Cotisation } from '../types'

type PaymentHistory = Pick<Cotisation, 'id' | 'mois' | 'montant' | 'date_paiement' | 'note'>
type MonthlySetting = { montant: number; a_partir_du: string }
type MonthlyHistory = { month: string; payments: PaymentHistory[]; total: number; due: number; status: 'À jour' | 'Pas encore payé' | 'En retard' | 'À venir' }

const monthKeys = (start: string, end: string) => {
  const keys: string[] = []
  const [startYear, startMonth] = start.slice(0, 7).split('-').map(Number)
  const [endYear, endMonth] = end.slice(0, 7).split('-').map(Number)
  let year = startYear
  let month = startMonth
  while (year < endYear || (year === endYear && month <= endMonth)) {
    keys.push(`${year}-${String(month).padStart(2, '0')}`)
    month += 1
    if (month === 13) { month = 1; year += 1 }
  }
  return keys
}

const monthLabel = (value: string) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${value}-01T00:00:00`))

export default function HistoriqueMembre() {
  const { memberId } = useParams()
  const { membre } = useAuth()
  const canRead = membre?.role === 'tresorier' || membre?.role === 'president' || membre?.role === 'adjoint'
  const [person, setPerson] = useState<AnnuaireMembre | null>(null)
  const [payments, setPayments] = useState<PaymentHistory[]>([])
  const [settings, setSettings] = useState<MonthlySetting[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    if (!canRead || !memberId) return
    let active = true
    setLoading(true)
    setLoadError(false)
    void (async () => {
      try {
        const [personResult, paymentsResult, settingsResult] = await Promise.all([
          supabase.from('annuaire').select('membre_id, prenom, nom, premier_mois_du').eq('membre_id', memberId).maybeSingle(),
          supabase.from('cotisations').select('id, mois, montant, date_paiement, note').eq('membre_id', memberId).order('mois', { ascending: false }).order('date_paiement', { ascending: false }),
          supabase.from('parametres_cotisation').select('montant, a_partir_du').order('a_partir_du', { ascending: false }),
        ])
        if (!active) return
        setLoadError(Boolean(personResult.error || paymentsResult.error || settingsResult.error))
        setPerson(personResult.data)
        setPayments(paymentsResult.data ?? [])
        setSettings(settingsResult.data ?? [])
      } catch {
        if (active) setLoadError(true)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [canRead, memberId])

  const currentMonth = new Date().toISOString().slice(0, 7)
  const currentDay = new Date().getDate()
  const earliestPaymentMonth = payments.reduce<string | null>((earliest, payment) => {
    const month = payment.mois.slice(0, 7)
    return !earliest || month < earliest ? month : earliest
  }, null)
  const configuredStart = person?.premier_mois_du?.slice(0, 7) || earliestPaymentMonth || currentMonth
  const historyStart = configuredStart > currentMonth ? currentMonth : configuredStart
  const history: MonthlyHistory[] = monthKeys(historyStart, currentMonth).map(month => {
        const monthPayments = payments.filter(payment => payment.mois.slice(0, 7) === month)
        const total = monthPayments.reduce((sum, payment) => sum + payment.montant, 0)
        const setting = settings.find(item => item.a_partir_du.slice(0, 7) <= month)
        const due = setting?.montant ?? 0
        const status: MonthlyHistory['status'] = due > 0 && total >= due
          ? 'À jour'
          : month > currentMonth
            ? 'À venir'
            : month === currentMonth && currentDay <= 10
              ? 'Pas encore payé'
              : 'En retard'
        return { month, payments: monthPayments, total, due, status }
      }).reverse()

  if (!canRead) return <section className="card" role="alert"><h1 className="font-black text-blue-950">Accès réservé</h1><p className="mt-2 text-sm text-slate-600">Cette page est réservée au trésorier, au président et à l’adjoint.</p></section>

  return <div className="mx-auto max-w-3xl space-y-5">
    <Link to="/membres" className="inline-flex min-h-11 items-center gap-2 font-bold text-blue-800"><ArrowLeft size={18} aria-hidden="true" />Retour aux membres</Link>
    <header className="rounded-[1.75rem] bg-gradient-to-br from-[#0B2A6F] to-[#1E88E5] p-5 text-white shadow-lg sm:p-7">
      <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-100">Historique des paiements</p>
      <h1 className="mt-2 text-2xl font-black">{person ? `${person.prenom} ${person.nom}` : 'Membre'}</h1>
      <p className="mt-2 text-sm text-blue-50">Montants versés au trésorier, regroupés par mois.</p>
    </header>
    <section className="card space-y-3" aria-labelledby="payment-history-title">
      <h2 id="payment-history-title" className="font-black text-blue-950">Historique mensuel</h2>
      {loading ? <p className="text-sm text-slate-500" role="status">Chargement de l’historique…</p> : loadError ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">L’historique n’a pas pu être chargé.</p> : history.length ? <div className="space-y-3">{history.map(row => <article key={row.month} className="rounded-2xl border border-blue-100 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="font-bold capitalize text-blue-950">{monthLabel(row.month)}</p><p className="mt-1 text-xs text-slate-500">Montant attendu : {row.due ? formatFcfa(row.due) : 'Non défini'}</p></div>
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${row.status === 'À jour' ? 'bg-emerald-100 text-emerald-800' : row.status === 'En retard' ? 'bg-red-100 text-red-800' : row.status === 'Pas encore payé' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'}`}>{row.status}</span>
        </div>
        {row.payments.length ? <div className="mt-3 space-y-2">{row.payments.map(payment => <div key={payment.id} className="flex items-start justify-between gap-3 border-t border-blue-50 pt-2"><div><p className="text-sm text-slate-600">Payé le {formatDate(payment.date_paiement)}</p>{payment.note && <p className="mt-1 text-xs text-slate-500">{payment.note}</p>}</div><strong className="shrink-0 text-blue-950">{formatFcfa(payment.montant)}</strong></div>)}</div> : <p className="mt-3 border-t border-blue-50 pt-2 text-sm text-slate-500">Aucun paiement enregistré pour ce mois.</p>}
        <p className="mt-3 text-sm font-bold text-blue-950">Total payé : {formatFcfa(row.total)}</p>
      </article>)}</div> : <div className="py-8 text-center"><ReceiptText size={28} className="mx-auto text-blue-300" aria-hidden="true" /><p className="mt-3 font-bold text-slate-800">Aucun mois à afficher</p><p className="mt-1 text-sm text-slate-500">La date d’entrée du membre n’est pas disponible.</p></div>}
    </section>
  </div>
}

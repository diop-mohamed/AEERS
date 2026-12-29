import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { firstDayOfMonth, formatDate, formatFcfa, monthInputValue } from '../lib/utils'
import { useAuth } from '../contexts/AuthContext'
import type { AnnuaireMembre, Cotisation, EtatDette, EtatMensuel, Historique } from '../types'
import { History, Pencil, Search, Trash2 } from 'lucide-react'
import AutresEntrees from './AutresEntrees'

type PaymentRow = Pick<Cotisation, 'id' | 'membre_id' | 'membre_nom' | 'mois' | 'montant' | 'date_paiement' | 'note'>
type MonthlySetting = { id: string; montant: number; a_partir_du: string; cree_par: string }
type PaymentFields = { membreId: string; month: string; amount: string; date: string; note: string }
const today = () => new Date().toISOString().slice(0, 10)
const emptyPayment = (): PaymentFields => ({ membreId: '', month: monthInputValue(), amount: '', date: today(), note: '' })
const hidePrivateHistory = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(hidePrivateHistory)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, /telephone|tuteur/i.test(key) ? '[information masquée]' : hidePrivateHistory(entry)]))
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value)
      if (parsed && typeof parsed === 'object') return hidePrivateHistory(parsed)
    } catch {
      return value
    }
  }
  return value
}
const renderJson = (value: unknown) => {
  const safeValue = hidePrivateHistory(value)
  return safeValue === null ? '—' : typeof safeValue === 'string' ? safeValue : JSON.stringify(safeValue, null, 2)
}
const formatDateTime = (value: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

export default function Tresorerie() {
  const { membre } = useAuth()
  const canManage = membre?.role === 'tresorier'
  const canRead = canManage || membre?.role === 'president' || membre?.role === 'adjoint'
  const [month, setMonth] = useState(monthInputValue())
  const [status, setStatus] = useState<EtatMensuel[]>([])
  const [debts, setDebts] = useState<EtatDette[]>([])
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [directory, setDirectory] = useState<AnnuaireMembre[]>([])
  const [settings, setSettings] = useState<MonthlySetting[]>([])
  const [history, setHistory] = useState<Historique[]>([])
  const [payment, setPayment] = useState<PaymentFields>(emptyPayment)
  const [editingPayment, setEditingPayment] = useState<string | null>(null)
  const [memberSearch, setMemberSearch] = useState('')
  const [monthlyAmount, setMonthlyAmountInput] = useState('')
  const [start, setStart] = useState(monthInputValue())
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'debt'>('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const [statusResult, paymentResult, debtResult, directoryResult, settingsResult, historyResult] = await Promise.all([
        supabase.from('etat_mensuel').select('membre_id, prenom, nom, mois, montant_du, montant_paye, reste').eq('mois', firstDayOfMonth(month)),
        supabase.from('cotisations').select('id, membre_id, membre_nom, mois, montant, date_paiement, note').eq('mois', firstDayOfMonth(month)).order('date_paiement', { ascending: false }),
        supabase.from('etat_dettes').select('membre_id, prenom, nom, total_du, total_paye, reste_a_payer, mois_en_retard').gt('reste_a_payer', 0).order('reste_a_payer', { ascending: false }),
        supabase.from('annuaire').select('membre_id, prenom, nom, premier_mois_du').order('nom', { ascending: true }),
        supabase.from('parametres_cotisation').select('id, montant, a_partir_du, cree_par').order('a_partir_du', { ascending: false }),
        supabase.from('historique').select('table_name, operation, row_id, ancien, nouveau, auteur, date_action').order('date_action', { ascending: false }).limit(100),
      ])
      const failed = [statusResult.error, paymentResult.error, debtResult.error, directoryResult.error, settingsResult.error, historyResult.error].some(Boolean)
      setLoadError(failed)
      if (statusResult.data) setStatus(statusResult.data)
      if (paymentResult.data) setPayments(paymentResult.data)
      if (debtResult.data) setDebts(debtResult.data)
      if (directoryResult.data) setDirectory(directoryResult.data)
      if (settingsResult.data) setSettings(settingsResult.data)
      if (historyResult.data) setHistory(historyResult.data as Historique[])
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [month])

  useEffect(() => { if (canRead) void load() }, [canRead, load])

  useEffect(() => {
    if (editingPayment) return
    let active = true
    void (async () => {
      try {
        const { data, error } = await supabase.from('parametres_cotisation').select('montant').lte('a_partir_du', firstDayOfMonth(payment.month)).order('a_partir_du', { ascending: false }).limit(1).maybeSingle()
        if (!active) return
        if (!error && data) setPayment(current => ({ ...current, amount: String(data.montant) }))
        else setPayment(current => ({ ...current, amount: '' }))
      } catch {
        if (active) setPayment(current => ({ ...current, amount: '' }))
      }
    })()
    return () => { active = false }
  }, [payment.month, editingPayment])

  const filteredDirectory = useMemo(() => {
    const query = memberSearch.trim().toLocaleLowerCase('fr')
    return directory.filter(person => `${person.prenom} ${person.nom}`.toLocaleLowerCase('fr').includes(query))
  }, [directory, memberSearch])
  const filteredStatus = useMemo(() => status.filter(person => {
    const match = `${person.prenom} ${person.nom}`.toLocaleLowerCase('fr').includes(search.trim().toLocaleLowerCase('fr'))
    return match && (filter === 'unpaid' ? person.montant_du > 0 && person.montant_paye === 0 : filter === 'debt' ? person.reste > 0 : true)
  }), [status, search, filter])
  const filteredDebts = useMemo(() => debts.filter(person => `${person.prenom} ${person.nom}`.toLocaleLowerCase('fr').includes(search.trim().toLocaleLowerCase('fr'))), [debts, search])
  const applicableRate = settings.find(setting => setting.a_partir_du <= firstDayOfMonth(payment.month))

  const setMonthlyAmount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canManage || !membre) return
    const montant = Number(monthlyAmount)
    if (!Number.isSafeInteger(montant) || montant <= 0) { setMessage('Saisis un montant entier positif et valide.'); return }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(start)) { setMessage('Choisis un mois de début valide.'); return }
    setSaving(true)
    setMessage('')
    try {
      const { error } = await supabase.from('parametres_cotisation').insert({ montant, a_partir_du: firstDayOfMonth(start), cree_par: membre.id })
      if (error) { setMessage('Impossible d’enregistrer le montant mensuel. Vérifie tes droits et la date choisie.'); return }
      setMessage('Montant mensuel enregistré.')
      setMonthlyAmountInput('')
      await load()
    } catch {
      setMessage('L’enregistrement a échoué. Vérifie ta connexion puis réessaie.')
    } finally {
      setSaving(false)
    }
  }

  const submitPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canManage) return
    const montant = Number(payment.amount)
    if (!payment.membreId) { setMessage('Choisis un membre dans l’annuaire.'); return }
    if (!editingPayment && !applicableRate) { setMessage('Aucun montant mensuel ne s’applique à ce mois. Définis d’abord un montant mensuel.'); return }
    if (!Number.isSafeInteger(montant) || montant <= 0) { setMessage('Saisis un montant entier positif et valide.'); return }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(payment.month) || !/^\d{4}-\d{2}-\d{2}$/.test(payment.date)) { setMessage('Choisis un mois et une date de paiement valides.'); return }
    setSaving(true)
    setMessage('')
    try {
      const payload = { membre_id: payment.membreId, mois: firstDayOfMonth(payment.month), montant, date_paiement: payment.date, note: payment.note.trim() || null }
      const result = editingPayment
        ? await supabase.from('cotisations').update(payload).eq('id', editingPayment)
        : await supabase.from('cotisations').insert(payload)
      if (result.error) { setMessage('Le paiement n’a pas pu être enregistré. Vérifie tes autorisations et réessaie.'); return }
      setMessage(editingPayment ? 'Paiement modifié.' : 'Paiement enregistré.')
      setEditingPayment(null)
      setPayment(emptyPayment())
      setMemberSearch('')
      await load()
    } catch {
      setMessage('L’enregistrement du paiement a échoué. Vérifie ta connexion puis réessaie.')
    } finally {
      setSaving(false)
    }
  }

  const editPayment = (row: PaymentRow) => {
    setEditingPayment(row.id)
    setPayment({ membreId: row.membre_id ?? '', month: row.mois.slice(0, 7), amount: String(row.montant), date: row.date_paiement, note: row.note ?? '' })
    setMemberSearch(row.membre_nom)
  }

  const deletePayment = async (row: PaymentRow) => {
    if (!canManage || !window.confirm(`Supprimer le paiement de ${row.membre_nom} (${formatFcfa(row.montant)}) ?`)) return
    setSaving(true)
    try {
      const { error } = await supabase.from('cotisations').delete().eq('id', row.id)
      if (error) { setMessage('Le paiement n’a pas pu être supprimé. Vérifie tes autorisations puis réessaie.'); return }
      setMessage('Paiement supprimé.')
      await load()
    } catch {
      setMessage('La suppression a échoué. Vérifie ta connexion puis réessaie.')
    } finally {
      setSaving(false)
    }
  }

  if (!canRead) return <section className="card" role="alert"><h1 className="font-black text-blue-950">Accès réservé</h1><p className="mt-2 text-sm text-slate-600">Cet espace est réservé au trésorier, au président et à l’adjoint.</p></section>

  return <div className="space-y-5">
    <header className="rounded-[1.75rem] bg-gradient-to-br from-[#0B2A6F] to-[#1E88E5] p-5 text-white shadow-lg sm:p-7"><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-100">Gestion financière</p><h1 className="mt-1 text-2xl font-black">Espace trésorerie</h1><p className="mt-2 text-sm text-blue-50">{canManage ? 'Gestion des cotisations et consultation des finances.' : 'Consultation en lecture seule.'}</p></header>
    {message && <p className="card border-blue-200 text-sm font-semibold text-blue-900" role="status">{message}</p>}
    {loadError && <p className="card text-sm text-slate-700" role="alert">Certaines données financières n’ont pas pu être chargées. Vérifie tes autorisations et ta connexion.</p>}

    <section className="card space-y-4" aria-labelledby="settings-title">
      <div><h2 id="settings-title" className="font-black text-blue-950">Montant mensuel</h2><p className="mt-1 text-sm text-slate-600">Montant applicable selon sa date de début.</p></div>
      {!settings.length && !loading && <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Aucun montant mensuel n’est défini. {canManage ? 'Définis-le avant d’enregistrer un paiement.' : 'Le trésorier doit le définir.'}</p>}
      {canManage && <form onSubmit={setMonthlyAmount} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><div><label className="label" htmlFor="montant-cotisation">Montant (FCFA)</label><input id="montant-cotisation" className="field" type="number" min="1" step="1" inputMode="numeric" value={monthlyAmount} onChange={event => setMonthlyAmountInput(event.target.value)} required /></div><div><label className="label" htmlFor="debut-cotisation">À partir du mois</label><input id="debut-cotisation" className="field" type="month" value={start} onChange={event => setStart(event.target.value)} required /></div><button className="primary min-h-12" disabled={saving}>{saving ? 'Enregistrement…' : 'Définir le montant'}</button></form>}
      {settings.length > 0 && <div className="space-y-2">{settings.map(setting => <div key={setting.id} className="flex items-center justify-between gap-3 rounded-xl border border-blue-50 p-3 text-sm"><span className="font-semibold text-slate-700">Depuis {formatDate(setting.a_partir_du)}</span><strong className="text-blue-950">{formatFcfa(setting.montant)}</strong></div>)}</div>}
    </section>

    {canManage && <section className="card space-y-4" aria-labelledby="payment-form-title">
      <div><h2 id="payment-form-title" className="font-black text-blue-950">{editingPayment ? 'Modifier un paiement' : 'Enregistrer un paiement'}</h2><p className="mt-1 text-sm text-slate-600">Le choix du membre provient de l’annuaire des membres validés.</p></div>
      <form onSubmit={submitPayment} className="space-y-4">
        <div><label className="label" htmlFor="paiement-recherche-membre">Rechercher un membre</label><div className="relative"><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" /><input id="paiement-recherche-membre" className="field pl-11" value={memberSearch} onChange={event => setMemberSearch(event.target.value)} placeholder="Prénom ou nom" /></div></div>
        <div><label className="label" htmlFor="paiement-membre">Membre</label><select id="paiement-membre" className="field" value={payment.membreId} onChange={event => setPayment(current => ({ ...current, membreId: event.target.value }))} required><option value="">Choisir un membre</option>{filteredDirectory.map(person => <option key={person.membre_id} value={person.membre_id}>{person.prenom} {person.nom}</option>)}</select>{!filteredDirectory.length && <p className="mt-1 text-xs text-slate-500">Aucun membre ne correspond à cette recherche.</p>}</div>
        <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="paiement-mois">Mois concerné</label><input id="paiement-mois" className="field" type="month" value={payment.month} onChange={event => setPayment(current => ({ ...current, month: event.target.value }))} required /></div><div><label className="label" htmlFor="paiement-montant">Montant (FCFA)</label><input id="paiement-montant" className="field" type="number" min="1" step="1" inputMode="numeric" value={payment.amount} onChange={event => setPayment(current => ({ ...current, amount: event.target.value }))} required />{!applicableRate && <p className="mt-1 text-xs font-medium text-amber-800">Aucun montant mensuel ne s’applique à ce mois. Définis-le d’abord ou choisis un autre mois.</p>}</div></div>
        <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="paiement-date">Date de paiement</label><input id="paiement-date" className="field" type="date" value={payment.date} onChange={event => setPayment(current => ({ ...current, date: event.target.value }))} required /></div><div><label className="label" htmlFor="paiement-note">Note (facultative)</label><input id="paiement-note" className="field" value={payment.note} onChange={event => setPayment(current => ({ ...current, note: event.target.value }))} maxLength={500} /></div></div>
        <div className="flex flex-col gap-2 sm:flex-row"><button className="primary flex-1" disabled={saving || (!editingPayment && !applicableRate)}>{saving ? 'Enregistrement…' : editingPayment ? 'Enregistrer les modifications' : 'Enregistrer le paiement'}</button>{editingPayment && <button type="button" className="secondary" onClick={() => { setEditingPayment(null); setPayment(emptyPayment()); setMemberSearch('') }}>Annuler</button>}</div>
      </form>
    </section>}

    <section className="card space-y-4" aria-labelledby="payment-list-title">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="payment-list-title" className="font-black text-blue-950">Paiements du mois</h2><p className="mt-1 text-sm text-slate-600">Paiements enregistrés pour la période sélectionnée.</p></div><div><label className="sr-only" htmlFor="paiement-mois-liste">Mois des paiements</label><input id="paiement-mois-liste" className="field mt-0" type="month" value={month} onChange={event => setMonth(event.target.value)} /></div></div>
      {loading ? <p className="text-sm text-slate-500" role="status">Chargement des paiements…</p> : payments.length ? <div className="space-y-2">{payments.map(row => <article key={row.id} className="rounded-2xl border border-blue-50 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold text-blue-950">{row.membre_nom || 'Membre supprimé'}</p><p className="mt-1 text-sm text-slate-500">Payé le {formatDate(row.date_paiement)}{row.note ? ` · ${row.note}` : ''}</p></div><strong className="text-blue-950">{formatFcfa(row.montant)}</strong></div>{canManage && <div className="mt-3 flex gap-2"><button type="button" className="secondary flex min-h-10 items-center gap-2 px-3 py-2 text-sm" onClick={() => editPayment(row)}><Pencil size={16} aria-hidden="true" />Modifier</button><button type="button" className="secondary flex min-h-10 items-center gap-2 border-red-100 px-3 py-2 text-sm text-red-700 hover:bg-red-50" disabled={saving} onClick={() => void deletePayment(row)}><Trash2 size={16} aria-hidden="true" />Supprimer</button></div>}</article>)}</div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Aucun paiement enregistré pour ce mois.</p>}
    </section>

    <AutresEntrees />

    <section className="card space-y-4" aria-labelledby="status-title">
      <div><h2 id="status-title" className="font-black text-blue-950">Suivi des cotisations</h2><p className="mt-1 text-sm text-slate-600">Recherche par nom dans la vue mensuelle et la liste des dettes.</p></div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]"><label className="relative block"><span className="sr-only">Rechercher par prénom ou nom</span><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" /><input className="field mt-0 pl-11" value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher par prénom ou nom" /></label><label className="flex items-center gap-2 text-sm font-semibold text-slate-700"><span>Mois suivi</span><input className="field mt-0" type="month" value={month} onChange={event => setMonth(event.target.value)} /></label></div>
      <div className="grid grid-cols-3 gap-2">{([['all', 'Tous'], ['unpaid', 'Pas payé'], ['debt', 'Doit de l’argent']] as const).map(([key, label]) => <button type="button" key={key} onClick={() => setFilter(key)} aria-pressed={filter === key} className={`rounded-xl px-2 py-3 text-xs font-bold ${filter === key ? 'bg-[#0B2A6F] text-white' : 'bg-blue-50 text-blue-900'}`}>{label}</button>)}</div>
      {loading ? <p className="text-sm text-slate-500" role="status">Chargement du suivi…</p> : filter === 'debt' ? filteredDebts.length ? <div className="space-y-2">{filteredDebts.map(person => <article key={person.membre_id} className="grid gap-2 rounded-2xl border border-blue-50 p-4 sm:grid-cols-[1fr_auto]"><div><p className="font-bold text-blue-950">{person.prenom} {person.nom}</p><p className="mt-1 text-xs text-slate-500">{person.mois_en_retard} mois en retard</p></div><div className="text-sm sm:text-right"><p>Total dû : <strong>{formatFcfa(person.total_du)}</strong></p><p>Total payé : {formatFcfa(person.total_paye)}</p><p className="font-bold text-red-700">Reste : {formatFcfa(person.reste_a_payer)}</p></div></article>)}</div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Aucune dette ne correspond à cette recherche.</p> : filteredStatus.length ? <div className="space-y-2">{filteredStatus.map(person => <article key={person.membre_id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-50 p-4"><p className="font-bold text-blue-950">{person.prenom} {person.nom}</p><p className="text-right text-sm"><strong>{formatFcfa(person.montant_paye)}</strong><span className="block text-slate-500">Reste du mois : {formatFcfa(person.reste)}</span></p></article>)}</div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Aucun membre ne correspond à ce filtre pour le mois choisi.</p>}
    </section>

    <section className="card space-y-3" aria-labelledby="history-title"><div className="flex items-center gap-2"><History size={20} className="text-blue-700" aria-hidden="true" /><h2 id="history-title" className="font-black text-blue-950">Historique des modifications</h2></div><p className="text-sm text-slate-600">Consultation des 100 dernières opérations. Les champs de téléphone et de tuteur sont masqués.</p>{loading ? <p className="text-sm text-slate-500" role="status">Chargement de l’historique…</p> : history.length ? <div className="space-y-3">{history.map((entry, index) => { const author = directory.find(person => person.membre_id === entry.auteur); return <details key={`${entry.row_id}-${entry.date_action}-${index}`} className="rounded-2xl border border-blue-50 p-4"><summary className="cursor-pointer text-sm font-bold text-blue-950">{entry.operation} · {entry.table_name} — {formatDateTime(entry.date_action)} <span className="font-normal text-slate-500">par {author ? `${author.prenom} ${author.nom}` : entry.auteur}</span></summary><div className="mt-3 grid gap-3 sm:grid-cols-2"><div><p className="text-xs font-bold uppercase text-slate-500">Avant</p><pre className="mt-1 overflow-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-700">{renderJson(entry.ancien)}</pre></div><div><p className="text-xs font-bold uppercase text-slate-500">Après</p><pre className="mt-1 overflow-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-700">{renderJson(entry.nouveau)}</pre></div></div></details> })}</div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Aucune opération dans l’historique.</p>}</section>
  </div>
}

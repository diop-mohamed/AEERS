import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { formatDate, formatFcfa } from '../lib/utils'
import { useAuth } from '../contexts/AuthContext'
import { ChevronDown, FileText, Pencil, ReceiptText, Trash2 } from 'lucide-react'
import type { Depense } from '../types'

type DepenseListRow = Pick<Depense, 'id' | 'intitule' | 'montant' | 'date_depense' | 'categorie' | 'recu_path'>

const formatFrenchDate = (value: string) => {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ''
}

const parseFrenchDate = (value: string) => {
  const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (!match) return null
  const [, day, month, year] = match
  const parsed = new Date(`${year}-${month}-${day}T00:00:00`)
  if (Number.isNaN(parsed.getTime()) || parsed.getFullYear() !== Number(year) || parsed.getMonth() + 1 !== Number(month) || parsed.getDate() !== Number(day)) return null
  return `${year}-${month}-${day}`
}

const formatDateInput = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

function extensionRecu(file: File) {
  const extension = file.name.match(/\.(pdf|jpg|png|webp)$/i)?.[0].toLowerCase()
  const types: Record<string, string> = { '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }
  return extension && (!file.type || file.type === types[extension]) ? extension : null
}

export default function Depenses() {
  const { membre } = useAuth()
  const canManage = membre?.role === 'tresorier'
  const [rows, setRows] = useState<DepenseListRow[]>([])
  const [month, setMonth] = useState('')
  const [receipts, setReceipts] = useState<Record<string, string>>({})
  const [receiptErrors, setReceiptErrors] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [category, setCategory] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [form, setForm] = useState({ intitule: '', montant: '', date_depense: new Date().toISOString().slice(0, 10), categorie: '' })
  const [dateText, setDateText] = useState(formatFrenchDate(new Date().toISOString().slice(0, 10)))
  const [showCategorySuggestions, setShowCategorySuggestions] = useState(false)
  const [balance, setBalance] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const [expenseResult, summaryResult] = await Promise.all([
        supabase.from('depenses').select('id, intitule, montant, date_depense, categorie, recu_path').order('date_depense', { ascending: false }),
        supabase.from('finances_resume').select('solde').limit(1).maybeSingle(),
      ])
      const { data, error: queryError } = expenseResult
      if (queryError) { setError(true); return }
      const expenses = data ?? []
      setRows(expenses)
      if (!summaryResult.error) setBalance(summaryResult.data?.solde ?? null)
      const signedEntries = await Promise.all(expenses.filter((expense): expense is DepenseListRow & { recu_path: string } => expense.recu_path !== null).map(async expense => {
        try {
          const { data: signed, error: signedError } = await supabase.storage.from('recus').createSignedUrl(expense.recu_path, 60 * 60)
          return { id: expense.id, url: signedError ? null : signed.signedUrl }
        } catch {
          return { id: expense.id, url: null }
        }
      }))
      setReceipts(Object.fromEntries(signedEntries.filter((entry): entry is { id: string; url: string } => entry.url !== null).map(entry => [entry.id, entry.url])))
      setReceiptErrors(Object.fromEntries(signedEntries.filter(entry => entry.url === null).map(entry => [entry.id, true])))
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const categories = useMemo(() => [...new Set(rows.map(x => x.categorie).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, 'fr')), [rows])
  const filtered = rows.filter(x => (!month || String(x.date_depense).startsWith(month)) && (!category || x.categorie === category))
  const currentMonth = new Date().toISOString().slice(0, 7)
  const currentMonthTotal = rows.filter(row => row.date_depense.startsWith(currentMonth)).reduce((total, row) => total + row.montant, 0)
  const allTimeTotal = rows.reduce((total, row) => total + row.montant, 0)
  const categoryTotals = categories.map(name => ({ name, total: rows.filter(row => row.categorie === name).reduce((total, row) => total + row.montant, 0) })).sort((a, b) => b.total - a.total)
  const monthsForChart = Array.from({ length: 6 }, (_, index) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - (5 - index))
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    return { key, label: new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(date), total: rows.filter(row => row.date_depense.startsWith(key)).reduce((total, row) => total + row.montant, 0) }
  })
  const maxMonthlyTotal = Math.max(...monthsForChart.map(item => item.total), 1)

  const resetForm = () => {
    setEditingId(null)
    setReceiptFile(null)
    setForm({ intitule: '', montant: '', date_depense: new Date().toISOString().slice(0, 10), categorie: '' })
    setDateText(formatFrenchDate(new Date().toISOString().slice(0, 10)))
  }

  const submitExpense = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canManage) return
    const montant = Number(form.montant)
    if (!form.intitule.trim()) { setMessage('Saisis un intitulé de dépense.'); return }
    if (!form.categorie.trim()) { setMessage('La catégorie est obligatoire. Choisis ou saisis une catégorie.'); return }
    if (!Number.isSafeInteger(montant) || montant <= 0) { setMessage('Saisis un montant entier positif et valide.'); return }
    const parsedDate = parseFrenchDate(dateText)
    if (!parsedDate) { setMessage('Saisis une date valide au format jour/mois/année.'); return }
    const receiptExtension = receiptFile ? extensionRecu(receiptFile) : null
    if (receiptFile && (receiptFile.size > 5 * 1024 * 1024 || !receiptExtension)) {
      setMessage('Le reçu doit être un fichier PDF, JPG, PNG ou WEBP de 5 Mo maximum.')
      return
    }
    const id = editingId ?? crypto.randomUUID()
    let uploadedPath: string | null = null
    setSaving(true)
    setMessage('')
    try {
      if (receiptFile) {
        uploadedPath = `${id}/${crypto.randomUUID()}${receiptExtension}`
        const { error: uploadError } = await supabase.storage.from('recus').upload(uploadedPath, receiptFile, { upsert: true, contentType: receiptFile.type })
        if (uploadError) { setMessage('Le reçu n’a pas pu être envoyé. Vérifie le format, la taille et tes autorisations.'); return }
      }
      const payload = {
        intitule: form.intitule.trim(),
        montant,
        date_depense: parsedDate,
        categorie: form.categorie.trim(),
        ...(uploadedPath ? { recu_path: uploadedPath } : {}),
      }
      const result = editingId
        ? await supabase.from('depenses').update(payload).eq('id', id)
        : await supabase.from('depenses').insert({ id, ...payload })
      if (result.error) {
        if (uploadedPath) await supabase.storage.from('recus').remove([uploadedPath])
        setMessage('La dépense n’a pas pu être enregistrée. Vérifie tes autorisations puis réessaie.')
        return
      }
      if (editingId && uploadedPath) {
        const previousPath = rows.find(row => row.id === editingId)?.recu_path
        if (previousPath && previousPath !== uploadedPath) await supabase.storage.from('recus').remove([previousPath])
      }
      setMessage(editingId ? 'Dépense modifiée.' : 'Dépense enregistrée.')
      resetForm()
      await load()
    } catch {
      if (uploadedPath) await supabase.storage.from('recus').remove([uploadedPath]).catch(() => undefined)
      setMessage('L’enregistrement de la dépense a échoué. Vérifie ta connexion puis réessaie.')
    } finally {
      setSaving(false)
    }
  }

  const editExpense = (expense: DepenseListRow) => {
    setEditingId(expense.id)
    setReceiptFile(null)
    setForm({ intitule: expense.intitule, montant: String(expense.montant), date_depense: expense.date_depense, categorie: expense.categorie ?? '' })
    setDateText(formatFrenchDate(expense.date_depense))
  }

  const deleteExpense = async (expense: DepenseListRow) => {
    if (!canManage || !window.confirm(`Supprimer la dépense « ${expense.intitule} » ?`)) return
    setSaving(true)
    setMessage('')
    try {
      const { error: deleteError } = await supabase.from('depenses').delete().eq('id', expense.id)
      if (deleteError) { setMessage('La dépense n’a pas pu être supprimée. Vérifie tes autorisations puis réessaie.'); return }
      let receiptWarning = false
      if (expense.recu_path) {
        const { error: receiptDeleteError } = await supabase.storage.from('recus').remove([expense.recu_path])
        receiptWarning = Boolean(receiptDeleteError)
      }
      setMessage(receiptWarning ? 'Dépense supprimée, mais le reçu privé n’a pas pu être supprimé.' : 'Dépense supprimée.')
      if (editingId === expense.id) resetForm()
      await load()
    } catch {
      setMessage('La suppression a échoué. Vérifie ta connexion puis réessaie.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="space-y-5"><div><h1 className="text-2xl font-black text-blue-950">Dépenses</h1><p className="mt-1 text-sm text-slate-500">Consulte les dépenses de l’amicale.</p></div>
    {message && <p className="card border-blue-200 text-sm font-semibold text-blue-900" role="status">{message}</p>}
    {canManage && <form onSubmit={submitExpense} className="card space-y-4" aria-labelledby="depense-form-title"><div><h2 id="depense-form-title" className="font-black text-blue-950">{editingId ? 'Modifier une dépense' : 'Ajouter une dépense'}</h2><p className="mt-1 text-sm text-slate-600">Le reçu est facultatif (image ou PDF, 5 Mo maximum).</p></div><div><label className="label" htmlFor="depense-intitule">Intitulé</label><input id="depense-intitule" className="field" value={form.intitule} onChange={event => setForm(current => ({ ...current, intitule: event.target.value }))} maxLength={200} required /></div><div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="depense-montant">Montant (FCFA)</label><input id="depense-montant" className="field" type="number" min="1" step="1" inputMode="numeric" value={form.montant} onChange={event => setForm(current => ({ ...current, montant: event.target.value }))} required /></div><div><label className="label" htmlFor="depense-date">Date</label>    <input id="depense-date" className="field" type="text" inputMode="numeric" value={dateText} onChange={event => setDateText(formatDateInput(event.target.value))} placeholder="JJ/MM/AAAA" autoComplete="off" maxLength={10} required /></div></div><div><label className="label" htmlFor="depense-categorie-saisie">Catégorie (obligatoire)</label><div className="relative"><input id="depense-categorie-saisie" className="field pr-12" value={form.categorie} onFocus={() => setShowCategorySuggestions(true)} onBlur={() => window.setTimeout(() => setShowCategorySuggestions(false), 120)} onChange={event => { setForm(current => ({ ...current, categorie: event.target.value })); setShowCategorySuggestions(true) }} onInvalid={event => event.currentTarget.setCustomValidity('La catégorie est obligatoire.')} onInput={event => event.currentTarget.setCustomValidity('')} placeholder="Saisir ou choisir une catégorie" maxLength={100} required aria-expanded={showCategorySuggestions} aria-controls="depense-categories-suggestions" /><button type="button" className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl text-slate-500 hover:bg-slate-100" aria-label="Afficher les catégories" onMouseDown={event => event.preventDefault()} onClick={() => setShowCategorySuggestions(current => !current)}><ChevronDown size={18} aria-hidden="true" /></button>{showCategorySuggestions && categories.length > 0 && <div id="depense-categories-suggestions" className="absolute z-40 mt-1 max-h-48 w-full overflow-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-lg">{categories.filter(value => value.toLocaleLowerCase('fr').includes(form.categorie.toLocaleLowerCase('fr'))).map(value => <button type="button" key={value} className="block w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-blue-50" onMouseDown={event => event.preventDefault()} onClick={() => { setForm(current => ({ ...current, categorie: value })); setShowCategorySuggestions(false) }}>{value}</button>)}</div>}</div></div><div><label className="label" htmlFor="depense-recu">Reçu (facultatif)</label><input id="depense-recu" className="field" type="file" accept=".pdf,.jpg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={event => setReceiptFile(event.target.files?.[0] ?? null)} /><p className="mt-1 text-xs text-slate-500">{receiptFile ? `Fichier choisi : ${receiptFile.name}` : editingId ? 'Choisis un fichier uniquement pour remplacer le reçu actuel.' : 'Aucun fichier sélectionné.'}</p></div><div className="flex flex-col gap-2 sm:flex-row"><button className="primary flex-1" disabled={saving}>{saving ? 'Enregistrement…' : editingId ? 'Enregistrer les modifications' : 'Ajouter la dépense'}</button>{editingId && <button type="button" className="secondary" onClick={resetForm}>Annuler</button>}</div></form>}
    <section className="grid gap-3 sm:grid-cols-3" aria-label="Résumé des dépenses"><article className="card"><p className="text-sm font-semibold text-slate-500">Dépensé ce mois</p><p className="mt-1 text-xl font-black text-blue-950">{formatFcfa(currentMonthTotal)}</p></article><article className="card"><p className="text-sm font-semibold text-slate-500">Dépensé depuis le début</p><p className="mt-1 text-xl font-black text-blue-950">{formatFcfa(allTimeTotal)}</p></article><article className="card"><p className="text-sm font-semibold text-slate-500">Solde de l’amicale</p><p className="mt-1 text-xl font-black text-blue-950">{balance === null ? 'Indisponible' : formatFcfa(balance)}</p></article></section>
    <section className="grid gap-4 lg:grid-cols-2" aria-label="Tableau de bord des dépenses"><article className="card space-y-3"><h2 className="font-black text-blue-950">Dépenses par catégorie</h2>{categoryTotals.length ? categoryTotals.slice(0, 6).map(item => <div key={item.name}><div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate font-semibold text-slate-700">{item.name}</span><strong className="shrink-0 text-blue-950">{formatFcfa(item.total)}</strong></div><div className="h-2 overflow-hidden rounded-full bg-blue-50"><div className="h-full rounded-full bg-[#1E88E5]" style={{ width: `${Math.max(4, item.total / Math.max(allTimeTotal, 1) * 100)}%` }} /></div></div>) : <p className="text-sm text-slate-500">Aucune catégorie enregistrée.</p>}</article><article className="card space-y-3"><h2 className="font-black text-blue-950">Évolution sur six mois</h2><div className="flex h-36 items-end justify-around gap-2 border-b border-slate-100 px-1">{monthsForChart.map(item => <div key={item.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"><span className="text-center text-[10px] font-semibold text-slate-500">{item.total ? formatFcfa(item.total) : '—'}</span><div className="w-full max-w-10 rounded-t-lg bg-[#1E88E5]" style={{ height: `${item.total ? Math.max(8, item.total / maxMonthlyTotal * 100) : 2}%` }} title={`${item.label} : ${formatFcfa(item.total)}`} /><span className="text-xs font-semibold capitalize text-slate-500">{item.label}</span></div>)}</div></article></section>
    <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="depense-mois">Filtrer par mois</label><input id="depense-mois" className="field" type="month" value={month} onChange={e => setMonth(e.target.value)} /></div><div><label className="label" htmlFor="depense-categorie">Filtrer par catégorie</label><select id="depense-categorie" className="field" value={category} onChange={e => setCategory(e.target.value)}><option value="">Toutes les catégories</option>{categories.map(value => <option key={value} value={value}>{value}</option>)}</select></div></div>
    {loading ? <div className="card animate-pulse space-y-3" aria-label="Chargement des dépenses"><div className="h-4 w-2/3 rounded bg-slate-200"/><div className="h-4 w-1/3 rounded bg-slate-100"/><div className="h-4 w-full rounded bg-slate-100"/></div> : error ? <p className="card text-sm text-slate-600" role="alert">Impossible de charger les dépenses pour le moment.</p> : filtered.length ? <div className="space-y-3">{filtered.map(x => <article key={x.id} className="card rounded-[1.5rem]"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="break-words font-black text-slate-900">{x.intitule}</p><p className="mt-1 text-sm text-slate-500">{formatDate(x.date_depense)} · {x.categorie || 'Sans catégorie'}</p></div><p className="shrink-0 text-right font-black text-blue-950">{formatFcfa(x.montant)}</p></div>{x.recu_path && receipts[x.id] && <a className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-sm font-bold text-blue-800 hover:bg-blue-100 focus-visible:outline-blue-600" href={receipts[x.id]} target="_blank" rel="noreferrer"><FileText size={17} aria-hidden="true" />Voir le reçu</a>}{x.recu_path && receiptErrors[x.id] && <p className="mt-3 text-xs text-slate-500" role="status">Le reçu est indisponible pour le moment.</p>}{canManage && <div className="mt-3 flex gap-2"><button type="button" className="secondary flex min-h-10 items-center gap-2 px-3 py-2 text-sm" onClick={() => editExpense(x)}><Pencil size={16} aria-hidden="true" />Modifier</button><button type="button" className="secondary flex min-h-10 items-center gap-2 border-red-100 px-3 py-2 text-sm text-red-700 hover:bg-red-50" disabled={saving} onClick={() => void deleteExpense(x)}><Trash2 size={16} aria-hidden="true" />Supprimer</button></div>}</article>)}</div> : <div className="card rounded-[1.5rem] py-8 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-blue-700"><ReceiptText size={22} aria-hidden="true" /></span><p className="mt-3 font-bold text-slate-800">Aucune dépense pour ces filtres</p><p className="mt-1 text-sm text-slate-500">Essaie une autre période ou catégorie.</p></div>}
  </div>
}

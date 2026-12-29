import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatDate, formatFcfa } from '../lib/utils'
import { FileText, ReceiptText } from 'lucide-react'
import type { Depense } from '../types'

type DepenseListRow = Pick<Depense, 'id' | 'intitule' | 'montant' | 'date_depense' | 'categorie' | 'recu_path'>

export default function Depenses() {
  const [rows, setRows] = useState<DepenseListRow[]>([])
  const [month, setMonth] = useState('')
  const [receipts, setReceipts] = useState<Record<string, string>>({})
  const [receiptErrors, setReceiptErrors] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [category, setCategory] = useState('')
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const { data, error: queryError } = await supabase.from('depenses').select('id, intitule, montant, date_depense, categorie, recu_path').order('date_depense', { ascending: false })
        if (!active) return
        if (queryError) { setError(true); return }
        const expenses = data ?? []
        setRows(expenses)
        const signedEntries = await Promise.all(expenses.filter((expense): expense is DepenseListRow & { recu_path: string } => expense.recu_path !== null).map(async expense => {
          try {
            const { data: signed, error: signedError } = await supabase.storage.from('recus').createSignedUrl(expense.recu_path, 60 * 60)
            return { id: expense.id, url: signedError ? null : signed.signedUrl }
          } catch {
            return { id: expense.id, url: null }
          }
        }))
        if (active) {
          setReceipts(Object.fromEntries(signedEntries.filter((entry): entry is { id: string; url: string } => entry.url !== null).map(entry => [entry.id, entry.url])))
          setReceiptErrors(Object.fromEntries(signedEntries.filter(entry => entry.url === null).map(entry => [entry.id, true])))
        }
      } catch {
        if (active) setError(true)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [])
  const categories = useMemo(() => [...new Set(rows.map(x => x.categorie).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, 'fr')), [rows])
  const filtered = rows.filter(x => (!month || String(x.date_depense).startsWith(month)) && (!category || x.categorie === category))
  return <div className="space-y-5"><div><h1 className="text-2xl font-black text-blue-950">Dépenses</h1><p className="mt-1 text-sm text-slate-500">Consulte les dépenses de l’amicale.</p></div>
    <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="depense-mois">Filtrer par mois</label><input id="depense-mois" className="field" type="month" value={month} onChange={e => setMonth(e.target.value)} /></div><div><label className="label" htmlFor="depense-categorie">Filtrer par catégorie</label><select id="depense-categorie" className="field" value={category} onChange={e => setCategory(e.target.value)}><option value="">Toutes les catégories</option>{categories.map(value => <option key={value} value={value}>{value}</option>)}</select></div></div>
    {loading ? <div className="card animate-pulse space-y-3" aria-label="Chargement des dépenses"><div className="h-4 w-2/3 rounded bg-slate-200"/><div className="h-4 w-1/3 rounded bg-slate-100"/><div className="h-4 w-full rounded bg-slate-100"/></div> : error ? <p className="card text-sm text-slate-600" role="alert">Impossible de charger les dépenses pour le moment.</p> : filtered.length ? <div className="space-y-3">{filtered.map(x => <article key={x.id} className="card rounded-[1.5rem]"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="break-words font-black text-slate-900">{x.intitule}</p><p className="mt-1 text-sm text-slate-500">{formatDate(x.date_depense)} · {x.categorie || 'Sans catégorie'}</p></div><p className="shrink-0 text-right font-black text-blue-950">{formatFcfa(x.montant)}</p></div>{x.recu_path && receipts[x.id] && <a className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-sm font-bold text-blue-800 hover:bg-blue-100 focus-visible:outline-blue-600" href={receipts[x.id]} target="_blank" rel="noreferrer"><FileText size={17} aria-hidden="true" />Voir le reçu</a>}{x.recu_path && receiptErrors[x.id] && <p className="mt-3 text-xs text-slate-500" role="status">Le reçu est indisponible pour le moment.</p>}</article>)}</div> : <div className="card rounded-[1.5rem] py-8 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-blue-700"><ReceiptText size={22} aria-hidden="true" /></span><p className="mt-3 font-bold text-slate-800">Aucune dépense pour ces filtres</p><p className="mt-1 text-sm text-slate-500">Essaie une autre période ou catégorie.</p></div>}
  </div>
}

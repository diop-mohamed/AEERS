import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ChevronDown, FileText, Pencil, PlusCircle, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { formatDate, formatFcfa } from '../lib/utils'
import type { Recette } from '../types'
import { FrenchDateInput } from '../components/FrenchDateInput'

type RecetteRow = Pick<Recette, 'id' | 'intitule' | 'provenance' | 'categorie' | 'montant' | 'date_recette' | 'note' | 'piece_path'>
type RecetteForm = { intitule: string; provenance: string; categorie: string; montant: string; date_recette: string; note: string }
const categoriesProposees = ['Subvention', 'Don', 'Activité', 'Autre']
const nouvelleForme = (): RecetteForm => ({ intitule: '', provenance: '', categorie: '', montant: '', date_recette: new Date().toISOString().slice(0, 10), note: '' })

function extensionPiece(file: File) {
  const extension = file.name.match(/\.(pdf|jpg|png|webp)$/i)?.[0].toLowerCase()
  const types: Record<string, string> = { '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }
  return extension && (!file.type || file.type === types[extension]) ? extension : null
}

export default function AutresEntrees() {
  const { membre } = useAuth()
  const canManage = membre?.role === 'tresorier'
  const canRead = Boolean(membre && membre.statut === 'valide')
  const [rows, setRows] = useState<RecetteRow[]>([])
  const [signedReceipts, setSignedReceipts] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [pieceFile, setPieceFile] = useState<File | null>(null)
  const [form, setForm] = useState<RecetteForm>(nouvelleForme)
  const [showCategories, setShowCategories] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const { data, error } = await supabase.from('recettes')
        .select('id, intitule, provenance, categorie, montant, date_recette, note, piece_path')
        .order('date_recette', { ascending: false })
      if (error) { setLoadError(true); return }
      const entries = data ?? []
      setRows(entries)
      const signed = await Promise.all(entries.filter((row): row is RecetteRow & { piece_path: string } => row.piece_path !== null).map(async row => {
        try {
          const { data: signedData, error: signedError } = await supabase.storage.from('recus').createSignedUrl(row.piece_path, 60 * 60)
          return signedError ? null : [row.id, signedData.signedUrl] as const
        } catch {
          return null
        }
      }))
      setSignedReceipts(Object.fromEntries(signed.filter((entry): entry is readonly [string, string] => entry !== null)))
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (canRead) void load() }, [canRead, load])

  const suggestions = useMemo(() => [...new Set([...categoriesProposees, ...rows.map(row => row.categorie).filter((value): value is string => Boolean(value))])], [rows])
  const resetForm = () => {
    setEditingId(null)
    setPieceFile(null)
    setForm(nouvelleForme())
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canManage) return
    const montant = Number(form.montant)
    if (!form.intitule.trim()) { setMessage('L’intitulé est obligatoire.'); return }
    if (!form.provenance.trim()) { setMessage('La provenance est obligatoire.'); return }
    if (!form.categorie.trim()) { setMessage('La catégorie est obligatoire. Choisis ou saisis une catégorie.'); return }
    if (!Number.isSafeInteger(montant) || montant <= 0) { setMessage('Saisis un montant entier positif en FCFA.'); return }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date_recette)) { setMessage('Choisis une date valide.'); return }
    const pieceExtension = pieceFile ? extensionPiece(pieceFile) : null
    if (pieceFile && (pieceFile.size > 5 * 1024 * 1024 || !pieceExtension)) {
      setMessage('La pièce justificative doit être un fichier PDF, JPG, PNG ou WEBP de 5 Mo maximum.')
      return
    }

    const id = editingId ?? crypto.randomUUID()
    let uploadedPath: string | null = null
    setSaving(true)
    setMessage('')
    try {
      if (pieceFile) {
        uploadedPath = `recettes/${id}/${crypto.randomUUID()}${pieceExtension}`
        const { error } = await supabase.storage.from('recus').upload(uploadedPath, pieceFile, { upsert: true, contentType: pieceFile.type })
        if (error) { setMessage('La pièce justificative n’a pas pu être envoyée. Vérifie le format, la taille et tes autorisations.'); return }
      }

      const payload = {
        intitule: form.intitule.trim(),
        provenance: form.provenance.trim(),
        categorie: form.categorie.trim(),
        montant,
        date_recette: form.date_recette,
        note: form.note.trim() || null,
        ...(uploadedPath ? { piece_path: uploadedPath } : {}),
      }
      const result = editingId
        ? await supabase.from('recettes').update(payload).eq('id', id)
        : await supabase.from('recettes').insert({ id, ...payload })
      if (result.error) {
        if (uploadedPath) await supabase.storage.from('recus').remove([uploadedPath])
        setMessage('L’entrée n’a pas pu être enregistrée. Vérifie tes autorisations puis réessaie.')
        return
      }
      if (editingId && uploadedPath) {
        const previousPath = rows.find(row => row.id === editingId)?.piece_path
        if (previousPath && previousPath !== uploadedPath) await supabase.storage.from('recus').remove([previousPath])
      }
      setMessage(editingId ? 'Entrée modifiée.' : 'Entrée enregistrée.')
      resetForm()
      await load()
    } catch {
      if (uploadedPath) {
        try { await supabase.storage.from('recus').remove([uploadedPath]) } catch { /* Nettoyage facultatif après échec. */ }
      }
      setMessage('L’enregistrement a échoué. Vérifie ta connexion puis réessaie.')
    } finally {
      setSaving(false)
    }
  }

  const edit = (row: RecetteRow) => {
    setEditingId(row.id)
    setPieceFile(null)
    setForm({ intitule: row.intitule, provenance: row.provenance, categorie: row.categorie ?? '', montant: String(row.montant), date_recette: row.date_recette, note: row.note ?? '' })
  }

  const remove = async (row: RecetteRow) => {
    if (!canManage || !window.confirm(`Supprimer l’entrée « ${row.intitule} » ?`)) return
    setSaving(true)
    setMessage('')
    try {
      const { error } = await supabase.from('recettes').delete().eq('id', row.id)
      if (error) { setMessage('L’entrée n’a pas pu être supprimée. Vérifie tes autorisations puis réessaie.'); return }
      let pieceWarning = false
      if (row.piece_path) {
        const { error: storageError } = await supabase.storage.from('recus').remove([row.piece_path])
        pieceWarning = Boolean(storageError)
      }
      setMessage(pieceWarning ? 'Entrée supprimée, mais la pièce justificative n’a pas pu être supprimée.' : 'Entrée supprimée.')
      if (editingId === row.id) resetForm()
      await load()
    } catch {
      setMessage('La suppression a échoué. Vérifie ta connexion puis réessaie.')
    } finally {
      setSaving(false)
    }
  }

  if (!canRead) return <section className="card" role="alert"><h2 className="font-black text-blue-950">Accès réservé</h2><p className="mt-2 text-sm text-slate-600">Cette liste est réservée aux membres validés.</p></section>

  return <section className="card space-y-4" aria-labelledby="autres-entrees-title">
    <div><h2 id="autres-entrees-title" className="font-black text-blue-950">Autres entrées</h2><p className="mt-1 text-sm text-slate-600">Subventions, dons et autres recettes de l’amicale. {canManage ? 'Gestion réservée au trésorier.' : 'Lecture seule.'}</p></div>
    {message && <p className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm font-semibold text-blue-900" role="status">{message}</p>}
    {canManage && <form onSubmit={submit} className="space-y-3 rounded-2xl border border-blue-100 bg-blue-50/40 p-4">
      <h3 className="font-bold text-blue-950">{editingId ? 'Modifier une entrée' : 'Ajouter une entrée'}</h3>
      <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="recette-intitule">Intitulé</label><input id="recette-intitule" className="field" value={form.intitule} onChange={event => setForm(current => ({ ...current, intitule: event.target.value }))} maxLength={200} required /></div><div><label className="label" htmlFor="recette-provenance">Provenance</label><input id="recette-provenance" className="field" value={form.provenance} onChange={event => setForm(current => ({ ...current, provenance: event.target.value }))} placeholder="Ex. Mairie de Sokone" maxLength={200} required /></div></div>
      <div className="grid gap-3 sm:grid-cols-3"><div><label className="label" htmlFor="recette-categorie">Catégorie (obligatoire)</label><div className="relative"><input id="recette-categorie" className="field pr-12" value={form.categorie} onFocus={() => setShowCategories(true)} onBlur={() => window.setTimeout(() => setShowCategories(false), 120)} onChange={event => { setForm(current => ({ ...current, categorie: event.target.value })); setShowCategories(true) }} onInvalid={event => event.currentTarget.setCustomValidity('La catégorie est obligatoire.')} onInput={event => event.currentTarget.setCustomValidity('')} placeholder="Choisir ou saisir" maxLength={100} required aria-expanded={showCategories} aria-controls="recette-categories" /><button type="button" className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl text-slate-500 hover:bg-slate-100" aria-label="Afficher les catégories" onMouseDown={event => event.preventDefault()} onClick={() => setShowCategories(current => !current)}><ChevronDown size={18} aria-hidden="true" /></button>{showCategories && suggestions.length > 0 && <div id="recette-categories" className="absolute left-0 right-0 z-40 mt-1 max-h-48 overflow-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-lg">{suggestions.filter(value => value.toLocaleLowerCase('fr').includes(form.categorie.toLocaleLowerCase('fr'))).map(value => <button type="button" key={value} className="block w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-blue-50"       onMouseDown={event => event.preventDefault()} onClick={() => { setForm(current => ({ ...current, categorie: value })); setShowCategories(false) }}>{value}</button>)}</div>}</div></div><div><label className="label" htmlFor="recette-montant">Montant (FCFA)</label><input id="recette-montant" className="field" type="number" min="1" step="1" inputMode="numeric" value={form.montant} onChange={event => setForm(current => ({ ...current, montant: event.target.value }))} required /></div><div><label className="label" htmlFor="recette-date">Date</label><FrenchDateInput id="recette-date" value={form.date_recette} onValueChange={date_recette => setForm(current => ({ ...current, date_recette }))} required /></div></div>
      <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="recette-note">Note (facultative)</label><textarea id="recette-note" className="field min-h-20" value={form.note} onChange={event => setForm(current => ({ ...current, note: event.target.value }))} maxLength={1000} /></div><div><label className="label" htmlFor="recette-piece">Pièce justificative (facultative)</label><input id="recette-piece" className="field" type="file" accept=".pdf,.jpg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={event => setPieceFile(event.target.files?.[0] ?? null)} /><p className="mt-1 text-xs text-slate-500">Image ou PDF, 5 Mo maximum. {pieceFile ? `Sélection : ${pieceFile.name}` : ''}</p></div></div>
      <div className="flex flex-col gap-2 sm:flex-row"><button className="primary flex-1" disabled={saving}><span className="inline-flex items-center justify-center gap-2"><PlusCircle size={17} aria-hidden="true" />{saving ? 'Enregistrement…' : editingId ? 'Enregistrer les modifications' : 'Ajouter l’entrée'}</span></button>{editingId && <button type="button" className="secondary" onClick={resetForm}>Annuler</button>}</div>
    </form>}
    {loading ? <p className="text-sm text-slate-500" role="status">Chargement des entrées…</p> : loadError ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600" role="alert">Impossible de charger les autres entrées pour le moment.</p> : rows.length ? <div className="space-y-2">{rows.map(row => <article key={row.id} className="rounded-2xl border border-blue-50 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-bold text-blue-950">{row.intitule}</h3><p className="mt-1 text-sm text-slate-600">{row.provenance} · {row.categorie || 'Sans catégorie'}</p><p className="mt-1 text-xs text-slate-500">{formatDate(row.date_recette)}{row.note ? ` · ${row.note}` : ''}</p></div><strong className="shrink-0 text-blue-950">{formatFcfa(row.montant)}</strong></div>{row.piece_path && signedReceipts[row.id] && <a className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-sm font-bold text-blue-800" href={signedReceipts[row.id]} target="_blank" rel="noreferrer"><FileText size={16} aria-hidden="true" />Voir la pièce</a>}{canManage && <div className="mt-3 flex gap-2"><button type="button" className="secondary flex min-h-10 items-center gap-2 px-3 py-2 text-sm" onClick={() => edit(row)}><Pencil size={16} aria-hidden="true" />Modifier</button><button type="button" className="secondary flex min-h-10 items-center gap-2 border-red-100 px-3 py-2 text-sm text-red-700 hover:bg-red-50" disabled={saving} onClick={() => void remove(row)}><Trash2 size={16} aria-hidden="true" />Supprimer</button></div>}</article>)}</div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Aucune autre entrée enregistrée.</p>}
  </section>
}

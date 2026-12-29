import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatDate, formatFcfa } from '../lib/utils'

export default function Depenses() {
  const [rows, setRows] = useState<any[]>([])
  const [month, setMonth] = useState('')
  useEffect(() => { supabase.from('depenses').select('*').order('date_depense', { ascending: false }).then(({ data }) => setRows(data ?? [])) }, [])
  const filtered = rows.filter(x => !month || String(x.date_depense).startsWith(month))
  return <div className="space-y-4"><h1 className="text-2xl font-black text-teal-900">Dépenses</h1><div><label className="label">Filtrer par mois</label><input className="field" type="month" value={month} onChange={e => setMonth(e.target.value)} /></div><div className="space-y-3">{filtered.map(x => <article key={x.id} className="card"><div className="flex justify-between gap-3"><div><p className="font-black">{x.intitule}</p><p className="mt-1 text-xs text-slate-500">{formatDate(x.date_depense)} · {x.categorie || 'Sans catégorie'}</p></div><p className="font-black text-red-700">{formatFcfa(x.montant)}</p></div></article>)}</div>{!filtered.length && <p className="card text-sm text-slate-500">Aucune dépense pour cette période.</p>}</div>
}

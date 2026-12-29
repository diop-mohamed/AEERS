import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Annuaire() {
  const [rows, setRows] = useState<any[]>([])
  const [search, setSearch] = useState('')
  useEffect(() => { supabase.from('annuaire').select('*').order('prenom').then(({ data }) => setRows(data ?? [])) }, [])
  const filtered = rows.filter(x => `${x.prenom ?? ''} ${x.nom ?? ''}`.toLowerCase().includes(search.toLowerCase()))
  return <div className="space-y-4"><div className="flex items-end justify-between"><div><h1 className="text-2xl font-black text-teal-900">Annuaire</h1><p className="text-sm text-slate-500">{rows.length} membres</p></div></div><input className="field" value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un prénom ou un nom" /><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{filtered.map(x => <div key={x.membre_id} className="card text-center"><div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-full bg-teal-100 font-black text-teal-800">{String(x.prenom ?? '?')[0]}{String(x.nom ?? '?')[0]}</div><p className="font-bold">{x.prenom} {x.nom}</p></div>)}</div>{!filtered.length && <p className="card text-sm text-slate-500">Aucun membre trouvé.</p>}</div>
}

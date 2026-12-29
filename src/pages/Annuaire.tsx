import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { AnnuaireMembre } from '../types'

export default function Annuaire() {
  const [rows, setRows] = useState<AnnuaireMembre[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const { data, error: queryError } = await supabase.from('annuaire').select('membre_id, prenom, nom, premier_mois_du').order('prenom')
        if (!active) return
        if (queryError) setError(true)
        else setRows(data ?? [])
      } catch {
        if (active) setError(true)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [])
  const filtered = rows.filter(x => `${x.prenom ?? ''} ${x.nom ?? ''}`.toLowerCase().includes(search.toLowerCase()))
  return <div className="space-y-4"><div className="flex items-end justify-between"><div><h1 className="text-2xl font-black text-blue-950">Annuaire</h1><p className="text-sm text-slate-500">{rows.length} membres</p></div></div><label className="sr-only" htmlFor="annuaire-search">Rechercher un prénom ou un nom</label><input id="annuaire-search" className="field" value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un prénom ou un nom" />{loading && <p className="card text-sm text-slate-600" role="status">Chargement de l’annuaire…</p>}{error && <p className="card text-sm text-slate-700" role="alert">Impossible de charger l’annuaire. Vérifie tes autorisations et ta connexion.</p>}{!loading && !error && <><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{filtered.map(x => <div key={x.membre_id} className="card text-center"><div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-full bg-blue-100 font-black text-blue-800">{x.prenom[0]}{x.nom[0]}</div><p className="font-bold">{x.prenom} {x.nom}</p></div>)}</div>{!filtered.length && <p className="card text-sm text-slate-500">Aucun membre trouvé.</p>}</>}</div>
}

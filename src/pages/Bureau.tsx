import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { formatDate } from '../lib/utils'

export default function Bureau() {
  const { membre } = useAuth()
  const [pending, setPending] = useState<any[]>([])
  const [members, setMembers] = useState<any[]>([])
  const [message, setMessage] = useState('')
  const load = async () => {
    const [p, m] = await Promise.all([supabase.from('membres').select('*').eq('statut','en_attente'), supabase.from('membres').select('*').eq('statut','valide').order('prenom')])
    setPending(p.data ?? []); setMembers(m.data ?? [])
  }
  useEffect(() => { void load() }, [])

  const updateStatus = async (id: string, statut: 'valide'|'refuse') => {
    if (!window.confirm(statut === 'valide' ? 'Valider cette inscription ?' : 'Refuser cette inscription ?')) return
    const { error } = await supabase.from('membres').update({ statut }).eq('id', id)
    setMessage(error ? 'Impossible d’effectuer cette action.' : 'Statut de l’inscription mis à jour.')
    await load()
  }

  const changeRole = async (id: string, role: string) => {
    if (membre?.role !== 'president') return
    if (!window.confirm('Confirmer ce changement de rôle ?')) return
    const { error } = await supabase.from('membres').update({ role }).eq('id', id)
    setMessage(error ? 'Impossible de changer le rôle.' : 'Rôle modifié.')
    await load()
  }

  const removeMember = async (target: any) => {
    if (target.role === 'president' || target.id === membre?.id) return
    if (membre?.role === 'adjoint' && target.role !== 'membre') { setMessage('Tu ne peux supprimer que les membres simples.'); return }
    if (!window.confirm(`Supprimer ${target.prenom} ${target.nom} ?`)) return
    await supabase.storage.from('photos').remove([`${target.id}/photo.jpg`])
    const { error } = await supabase.from('membres').delete().eq('id', target.id)
    setMessage(error ? 'Impossible de supprimer ce membre.' : 'Membre supprimé.')
    await load()
  }

  return <div className="space-y-5"><h1 className="text-2xl font-black text-teal-900">Espace bureau</h1>{message && <p className="card text-sm font-bold text-teal-800">{message}</p>}<section className="space-y-3"><h2 className="font-black">Inscriptions en attente ({pending.length})</h2>{pending.map(x => <article key={x.id} className="card"><p className="font-black">{x.prenom} {x.nom}</p><p className="text-sm text-slate-500">Téléphone : {x.telephone}</p><p className="text-xs text-slate-500">Demandé le {formatDate(x.date_inscription)}</p><div className="mt-3 grid grid-cols-2 gap-2"><button className="primary" onClick={() => updateStatus(x.id,'valide')}>Valider</button><button className="secondary text-red-700" onClick={() => updateStatus(x.id,'refuse')}>Refuser</button></div></article>)}</section>
    <section className="space-y-3"><h2 className="font-black">Membres validés ({members.length})</h2>{members.map(x => <article key={x.id} className="card"><div className="flex justify-between gap-3"><div><p className="font-black">{x.prenom} {x.nom}</p><p className="text-sm text-slate-500">{x.numero_membre || 'Sans numéro'} · {x.role}</p></div><button onClick={() => removeMember(x)} className="text-sm font-bold text-red-700">Supprimer</button></div>{membre?.role === 'president' && x.role !== 'president' && <select className="field" value={x.role} onChange={e => changeRole(x.id,e.target.value)}><option value="membre">Membre</option><option value="adjoint">Adjoint</option><option value="tresorier">Trésorier</option><option value="secretaire">Secrétaire</option></select>}</article>)}</section></div>
}

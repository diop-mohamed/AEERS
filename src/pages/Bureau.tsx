import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { formatDate } from '../lib/utils'
import type { Role, Statut } from '../types'

type BureauMember = {
  id: string
  nom: string
  prenom: string
  telephone: string
  photo_path: string | null
  date_inscription: string | null
  role: Role
  statut: Statut
  numero_membre: string | null
}
type EditableRole = Extract<Role, 'membre' | 'adjoint' | 'tresorier' | 'secretaire'>

export default function Bureau() {
  const { membre } = useAuth()
  const [pending, setPending] = useState<BureauMember[]>([])
  const [members, setMembers] = useState<BureauMember[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null)
  const [loadError, setLoadError] = useState(false)

  const load = async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const [p, m] = await Promise.all([
        supabase.from('membres').select('id, nom, prenom, telephone, photo_path, date_inscription, role, statut, numero_membre').eq('statut', 'en_attente'),
        supabase.from('membres').select('id, nom, prenom, telephone, photo_path, date_inscription, role, statut, numero_membre').eq('statut', 'valide').order('prenom'),
      ])
      if (p.error || m.error) throw new Error('member-list')
      setPending(p.data ?? [])
      setMembers(m.data ?? [])
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { void load() }, [])

  const updateStatus = async (id: string, statut: 'valide' | 'refuse') => {
    if (membre?.role !== 'president' && membre?.role !== 'adjoint') return
    if (!window.confirm(statut === 'valide' ? 'Valider cette inscription ?' : 'Refuser cette inscription ?')) return
    setBusyMemberId(id)
    try {
      const { data, error } = await supabase.from('membres').update({ statut }).eq('id', id).eq('statut', 'en_attente').select('id').maybeSingle()
      if (error) { setMessage('La mise à jour du statut a échoué. Vérifie tes autorisations puis réessaie.'); return }
      if (!data) { setMessage('Cette inscription a déjà été traitée ou n’est plus accessible.'); return }
      setMessage(statut === 'valide' ? 'Inscription validée.' : 'Inscription refusée.')
      await load()
    } catch {
      setMessage('La mise à jour du statut a échoué. Vérifie ta connexion puis réessaie.')
    } finally {
      setBusyMemberId(null)
    }
  }

  const changeRole = async (target: BureauMember, role: EditableRole) => {
    if (membre?.role !== 'president' || target.role === 'president' || target.id === membre.id) return
    if (!(['membre', 'adjoint', 'tresorier', 'secretaire'] as const).includes(role)) return
    if (!window.confirm('Confirmer ce changement de rôle ?')) return
    setBusyMemberId(target.id)
    try {
      const { data, error } = await supabase.from('membres').update({ role }).eq('id', target.id).neq('role', 'president').select('id').maybeSingle()
      if (error) { setMessage('Le changement de rôle a échoué. Vérifie tes autorisations puis réessaie.'); return }
      if (!data) { setMessage('Ce membre n’est plus accessible ou son rôle ne peut pas être modifié.'); return }
      setMessage('Rôle modifié.')
      await load()
    } catch {
      setMessage('Le changement de rôle a échoué. Vérifie ta connexion puis réessaie.')
    } finally {
      setBusyMemberId(null)
    }
  }

  const removeMember = async (target: BureauMember) => {
    if ((membre?.role !== 'president' && membre?.role !== 'adjoint') || target.role === 'president' || target.id === membre.id) return
    if (membre.role === 'adjoint' && target.role !== 'membre') { setMessage('Tu ne peux supprimer que les membres simples.'); return }
    if (!window.confirm(`Supprimer ${target.prenom} ${target.nom} ? Cette action est irréversible.`)) return
    setBusyMemberId(target.id)
    try {
      const { data, error } = await supabase.from('membres').delete().eq('id', target.id).neq('role', 'president').select('id').maybeSingle()
      if (error) { setMessage('La suppression du membre a échoué. Aucune photo n’a été supprimée.'); return }
      if (!data) { setMessage('Ce membre est introuvable ou sa suppression n’est pas autorisée.'); return }

      let photoFailure = false
      if (target.photo_path) {
        try {
          const { error: photoError } = await supabase.storage.from('photos').remove([target.photo_path])
          photoFailure = Boolean(photoError)
        } catch {
          photoFailure = true
        }
      }
      setMessage(photoFailure
        ? 'Membre retiré, mais sa photo n’a pas pu être supprimée. Contacte l’administrateur pour nettoyer le fichier privé; vérifie aussi la conservation de l’historique financier côté base.'
        : 'Membre retiré. La conservation de son historique financier doit être vérifiée côté base avant de considérer l’opération terminée.')
      await load()
    } catch {
      setMessage('La suppression a rencontré une erreur réseau. Vérifie si le membre est toujours présent avant de réessayer.')
    } finally {
      setBusyMemberId(null)
    }
  }

  return <div className="space-y-5"><h1 className="text-2xl font-black text-blue-950">Espace bureau</h1>{message && <p className="card text-sm font-bold text-blue-900" role="status">{message}</p>}{loadError && <p className="card text-sm text-slate-700" role="alert">Impossible de charger les membres. Vérifie tes autorisations et ta connexion.</p>}{loading && <p className="card text-sm text-slate-600" role="status">Chargement des membres…</p>}
    {!loading && !loadError && <><section className="space-y-3"><h2 className="font-black">Inscriptions en attente ({pending.length})</h2>{pending.map(x => <article key={x.id} className="card"><p className="font-black">{x.prenom} {x.nom}</p><p className="text-sm text-slate-500">Téléphone : {x.telephone}</p><p className="text-xs text-slate-500">Demandé le {formatDate(x.date_inscription)}</p><div className="mt-3 grid grid-cols-2 gap-2"><button className="primary" disabled={busyMemberId === x.id} onClick={() => updateStatus(x.id, 'valide')}>Valider</button><button className="secondary" disabled={busyMemberId === x.id} onClick={() => updateStatus(x.id, 'refuse')}>Refuser</button></div></article>)}{pending.length === 0 && <p className="card text-sm text-slate-500">Aucune inscription en attente.</p>}</section>
    <section className="space-y-3"><h2 className="font-black">Membres validés ({members.length})</h2>{members.map(x => <article key={x.id} className="card"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-black">{x.prenom} {x.nom}</p><p className="text-sm text-slate-500">{x.numero_membre || 'Sans numéro'} · {x.role}</p></div><div className="flex items-center gap-3">{membre?.role === 'president' && x.role !== 'president' && x.id !== membre.id && <select aria-label={`Rôle de ${x.prenom} ${x.nom}`} className="field mt-0 w-auto" value={x.role} disabled={busyMemberId === x.id} onChange={e => changeRole(x, e.target.value as EditableRole)}><option value="membre">Membre</option><option value="adjoint">Adjoint</option><option value="tresorier">Trésorier</option><option value="secretaire">Secrétaire</option></select>}{x.role !== 'president' && x.id !== membre?.id && (membre?.role === 'president' || (membre?.role === 'adjoint' && x.role === 'membre')) && <button disabled={busyMemberId === x.id} onClick={() => removeMember(x)} className="text-sm font-bold text-red-700 disabled:opacity-50">Supprimer</button>}</div></div></article>)}</section></>}
  </div>
}

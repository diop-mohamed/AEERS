import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { formatDate } from '../lib/utils'
import type { Membre, Role, Tuteur } from '../types'
import { Building2, CircleUserRound, Search, UserRound } from 'lucide-react'

type BureauMember = Pick<Membre, 'id' | 'nom' | 'prenom' | 'telephone' | 'photo_path' | 'date_inscription' | 'role' | 'statut' | 'numero_membre' | 'filiere' | 'localite'>
type EditableRole = Extract<Role, 'membre' | 'adjoint' | 'tresorier' | 'secretaire'>
const roleLabels: Record<Role, string> = { membre: 'Membre', secretaire: 'Secrétaire', tresorier: 'Trésorier', adjoint: 'Adjoint', president: 'Président' }
const PAGE_SIZE = 500

async function fetchMembersByStatus(statut: 'en_attente' | 'valide') {
  const rows: BureauMember[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase.from('membres')
      .select('id, nom, prenom, telephone, photo_path, date_inscription, role, statut, numero_membre, filiere, localite')
      .eq('statut', statut)
      .order(statut === 'en_attente' ? 'date_inscription' : 'prenom', { ascending: statut !== 'en_attente' })
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    const page = data ?? []
    rows.push(...page)
    if (page.length < PAGE_SIZE) return rows
  }
}

export default function Bureau() {
  const { membre } = useAuth()
  const [pending, setPending] = useState<BureauMember[]>([])
  const [members, setMembers] = useState<BureauMember[]>([])
  const [tuteurs, setTuteurs] = useState<Record<string, Tuteur>>({})
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [detailError, setDetailError] = useState(false)
  const [photoError, setPhotoError] = useState(false)
  const loadRequest = useRef(0)

  const load = async () => {
    const requestId = ++loadRequest.current
    if (membre?.role !== 'president' && membre?.role !== 'adjoint') {
      setLoading(false)
      setLoadError(true)
      return
    }
    setLoading(true)
    setLoadError(false)
    setDetailError(false)
    setPhotoError(false)
    try {
      const [pendingRows, memberRows] = await Promise.all([
        fetchMembersByStatus('en_attente'),
        fetchMembersByStatus('valide'),
      ])
      if (requestId !== loadRequest.current) return
      const allRows = [...pendingRows, ...memberRows]
      const memberIds = [...new Set(allRows.map(row => row.id))]

      let tutorRows: Tuteur[] = []
      if (memberIds.length) {
        const tutorResult = await supabase.from('tuteurs').select('membre_id, nom_tuteur, telephone_tuteur').in('membre_id', memberIds)
        if (requestId !== loadRequest.current) return
        if (tutorResult.error) setDetailError(true)
        else tutorRows = tutorResult.data ?? []
      }

      const signedPhotos = await Promise.all(allRows.filter((row): row is typeof row & { photo_path: string } => row.photo_path !== null).map(async row => {
        try {
          const { data, error } = await supabase.storage.from('photos').createSignedUrl(row.photo_path, 60 * 60)
          return error ? null : [row.id, data.signedUrl] as const
        } catch {
          return null
        }
      }))
      if (requestId !== loadRequest.current) return

      setPending(pendingRows)
      setMembers(memberRows)
      setTuteurs(Object.fromEntries(tutorRows.map(tuteur => [tuteur.membre_id, tuteur])))
      setPhotos(Object.fromEntries(signedPhotos.filter((entry): entry is readonly [string, string] => entry !== null)))
      setPhotoError(signedPhotos.some(entry => entry === null))
    } catch {
      if (requestId === loadRequest.current) setLoadError(true)
    } finally {
      if (requestId === loadRequest.current) setLoading(false)
    }
  }
  useEffect(() => { void load() }, [membre?.role])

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
      const photoPath = target.photo_path
      if (photoPath) {
        try {
          const { error: photoError } = await supabase.storage.from('photos').remove([photoPath])
          photoFailure = Boolean(photoError)
        } catch {
          photoFailure = true
        }
      }
      setMessage(photoFailure
        ? 'Membre supprimé, mais sa photo privée n’a pas pu être supprimée. Contacte l’administrateur pour nettoyer ce fichier.'
        : 'Membre supprimé. Les cotisations et paiements restent soumis aux règles de conservation de la base.')
      await load()
    } catch {
      setMessage('La suppression a rencontré une erreur réseau. Vérifie si le membre est toujours présent avant de réessayer.')
    } finally {
      setBusyMemberId(null)
    }
  }

  const filteredMembers = members.filter(member => `${member.prenom} ${member.nom}`.toLocaleLowerCase('fr').includes(search.trim().toLocaleLowerCase('fr')))
  const memberDetails = (person: BureauMember) => {
    const tutor = tuteurs[person.id]
    return <div className="mt-4 grid gap-3 border-t border-blue-100 pt-4 text-sm sm:grid-cols-2">
      <p><span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Téléphone</span><a className="mt-1 inline-block font-semibold text-blue-800" href={`tel:${person.telephone}`}>{person.telephone || '—'}</a></p>
      <p><span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Filière</span><span className="mt-1 block font-medium text-slate-800">{person.filiere || '—'}</span></p>
      <p><span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Localité</span><span className="mt-1 block font-medium text-slate-800">{person.localite || '—'}</span></p>
      <p><span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Numéro de membre</span><span className="mt-1 block font-medium text-slate-800">{person.numero_membre || '—'}</span></p>
      <p><span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Tuteur</span><span className="mt-1 block font-medium text-slate-800">{tutor?.nom_tuteur || '—'}</span>{tutor?.telephone_tuteur && <a className="mt-1 inline-block text-blue-800" href={`tel:${tutor.telephone_tuteur}`}>{tutor.telephone_tuteur}</a>}</p>
    </div>
  }
  const photo = (person: BureauMember) => <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-50 text-blue-700 ring-2 ring-blue-100">{photos[person.id] ? <img src={photos[person.id]} alt={`Photo de ${person.prenom} ${person.nom}`} className="h-full w-full object-cover" /> : <CircleUserRound size={28} aria-hidden="true" />}</div>

  return <div className="mx-auto max-w-4xl space-y-6">
    <header className="rounded-[1.75rem] bg-gradient-to-br from-[#0B2A6F] to-[#1E88E5] p-5 text-white shadow-lg shadow-blue-950/10 sm:p-7"><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"><Building2 size={24} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-100">Administration des membres</p><h1 className="mt-1 text-2xl font-black">Espace bureau</h1></div></div><p className="mt-4 text-sm text-blue-50">Inscriptions à traiter et fiches des membres de l’AEERS.</p></header>
    {message && <p className="card border-blue-200 text-sm font-bold text-blue-900" role="status">{message}</p>}
    {loadError && <p className="card text-sm text-slate-700" role="alert">Impossible de charger les données du bureau. La base a peut-être refusé l’accès, ou la connexion est indisponible.</p>}
    {detailError && !loadError && <p className="card text-sm text-slate-700" role="alert">Les fiches des tuteurs n’ont pas pu être chargées. Vérifie les autorisations du bureau.</p>}
    {photoError && !loadError && <p className="card text-sm text-slate-700" role="status">Certaines photos privées sont indisponibles. Vérifie les autorisations du stockage.</p>}
    {loading && <p className="card animate-pulse text-sm text-slate-600" role="status">Chargement des données du bureau…</p>}
    {!loading && !loadError && <>
      <section className="space-y-3" aria-labelledby="pending-title">
        <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-blue-700">À traiter</p><h2 id="pending-title" className="text-lg font-black text-blue-950">Inscriptions en attente <span className="text-blue-700">({pending.length})</span></h2></div></div>
        {pending.length === 0 && <div className="card rounded-[1.5rem] py-7 text-center"><p className="font-bold text-slate-800">Aucune inscription en attente</p><p className="mt-1 text-sm text-slate-500">Les nouvelles demandes apparaîtront ici.</p></div>}
        {pending.map(person => <article key={person.id} className="card rounded-[1.5rem] border-blue-100">
          <div className="flex items-start gap-3">{photo(person)}<div className="min-w-0 flex-1"><h3 className="font-black text-blue-950">{person.prenom} {person.nom}</h3><p className="mt-1 text-xs text-slate-500">Demande reçue le {formatDate(person.date_inscription)}</p></div><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">En attente</span></div>
          {memberDetails(person)}
          <div className="mt-4 grid grid-cols-2 gap-3"><button type="button" className="primary" disabled={busyMemberId === person.id} onClick={() => updateStatus(person.id, 'valide')}>{busyMemberId === person.id ? 'Traitement…' : 'Valider'}</button><button type="button" className="secondary border-blue-200 text-blue-800" disabled={busyMemberId === person.id} onClick={() => updateStatus(person.id, 'refuse')}>Refuser</button></div>
        </article>)}
      </section>
      <section className="space-y-3" aria-labelledby="members-title">
        <div><p className="text-xs font-bold uppercase tracking-wide text-blue-700">Répertoire</p><h2 id="members-title" className="text-lg font-black text-blue-950">Membres validés <span className="text-blue-700">({members.length})</span></h2></div>
        <label className="relative block"><span className="sr-only">Rechercher un membre par nom</span><Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={19} aria-hidden="true" /><input className="field mt-0 pl-11" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher par prénom ou nom" /></label>
        {filteredMembers.length === 0 && <p className="card text-sm text-slate-500">{members.length ? 'Aucun membre ne correspond à cette recherche.' : 'Aucun membre validé.'}</p>}
        {filteredMembers.map(person => <article key={person.id} className="card rounded-[1.5rem]">
          <div className="flex items-start gap-3">{photo(person)}<div className="min-w-0 flex-1"><h3 className="font-black text-blue-950">{person.prenom} {person.nom}</h3><p className="mt-1 text-sm text-slate-600">N° {person.numero_membre || '—'}</p><span className="mt-2 inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">{roleLabels[person.role]}</span></div>
            {person.role !== 'president' && person.id !== membre?.id && <div className="flex shrink-0 flex-col items-end gap-2">{membre?.role === 'president' && <select aria-label={`Changer le rôle de ${person.prenom} ${person.nom}`} className="field mt-0 min-h-10 w-auto py-2 text-sm" value={person.role} disabled={busyMemberId === person.id} onChange={event => void changeRole(person, event.target.value as EditableRole)}><option value="membre">Membre</option><option value="adjoint">Adjoint</option><option value="tresorier">Trésorier</option><option value="secretaire">Secrétaire</option></select>}{(membre?.role === 'president' || (membre?.role === 'adjoint' && person.role === 'membre')) && <button type="button" disabled={busyMemberId === person.id} onClick={() => void removeMember(person)} className="rounded-xl px-3 py-2 text-sm font-bold text-blue-800 hover:bg-blue-50 disabled:opacity-50">{busyMemberId === person.id ? 'Suppression…' : 'Supprimer'}</button>}</div>}
          </div>
          <details className="mt-4 border-t border-blue-100 pt-3"><summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold text-blue-800"><UserRound size={17} aria-hidden="true" />Fiche détaillée</summary>{memberDetails(person)}</details>
        </article>)}
      </section>
    </>}
  </div>
}

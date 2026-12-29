import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

export default function Profil() {
  const { membre, refreshMember } = useAuth()
  const [tuteur, setTuteur] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => { if (membre) supabase.from('tuteurs').select('*').eq('membre_id', membre.id).maybeSingle().then(({ data }) => setTuteur(data)) }, [membre])

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (!membre) return
    const form = new FormData(e.currentTarget)
    setBusy(true); setMessage('')
    const membreUpdate = { nom: String(form.get('nom')).trim(), prenom: String(form.get('prenom')).trim(), telephone: String(form.get('telephone')).trim() }
    const memberResult = await supabase.from('membres').update(membreUpdate).eq('id', membre.id)
    const tutorResult = await supabase.from('tuteurs').update({ nom_tuteur: String(form.get('nomTuteur')).trim(), telephone_tuteur: String(form.get('telephoneTuteur')).trim() }).eq('membre_id', membre.id)
    setMessage(memberResult.error || tutorResult.error ? 'Impossible d’enregistrer les modifications.' : 'Profil enregistré.')
    await refreshMember(); setBusy(false)
  }

  if (!membre) return null
  return <div className="mx-auto max-w-lg space-y-4"><h1 className="text-2xl font-black text-teal-900">Mon profil</h1><form className="card space-y-4" onSubmit={save}><div className="grid gap-4 sm:grid-cols-2"><div><label className="label">Prénom</label><input name="prenom" className="field" defaultValue={membre.prenom} /></div><div><label className="label">Nom</label><input name="nom" className="field" defaultValue={membre.nom} /></div></div><div><label className="label">Téléphone</label><input name="telephone" className="field" defaultValue={membre.telephone} /></div><div><label className="label">Nom du tuteur</label><input name="nomTuteur" className="field" defaultValue={tuteur?.nom_tuteur ?? ''} /></div><div><label className="label">Téléphone du tuteur</label><input name="telephoneTuteur" className="field" defaultValue={tuteur?.telephone_tuteur ?? ''} /></div>{message && <p className="text-sm font-semibold text-teal-800">{message}</p>}<button className="primary w-full" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button></form></div>
}

import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import Logo from '../components/Logo'

async function compressPhoto(file: File) {
  const bitmap = await createImageBitmap(file)
  const size = 600
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const side = Math.min(bitmap.width, bitmap.height)
  const sx = (bitmap.width - side) / 2
  const sy = (bitmap.height - side) / 2
  canvas.getContext('2d')?.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size)
  bitmap.close()
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Compression impossible')), 'image/jpeg', 0.82))
}

const telephoneValide = (telephone: string) => {
  const chiffres = telephone.replace(/\D/g, '')
  return /^[+0-9 ()-]+$/.test(telephone) && chiffres.length >= 7 && chiffres.length <= 15
}
const typesPhotoAcceptes = ['image/jpeg', 'image/png', 'image/webp']

export default function Inscription() {
  const { session, refreshMember } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const cameraInput = useRef<HTMLInputElement>(null)
  const galleryInput = useRef<HTMLInputElement>(null)

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!session) return
    const email = session.user.email
    if (!email) return setError('Ton compte Google ne fournit pas d’adresse e-mail vérifiable. Réessaie avec un autre compte.')

    const form = new FormData(e.currentTarget)
    const nom = String(form.get('nom') ?? '').trim()
    const prenom = String(form.get('prenom') ?? '').trim()
    const telephone = String(form.get('telephone') ?? '').trim()
    const filiere = String(form.get('filiere') ?? '').trim()
    const localite = String(form.get('localite') ?? '').trim()
    const nomTuteur = String(form.get('nomTuteur') ?? '').trim()
    const telephoneTuteur = String(form.get('telephoneTuteur') ?? '').trim()

    if (!nom) return setError('Le nom est obligatoire.')
    if (!prenom) return setError('Le prénom est obligatoire.')
    if (!telephoneValide(telephone)) return setError('Saisis un numéro de téléphone valide (7 à 15 chiffres).')
    if (!filiere) return setError('La filière, la série ou la classe est obligatoire.')
    if (!localite) return setError('La localité est obligatoire.')
    if (!nomTuteur) return setError('Le nom du tuteur est obligatoire.')
    if (!telephoneValide(telephoneTuteur)) return setError('Saisis un numéro de téléphone valide pour le tuteur (7 à 15 chiffres).')
    if (!photo) return setError('Ajoute une photo de membre depuis ton appareil photo ou ta galerie.')
    if (!typesPhotoAcceptes.includes(photo.type) || photo.size > 2 * 1024 * 1024) {
      setError('La photo doit être au format JPEG, PNG ou WebP et faire moins de 2 Mo.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const membrePayload = {
        id: session.user.id,
        email,
        nom,
        prenom,
        telephone,
        filiere,
        localite,
      }
      const membreResult = await supabase.from('membres').upsert(membrePayload, { onConflict: 'id', ignoreDuplicates: true })
      if (membreResult.error) throw membreResult.error

      const tuteurResult = await supabase.from('tuteurs').upsert({ membre_id: session.user.id, nom_tuteur: nomTuteur, telephone_tuteur: telephoneTuteur }, { onConflict: 'membre_id' })
      if (tuteurResult.error) throw tuteurResult.error

      const compressed = await compressPhoto(photo)
      const path = `${session.user.id}/photo.jpg`
      const upload = await supabase.storage.from('photos').upload(path, compressed, { upsert: true, contentType: 'image/jpeg' })
      if (upload.error) throw upload.error
      const photoResult = await supabase.from('membres').update({ photo_path: path }).eq('id', session.user.id)
      if (photoResult.error) throw photoResult.error

      await refreshMember()
    } catch {
      setError('L’inscription n’a pas pu être enregistrée. Vérifie tes informations puis réessaie.')
    } finally {
      setBusy(false)
    }
  }

  const choisirPhoto = (file: File | null) => {
    setPhoto(file)
    setPreview(file ? URL.createObjectURL(file) : '')
  }

  return <main className="relative min-h-screen overflow-hidden bg-gradient-to-b from-blue-50 via-white to-white px-4 py-7 sm:px-6 sm:py-10">
    <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full text-blue-100" preserveAspectRatio="none" viewBox="0 0 1440 160"><path fill="currentColor" d="M0 70c240 95 480 95 720 20s480-75 720 20v50H0Z" /></svg>
    <div className="mx-auto max-w-2xl">
      <header className="mb-7 text-center sm:mb-9">
        <Logo className="mx-auto mb-4 h-28 w-28 border-blue-100 shadow-lg sm:mb-5 sm:h-32 sm:w-32" alt="Logo AEERS" />
        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-blue-700">Association des Élèves et Étudiants Ressortissants de Sokone</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-[#0B2A6F] sm:text-3xl">Créer mon inscription</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">Renseigne tes informations pour rejoindre l’AEERS.</p>
      </header>

      <form noValidate onSubmit={submit} className="relative z-10 space-y-6 rounded-3xl border border-blue-100 bg-white p-5 shadow-[0_20px_60px_-35px_rgba(30,64,175,0.35)] sm:p-8">
        <section aria-labelledby="identite-title" className="space-y-4">
          <h2 id="identite-title" className="text-base font-extrabold text-blue-900">Informations personnelles</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="prenom" className="label">Prénom</label><input id="prenom" name="prenom" className="field focus:border-blue-600 focus:ring-blue-100" autoComplete="given-name" required /></div>
            <div><label htmlFor="nom" className="label">Nom</label><input id="nom" name="nom" className="field focus:border-blue-600 focus:ring-blue-100" autoComplete="family-name" required /></div>
          </div>
          <div><label htmlFor="telephone" className="label">Téléphone</label><input id="telephone" name="telephone" className="field focus:border-blue-600 focus:ring-blue-100" type="tel" inputMode="tel" autoComplete="tel" required /></div>
        </section>

        <section aria-labelledby="etudes-title" className="space-y-4 border-t border-blue-50 pt-5">
          <h2 id="etudes-title" className="text-base font-extrabold text-blue-900">Études</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="filiere" className="label">Filière</label><input id="filiere" name="filiere" className="field focus:border-blue-600 focus:ring-blue-100" required /></div>
            <div><label htmlFor="localite" className="label">Localité</label><input id="localite" name="localite" className="field focus:border-blue-600 focus:ring-blue-100" defaultValue="Sokone" autoComplete="address-level2" required /></div>
          </div>
        </section>

        <section aria-labelledby="tuteur-title" className="space-y-4 border-t border-blue-50 pt-5">
          <h2 id="tuteur-title" className="text-base font-extrabold text-blue-900">Personne à contacter</h2>
          <div><label htmlFor="nomTuteur" className="label">Nom du tuteur</label><input id="nomTuteur" name="nomTuteur" className="field focus:border-blue-600 focus:ring-blue-100" required /></div>
          <div><label htmlFor="telephoneTuteur" className="label">Téléphone du tuteur</label><input id="telephoneTuteur" name="telephoneTuteur" className="field focus:border-blue-600 focus:ring-blue-100" type="tel" inputMode="tel" required /></div>
        </section>

        <section aria-labelledby="photo-title" className="space-y-3 border-t border-blue-50 pt-5">
          <h2 id="photo-title" className="text-base font-extrabold text-blue-900">Photo</h2>
          <p className="label">Photo de membre (JPEG, PNG ou WebP, 2 Mo maximum)</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input ref={cameraInput} id="photo-camera" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={event => { choisirPhoto(event.target.files?.[0] ?? null); event.currentTarget.value = '' }} />
            <button type="button" className="secondary border-blue-200 text-blue-800 hover:bg-blue-50" onClick={() => cameraInput.current?.click()}>Prendre une photo</button>
            <input ref={galleryInput} id="photo-gallery" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={event => { choisirPhoto(event.target.files?.[0] ?? null); event.currentTarget.value = '' }} />
            <button type="button" className="secondary border-blue-200 text-blue-800 hover:bg-blue-50" onClick={() => galleryInput.current?.click()}>Choisir dans la galerie</button>
          </div>
          <p className="text-xs leading-5 text-slate-500">La photo est prévisualisée et recadrée au carré avant son envoi.</p>
          {preview && <img src={preview} alt="Aperçu carré de la photo choisie" className="mx-auto h-32 w-32 rounded-full border-4 border-blue-50 object-cover" />}
        </section>

        {error && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800" role="alert">{error}</p>}
        <button className="w-full rounded-2xl bg-[#1E88E5] px-5 py-4 font-bold text-white transition hover:bg-blue-700 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-blue-300 disabled:cursor-wait disabled:opacity-60" disabled={busy} aria-busy={busy}>{busy ? 'Enregistrement…' : 'Envoyer mon inscription'}</button>
      </form>
    </div>
  </main>
}

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import carteSvgSource from '../../docs/carte-membre/carte-membre/carte.svg?raw'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'

const XLINK_NS = 'http://www.w3.org/1999/xlink'

function ajusterTexte(element: SVGTextElement) {
  const max = Number(element.dataset.max)
  if (!max) return
  const tailleInitiale = element.id === 'f-numero' ? 70 : 33
  element.removeAttribute('textLength')
  element.removeAttribute('lengthAdjust')
  let taille = tailleInitiale
  element.style.fontSize = `${taille}px`
  while (element.getComputedTextLength() > max && taille > 20) {
    taille -= 1
    element.style.fontSize = `${taille}px`
  }
  if (element.getComputedTextLength() > max) {
    element.setAttribute('textLength', String(max))
    element.setAttribute('lengthAdjust', 'spacingAndGlyphs')
  }
}

function lireCommeDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader()
    lecteur.onload = () => typeof lecteur.result === 'string' ? resolve(lecteur.result) : reject(new Error('Lecture impossible'))
    lecteur.onerror = () => reject(new Error('Lecture impossible'))
    lecteur.readAsDataURL(blob)
  })
}

function telecharger(url: string, nom: string) {
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nom
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
}

export default function CarteMembre() {
  const { membre } = useAuth()
  const carteRef = useRef<HTMLDivElement>(null)
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null)
  const [photoErreur, setPhotoErreur] = useState(false)
  const [exportEnCours, setExportEnCours] = useState<'png' | 'pdf' | null>(null)
  const [exportErreur, setExportErreur] = useState(false)

  const svgSource = carteSvgSource.replace('<g clip-path="url(#photoClip)">', '<g id="photoSlot" clip-path="url(#photoClip)">')
  const carteDisponible = membre?.statut === 'valide' && Boolean(membre.numero_membre?.trim())
  const profilIncomplet = !membre?.prenom?.trim() || !membre.nom?.trim() || !membre.filiere?.trim() || !membre.localite?.trim()

  useEffect(() => {
    let active = true
    const photoPath = membre?.photo_path
    setPhotoDataUrl(null)
    setPhotoErreur(false)
    if (!photoPath) return () => { active = false }

    void (async () => {
      try {
        const { data, error } = await supabase.storage.from('photos').createSignedUrl(photoPath, 60 * 60)
        if (error || !data?.signedUrl) throw new Error('Photo inaccessible')
        const response = await fetch(data.signedUrl)
        if (!response.ok) throw new Error('Photo inaccessible')
        const dataUrl = await lireCommeDataUrl(await response.blob())
        if (active) setPhotoDataUrl(dataUrl)
      } catch {
        if (active) setPhotoErreur(true)
      }
    })()
    return () => { active = false }
  }, [membre?.photo_path])

  useEffect(() => {
    const racine = carteRef.current
    if (!racine) return
    const svg = racine.querySelector('svg')
    if (!svg) return
    const champs: Record<string, string> = {
      'f-nom': [membre?.prenom, membre?.nom].filter((partie) => partie?.trim()).join(' '),
      'f-statut': 'Étudiant',
      'f-etab': 'UADB',
      'f-filiere': membre?.filiere ?? '',
      'f-localite': membre?.localite ?? '',
      'f-numero': membre?.numero_membre ?? '',
    }
    for (const [id, valeur] of Object.entries(champs)) {
      const element = svg.querySelector<SVGTextElement>(`#${id}`)
      if (!element) continue
      element.textContent = valeur.trim() || '—'
    }

    const slot = svg.querySelector<SVGGElement>('#photoSlot')
    if (slot && photoDataUrl) {
      const image = document.createElementNS('http://www.w3.org/2000/svg', 'image')
      image.setAttribute('x', '1170')
      image.setAttribute('y', '104')
      image.setAttribute('width', '394')
      image.setAttribute('height', '498')
      image.setAttribute('preserveAspectRatio', 'xMidYMid slice')
      image.setAttribute('href', photoDataUrl)
      image.setAttributeNS(XLINK_NS, 'xlink:href', photoDataUrl)
      slot.replaceChildren(image)
    }

    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      svg.querySelectorAll<SVGTextElement>('.val, #f-numero').forEach(ajusterTexte)
    })
  }, [membre, photoDataUrl, svgSource])

  const creerPng = async () => {
    const svg = carteRef.current?.querySelector('svg')
    if (!svg) throw new Error('Carte indisponible')
    if (document.fonts) await document.fonts.ready
    const copie = svg.cloneNode(true) as SVGSVGElement
    copie.setAttribute('width', '1600')
    copie.setAttribute('height', '1010')
    copie.querySelectorAll('image').forEach((image) => {
      const href = image.getAttribute('href') || image.getAttributeNS(XLINK_NS, 'href')
      if (href) {
        image.setAttribute('href', href)
        image.setAttributeNS(XLINK_NS, 'xlink:href', href)
      }
    })
    const xml = new XMLSerializer().serializeToString(copie)
    const svgUrl = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
    try {
      const image = new Image()
      const chargee = new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error('Rendu de la carte impossible'))
      })
      image.src = svgUrl
      await chargee
      const canvas = document.createElement('canvas')
      canvas.width = 1600
      canvas.height = 1010
      const contexte = canvas.getContext('2d')
      if (!contexte) throw new Error('Rendu de la carte impossible')
      contexte.drawImage(image, 0, 0, 1600, 1010)
      const png = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Création de l’image impossible')), 'image/png')
      })
      return await lireCommeDataUrl(png)
    } finally {
      URL.revokeObjectURL(svgUrl)
    }
  }

  const exporter = async (format: 'png' | 'pdf') => {
    setExportEnCours(format)
    setExportErreur(false)
    try {
      const png = await creerPng()
      const nom = `carte-AEERS-${membre?.numero_membre || 'membre'}`
      if (format === 'png') {
        telecharger(png, `${nom}.png`)
      } else {
        const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [85.6, 54] })
        pdf.addImage(png, 'PNG', 0, 0, 85.6, 54)
        pdf.save(`${nom}.pdf`)
      }
    } catch {
      setExportErreur(true)
    } finally {
      setExportEnCours(null)
    }
  }

  if (!carteDisponible) {
    return <section className="card mx-auto max-w-lg text-center">
      <h1 className="text-2xl font-black text-blue-950">Ma carte membre</h1>
      <p className="mt-3 text-slate-600">La carte sera disponible après validation de ton inscription et attribution de ton numéro de membre.</p>
      <Link to="/profil" className="primary mt-5 inline-flex">Voir mon profil</Link>
    </section>
  }

  return <section className="mx-auto max-w-4xl space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-black text-blue-950">Ma carte membre</h1><p className="mt-1 text-sm text-slate-600">Ta carte AEERS, prête à télécharger.</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="primary" disabled={exportEnCours !== null} onClick={() => void exporter('png')}>{exportEnCours === 'png' ? 'Préparation…' : 'Télécharger en PNG'}</button>
        <button type="button" className="secondary" disabled={exportEnCours !== null} onClick={() => void exporter('pdf')}>{exportEnCours === 'pdf' ? 'Préparation…' : 'Télécharger en PDF'}</button>
      </div>
    </div>
    {profilIncomplet && <p className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-950">Certains champs sont incomplets et apparaissent comme « — ». <Link className="font-bold underline" to="/profil">Complète ton profil</Link> pour personnaliser ta carte.</p>}
    {photoErreur && <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">La photo n’a pas pu être chargée. La carte reste disponible sans photo.</p>}
    {exportErreur && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">Le téléchargement n’a pas abouti. Réessaie dans un instant.</p>}
    <div className="overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-blue-900/10" ref={carteRef}>
      <div className="carte-membre-svg" dangerouslySetInnerHTML={{ __html: svgSource }} />
    </div>
  </section>
}
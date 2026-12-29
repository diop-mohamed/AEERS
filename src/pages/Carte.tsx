import { useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import { jsPDF } from 'jspdf'
import { useAuth } from '../contexts/AuthContext'
import Logo from '../components/Logo'

export default function Carte() {
  const { membre } = useAuth()
  const card = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const image = async () => { if (!card.current) return; setBusy(true); const data = await toPng(card.current); const link = document.createElement('a'); link.download = 'carte-amicale-sokone.png'; link.href = data; link.click(); setBusy(false) }
  const pdf = async () => { if (!card.current) return; setBusy(true); const data = await toPng(card.current, { pixelRatio: 2 }); const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [600, 380] }); pdf.addImage(data, 'PNG', 0, 0, 600, 380); pdf.save('carte-amicale-sokone.pdf'); setBusy(false) }
  return <div className="space-y-4"><h1 className="text-2xl font-black text-teal-900">Ma carte membre</h1><div ref={card} className="mx-auto aspect-[1.55] w-full max-w-[600px] overflow-hidden rounded-3xl bg-gradient-to-br from-teal-900 to-emerald-700 p-5 text-white shadow-xl sm:p-7"><div className="flex h-full items-center gap-4 sm:gap-5"><Logo className="h-20 w-20 shrink-0 border-white/40 sm:h-32 sm:w-32" /><div className="flex min-w-0 flex-col justify-center"><p className="text-xs opacity-80 sm:text-sm">Amicale de Sokone</p><h2 className="mt-2 break-words text-xl font-black sm:text-3xl">{membre?.prenom} {membre?.nom}</h2><p className="mt-3 break-words text-sm font-bold sm:mt-4 sm:text-lg">{membre?.numero_membre ?? 'En attente de numérotation'}</p></div></div></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><button className="primary" disabled={busy} onClick={image}>Télécharger PNG</button><button className="secondary" disabled={busy} onClick={pdf}>Télécharger PDF</button></div></div>
}

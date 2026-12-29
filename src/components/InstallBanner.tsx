import { useEffect, useState } from 'react'

export default function InstallBanner() {
  const [prompt, setPrompt] = useState<any>(null)
  const [ios, setIos] = useState(false)
  const [embedded, setEmbedded] = useState(false)

  useEffect(() => {
    const handler = (event: Event) => { event.preventDefault(); setPrompt(event) }
    window.addEventListener('beforeinstallprompt', handler)
    const ua = navigator.userAgent
    setIos(/iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream)
    setEmbedded(/FBAN|FBAV|Instagram|WhatsApp|TikTok/.test(ua))
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  if (embedded) return <div className="card mb-4 text-sm">Ouvre ce lien dans Safari (iPhone) ou Chrome (Android) pour installer l’application.</div>
  if (!prompt && !ios) return null
  return <div className="card mb-4 flex items-center justify-between gap-3">
    {ios ? <p className="text-sm">Pour installer : appuie sur <strong>Partager</strong>, puis sur <strong>Sur l’écran d’accueil</strong>.</p> : <p className="text-sm">Installe l’Amicale sur ton téléphone.</p>}
    {prompt && <button className="primary whitespace-nowrap" onClick={async () => { await prompt.prompt(); setPrompt(null) }}>Installer</button>}
  </div>
}

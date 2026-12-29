import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export default function InstallBanner() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [ios, setIos] = useState(false)
  const [embedded, setEmbedded] = useState(false)
  const [installError, setInstallError] = useState(false)

  useEffect(() => {
    const handler = (event: Event) => { event.preventDefault(); setPrompt(event as BeforeInstallPromptEvent) }
    window.addEventListener('beforeinstallprompt', handler)
    const ua = navigator.userAgent
    setIos(/iPad|iPhone|iPod/.test(ua) && !('MSStream' in window))
    setEmbedded(/FBAN|FBAV|Instagram|WhatsApp|TikTok/.test(ua))
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  if (embedded) return <div className="card mb-4 text-sm">Ouvre ce lien dans Safari (iPhone) ou Chrome (Android) pour installer l’application.</div>
  if (!prompt && !ios) return null
  return <div className="card mb-4 flex items-center justify-between gap-3">
    <div>{ios ? <p className="text-sm">Pour installer : appuie sur <strong>Partager</strong>, puis sur <strong>Sur l’écran d’accueil</strong>.</p> : <p className="text-sm">Installe l’Amicale sur ton téléphone.</p>}{installError && <p className="mt-2 text-xs text-slate-600" role="status">L’installation n’a pas pu démarrer. Réessaie depuis le menu du navigateur.</p>}</div>
    {prompt && <button className="primary whitespace-nowrap" onClick={async () => {
      try {
        await prompt.prompt()
        await prompt.userChoice
      } catch {
        setInstallError(true)
      } finally {
        setPrompt(null)
      }
    }}>Installer</button>}
  </div>
}

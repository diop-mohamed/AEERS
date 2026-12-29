import { useEffect, useState } from 'react'
export default function OfflineBanner() {
  const [offline,setOffline]=useState(!navigator.onLine)
  useEffect(()=>{const on=()=>setOffline(false);const off=()=>setOffline(true);window.addEventListener('online',on);window.addEventListener('offline',off);return()=>{window.removeEventListener('online',on);window.removeEventListener('offline',off)}},[])
  return offline ? <div className="fixed left-3 right-3 top-3 z-50 rounded-xl bg-slate-900 px-4 py-3 text-center text-sm font-bold text-white">Pas de connexion internet</div> : null
}

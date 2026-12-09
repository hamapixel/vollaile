import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {lazy,Suspense} from 'react'
import {isApplicationPath} from './publicRoute'
const App=lazy(()=>import('./App'))
const Superadmin=lazy(()=>import('./Superadmin'))
const Landing=lazy(()=>import('./Landing'))
import './styles.css'
createRoot(document.getElementById('root')!).render(<StrictMode><Suspense fallback={<p role="status" style={{padding:20}}>Chargement…</p>}>{['/superadmin','/superadmin/'].includes(window.location.pathname)?<Superadmin/>:isApplicationPath(window.location.pathname,window.location.search)?<App/>:<Landing/>}</Suspense></StrictMode>)

if(import.meta.env.PROD&&'serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js').catch(()=>{/* installation unavailable */})})}

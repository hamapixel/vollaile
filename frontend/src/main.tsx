import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {lazy,Suspense} from 'react'
import {isApplicationPath} from './publicRoute'
import {InstallProvider} from './InstallCenter'
import {canRegisterWorker} from './installLogic'
const App=lazy(()=>import('./App'))
const Superadmin=lazy(()=>import('./Superadmin'))
const Landing=lazy(()=>import('./Landing'))
import './styles.css'
import LoadingScreen from './LoadingScreen'
createRoot(document.getElementById('root')!).render(<StrictMode><InstallProvider><Suspense fallback={<LoadingScreen full/>}>{['/superadmin','/superadmin/'].includes(window.location.pathname)?<Superadmin/>:isApplicationPath(window.location.pathname,window.location.search)?<App/>:<Landing/>}</Suspense></InstallProvider></StrictMode>)

if('serviceWorker' in navigator&&canRegisterWorker(import.meta.env.PROD,window.isSecureContext,window.location.hostname)){
 const register=()=>{void navigator.serviceWorker.register('/sw.js').catch(()=>{/* Manual installation guidance remains available. */})}
 if(document.readyState==='complete')register();else window.addEventListener('load',register,{once:true})
}

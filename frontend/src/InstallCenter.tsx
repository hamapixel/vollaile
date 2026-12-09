import {createContext,useContext,useEffect,useRef,useState,useSyncExternalStore,useId} from 'react'
import type {ReactNode} from 'react'
import {Download,Smartphone,Monitor,X,Share,MoreVertical,PlusSquare,CheckCircle2,ShieldCheck,ArrowRight,ExternalLink} from 'lucide-react'
import {detectDevice} from './installLogic'
import type {Device} from './installLogic'
import './install.css'

type NativeEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>}
type Snapshot={prompt:NativeEvent|null;installed:boolean}
let state:Snapshot={prompt:null,installed:typeof window!=='undefined'&&(window.matchMedia('(display-mode: standalone)').matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone))}
const subscribers=new Set<()=>void>()
function update(patch:Partial<Snapshot>){state={...state,...patch};subscribers.forEach(fn=>fn())}
const subscribe=(fn:()=>void)=>{subscribers.add(fn);return()=>{subscribers.delete(fn)}}
const snapshot=()=>state
// Capture the browser event before the lazy-loaded landing or application mounts.
if(typeof window!=='undefined'){
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();update({prompt:e as NativeEvent})})
 window.addEventListener('appinstalled',()=>update({prompt:null,installed:true}))
}
const Context=createContext<(()=>void)|null>(null)
export function InstallProvider({children}:{children:ReactNode}){
 const [open,setOpen]=useState(false)
 return <Context.Provider value={()=>setOpen(true)}>{children}<InstallDialog open={open} onClose={()=>setOpen(false)}/></Context.Provider>
}
export function InstallPanel({compact=false,variant='default'}:{compact?:boolean;variant?:'default'|'hero'|'footer'}){
 const show=useContext(Context)
 const {installed}=useSyncExternalStore(subscribe,snapshot)
 if(installed&&variant==='default')return null
 if(variant==='footer')return <button className="install-footer-trigger" type="button" onClick={()=>show?.()}>Installer l’application</button>
 if(variant==='hero')return <button className="land-btn land-outline" type="button" onClick={()=>show?.()}><Download size={19}/> Installer l’application</button>
 return <div className={'install-panel '+(compact?'compact':'')}><button type="button" className="secondary-action" onClick={()=>show?.()}><Download size={18}/> Installer l’application</button></div>
}
const platforms=[{id:'android',label:'Android',Icon:Smartphone},{id:'ios',label:'iPhone / iPad',Icon:Smartphone},{id:'desktop',label:'PC / Mac',Icon:Monitor}] as const
function InstallDialog({open,onClose}:{open:boolean;onClose:()=>void}){
 const current=detectDevice(navigator.userAgent,navigator.platform,navigator.maxTouchPoints)
 const [device,setDevice]=useState<Device>(current)
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 const title=useId()
 const {prompt,installed}=useSyncExternalStore(subscribe,snapshot)
 useEffect(()=>{
  const el=dialog.current
  if(!el)return
  if(open&&!el.open){setDevice(current);setMessage('');el.showModal()}
  if(!open&&el.open)el.close()
 },[open,current])
 useEffect(()=>{
  if(!open)return
  const prev=document.body.style.overflow
  document.body.style.overflow='hidden'
  return()=>{document.body.style.overflow=prev}
 },[open])
 async function install(){
  if(!prompt||busy||device!==current||current==='ios')return
  setBusy(true);setMessage('');update({prompt:null})
  try{
   await prompt.prompt()
   const result=await prompt.userChoice
   if(result.outcome==='accepted')setMessage('Installation acceptée. Retrouvez Aviculture dans vos applications une fois l’installation terminée.')
   else setMessage('Installation annulée. Vous pouvez utiliser le menu de votre navigateur pour réessayer.')
  }catch{setMessage('La demande native n’est plus disponible. Suivez les étapes ci-dessous.')}
  finally{setBusy(false)}
 }
 const native=Boolean(prompt)&&device===current&&current!=='ios'&&!installed&&window.isSecureContext
 const steps=device==='ios'?[{Icon:ExternalLink,title:'Ouvrir dans Safari',desc:'Accédez à cette page depuis Safari sur votre iPhone ou iPad.'},{Icon:Share,title:'Toucher Partager',desc:'Dans la barre de Safari, appuyez sur l’icône de partage.'},{Icon:PlusSquare,title:'Sur l’écran d’accueil',desc:'Sélectionnez cette option, puis Ajouter. Si proposé, activez Ouvrir comme app web.'}]:device==='android'?[{Icon:ExternalLink,title:'Ouvrir dans Chrome',desc:'Utilisez Chrome plutôt que le navigateur intégré de WhatsApp.'},{Icon:MoreVertical,title:'Ouvrir le menu ⋮',desc:'Touchez les trois points en haut du navigateur.'},{Icon:Download,title:'Installer l’application',desc:'Choisissez Installer ou Ajouter à l’écran d’accueil, puis confirmez.'}]:[{Icon:ExternalLink,title:'Ouvrir dans Chrome ou Edge',desc:'Sur Mac, Safari peut aussi proposer Ajouter au Dock.'},{Icon:MoreVertical,title:'Ouvrir le menu du navigateur',desc:'Cherchez Installer Aviculture, ou la rubrique Applications / Enregistrer et partager.'},{Icon:Download,title:'Confirmer l’installation',desc:'L’icône Aviculture apparaîtra parmi vos applications si le navigateur prend en charge l’installation.'}]
 return <dialog ref={dialog} className="install-dialog" aria-labelledby={title} onClose={onClose} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.currentTarget.close()}}}>
 <div className="install-dialog-head"><span className="install-kicker">AVICULTURE MALI</span><button type="button" className="install-close" aria-label="Fermer" onClick={()=>dialog.current?.close()}><X size={21}/></button><div className="install-app-brand"><img src="/icon-192.png" width="64" height="64" alt=""/><div><h2 id={title}>Installer Aviculture</h2><p>Votre élevage, à portée de main.</p></div></div></div>
 <div className="install-dialog-body"><div className="install-benefits"><span><CheckCircle2 size={16}/> Gratuit à installer</span><span><ShieldCheck size={16}/> Sans boutique d’applications</span></div>
 {installed?<div className="install-done" role="status"><CheckCircle2 size={24}/><div><strong>Application installée</strong><p>Vous pouvez retrouver Aviculture parmi vos applications.</p></div></div>:<>
 <div className="install-device-label">Choisissez votre appareil</div>
 <div className="install-devices" role="group" aria-label="Appareil">{platforms.map(({id,label,Icon})=><button type="button" key={id} aria-pressed={device===id} onClick={()=>{setDevice(id);setMessage('')}}><Icon size={23}/><span>{label}</span>{current===id&&<small>Cet appareil</small>}</button>)}</div>
 {!window.isSecureContext&&<p className="install-warning">L’installation nécessite une adresse HTTPS ou localhost. Sur un téléphone, utilisez le futur site HTTPS.</p>}
 {native&&<button type="button" className="install-primary" disabled={busy} onClick={()=>void install()}><Download size={21}/>{busy?'Installation…':'Installer maintenant'}</button>}
 {message&&<p className="install-feedback" role="status">{message}</p>}
 {!native||message?<><h3>Installation en 3 étapes</h3><ol className="install-steps">{steps.map(({Icon,title,desc},i)=><li key={title}><span className="install-step-icon"><Icon size={20}/></span><div><strong>{i+1}. {title}</strong><p>{desc}</p></div></li>)}</ol></>:<p className="install-help">Une confirmation de votre navigateur s’affichera. Aucun fichier APK à télécharger.</p>}
 </>}
 <a className="install-open-app" href="/app">Continuer dans le navigateur <ArrowRight size={17}/></a><p className="install-help">Une connexion Internet est nécessaire pour consulter et enregistrer vos données.</p></div>
 </dialog>
}

import {useEffect,useState} from 'react'
import {ArrowLeft,ShieldCheck,Download,RefreshCw} from 'lucide-react'
import type {Account} from './auth'
import {PaymentContact} from './PaymentContact'
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>}
export function InstallPanel({compact=false}:{compact?:boolean}){
 const [prompt,setPrompt]=useState<InstallEvent|null>(null)
 const [installed,setInstalled]=useState(()=>window.matchMedia('(display-mode: standalone)').matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone))
 const [help,setHelp]=useState(false)
 useEffect(()=>{
  const install=(event:Event)=>{event.preventDefault();setPrompt(event as InstallEvent)}
  const done=()=>{setInstalled(true);setPrompt(null);setHelp(false)}
  window.addEventListener('beforeinstallprompt',install);window.addEventListener('appinstalled',done)
  return()=>{window.removeEventListener('beforeinstallprompt',install);window.removeEventListener('appinstalled',done)}
 },[])
 if(installed)return null
 async function install(){
  if(!prompt){setHelp(v=>!v);return}
  try{await prompt.prompt();const result=await prompt.userChoice;if(result.outcome==='accepted')setInstalled(true)}catch{setHelp(true)}finally{setPrompt(null)}
 }
 return <div className={'install-panel '+(compact?'compact':'')}><button type="button" className="secondary-action" onClick={()=>void install()}><Download size={18}/> Installer l’application</button>{help&&<p className="report-note">Sur iPhone : Safari → Partager → Sur l’écran d’accueil. Sur Android ou PC : menu du navigateur → Installer ou Ajouter à l’écran d’accueil. Une connexion est nécessaire pour utiliser vos données.</p>}</div>
}
export function SubscriptionPanel({user,onBack,onRefresh}:{user:Account;onBack:()=>void;onRefresh:()=>Promise<void>}){
 const s=user.exploitation.subscription
 const labels={trial:'Essai gratuit',monthly:'Mensuel',annual:'Annuel'}
 const states={trial:'Période d’essai',active:'Actif',expired:'Expiré',suspended:'Suspendu'}
 return <section className="subscription-panel"><div className="daily-toolbar"><button className="small-action" onClick={onBack}><ArrowLeft size={18}/> Profil</button></div>
 {s?<article className="health-card"><div className="subscription-title"><ShieldCheck size={28}/><div><h2>{labels[s.plan]}</h2><span className={'health-status '+(s.can_write?'done':'late')}>{states[s.status]}</span></div></div><div className="report-lines"><div><span>Accès jusqu’au</span><strong>{s.until.split('-').reverse().join('/')}</strong></div><div><span>Mode d’accès</span><strong>{s.can_write?'Complet':'Lecture seule'}</strong></div></div><p className="report-note">Contactez l’administrateur de la plateforme pour activer ou renouveler votre accès mensuel ou annuel. Aucun paiement n’est prélevé dans cette application.</p><PaymentContact company={user.exploitation.name} initial={s.plan==='annual'?'annual':'monthly'}/><button className="secondary-action" onClick={()=>void onRefresh()}><RefreshCw size={18}/> Actualiser mon accès</button></article>:<p role="status">Informations d’abonnement indisponibles. Actualisez votre session.</p>}</section>
}

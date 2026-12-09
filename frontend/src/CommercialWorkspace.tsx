import {ArrowLeft,ShieldCheck,RefreshCw} from 'lucide-react'
import type {Account} from './auth'
import {PaymentContact} from './PaymentContact'
export {InstallPanel} from './InstallCenter'
export function SubscriptionPanel({user,onBack,onRefresh}:{user:Account;onBack:()=>void;onRefresh:()=>Promise<void>}){
 const s=user.exploitation.subscription
 const labels={trial:'Essai gratuit',monthly:'PRO Mensuel',annual:'PRO Annuel'}
 const states={trial:'Période d’essai',active:'Actif',expired:'Expiré',suspended:'Suspendu'}
 return <section className="subscription-panel"><div className="daily-toolbar"><button className="small-action" onClick={onBack}><ArrowLeft size={18}/> Profil</button></div>
 {s?<article className="health-card"><div className="subscription-title"><ShieldCheck size={28}/><div><h2>{labels[s.plan]}</h2><span className={'health-status '+(s.can_write?'done':'late')}>{states[s.status]}</span></div></div><div className="report-lines"><div><span>Accès jusqu’au</span><strong>{s.until.split('-').reverse().join('/')}</strong></div><div><span>Mode d’accès</span><strong>{s.can_write?'Complet':'Lecture seule'}</strong></div></div><p className="report-note">Contactez l’administrateur de la plateforme pour activer ou renouveler votre accès PRO mensuel ou annuel. Les deux durées donnent accès aux mêmes fonctionnalités, dont la gestion de plusieurs fermes. Aucun paiement n’est prélevé dans cette application.</p><PaymentContact company={user.exploitation.name} initial={s.plan==='annual'?'annual':'monthly'}/><button className="secondary-action" onClick={()=>void onRefresh()}><RefreshCw size={18}/> Actualiser mon accès</button></article>:<p role="status">Informations d’abonnement indisponibles. Actualisez votre session.</p>}</section>
}

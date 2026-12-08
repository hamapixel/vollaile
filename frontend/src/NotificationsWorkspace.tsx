import {useState} from 'react'
import {Bell,Syringe,Package,Wallet,Egg,ArrowLeft,RefreshCw,ChevronRight} from 'lucide-react'
import type {Notices,NoticeTarget,Notice} from './reporting'
const categories=[{id:'all',label:'Toutes'},{id:'health',label:'Santé'},{id:'stock',label:'Stocks'},{id:'credit',label:'Crédits'},{id:'hatch',label:'Couvoir'}] as const
const icons={health:Syringe,stock:Package,credit:Wallet,hatch:Egg}
const labels={urgent:'Prioritaire',warning:'À vérifier',info:'Information'}
export default function NotificationsWorkspace({data,error,loading,onRefresh,onOpen,onBack}:{data:Notices|null;error:string;loading:boolean;onRefresh:()=>Promise<void>;onOpen:(p:NoticeTarget)=>void;onBack:()=>void}){
 const [category,setCategory]=useState<'all'|Notice['kind']>('all')
 const list=data?.items.filter(x=>category==='all'||x.kind===category)??[]
 return <section className="notice-workspace">
 <div className="daily-toolbar"><button className="small-action" onClick={onBack}><ArrowLeft size={18}/> Accueil</button><button className="small-action" disabled={loading} onClick={()=>void onRefresh()}><RefreshCw size={17}/> Actualiser</button></div>
 {error&&<p role="alert" className="error">{error}</p>}
 {loading&&<p role="status" className="report-note">Actualisation des alertes…</p>}
 {data&&<><div className="metrics"><article className="metric"><Bell size={24}/><span>Alertes actives</span><strong>{data.count}</strong></article><article className="metric"><Bell size={24}/><span>Prioritaires</span><strong>{data.urgent}</strong></article></div>
 <div className="finance-filters" role="group" aria-label="Catégorie de notification">{categories.map(c=><button className={category===c.id?'selected':''} aria-pressed={category===c.id} key={c.id} onClick={()=>setCategory(c.id)}>{c.label}</button>)}</div>
 {list.map(n=>{const Icon=icons[n.kind];return <button key={n.id} className={'notice-card '+n.severity} onClick={()=>onOpen(n.target)}><span className="notice-icon"><Icon size={22}/></span><span className="notice-content"><strong>{n.title}</strong><small>{n.detail}</small>{n.day&&<small>{n.day.split('-').reverse().join('/')}</small>}<span className="notice-level">{labels[n.severity]}</span></span><ChevronRight size={18}/></button>})}
 {!list.length&&<article className="empty-state"><Bell size={32}/><h2>Aucune alerte {category==='all'?'active':'dans cette catégorie'}</h2><p>Les alertes sont recalculées à partir de vos données.</p></article>}</>}
 </section>
}

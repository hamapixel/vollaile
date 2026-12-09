import {createRequestId} from './requestId'
import {shortReference,lotLabel} from './displayFormat'
import {notifySuccess} from './successAlert'
import {useEffect,useState,useRef} from 'react'
import {Package,Syringe,Plus,ArrowLeft,Check,CalendarDays,History,Wheat} from 'lucide-react'
import {flockRequest,today} from './flocks'
import type {Overview} from './flocks'
import {categories,displayQuantity,lowStock} from './inventory'
import type {Stock,Task,Category,Item} from './inventory'
import {kgToGrams} from './production'
type Mode='item'|'move'|'task'|'complete'
const dateLabel=(s:string)=>s.split('-').reverse().join('/')
export default function InventoryWorkspace({page,token,onBack}:{page:'Stocks'|'Vaccins';token:string;onBack:()=>void}){
 const [stock,setStock]=useState<Stock|null>(null)
 const [overview,setOverview]=useState<Overview|null>(null)
 const [tasks,setTasks]=useState<Task[]>([])
 const [error,setError]=useState('')
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [mode,setMode]=useState<Mode|null>(null)
 const [name,setName]=useState('')
 const [category,setCategory]=useState<Category>('feed')
 const [threshold,setThreshold]=useState('0')
 const [qty,setQty]=useState('')
 const [notes,setNotes]=useState('')
 const [item,setItem]=useState<Item|null>(null)
 const [direction,setDirection]=useState('in')
 const [lotId,setLotId]=useState('')
 const [date,setDate]=useState(today)
 const [task,setTask]=useState<Task|null>(null)
 const [healthItem,setHealthItem]=useState('0')
 const requestId=useRef('')
 async function refresh(){
   setLoading(true);setError('')
   try{const [s,o,h]=await Promise.all([flockRequest<Stock>('stock'),flockRequest<Overview>('overview'),flockRequest<{tasks:Task[]}>('health')]);setStock(s);setOverview(o);setTasks(h.tasks)}catch(e){setError(e instanceof Error?e.message:'Chargement impossible.')}finally{setLoading(false)}
 }
 useEffect(()=>{void refresh()},[])
 function open(m:Mode,i?:Item,t?:Task){setMode(m);setError('');setName('');setNotes('');setQty('');setThreshold('0');setCategory('feed');setDirection('in');setItem(i??null);setTask(t??null);setHealthItem('0');setDate(today());setLotId(String(overview?.lots[0]?.id??''));requestId.current=''}
 function amount(v:string,c:Category){if(c==='feed')return kgToGrams(v);return /^\d+$/.test(v)&&Number.isSafeInteger(Number(v))&&Number(v)<=1e12?Number(v):null}
 async function save(){
   if(busy||!mode)return
   setError('');setBusy(true)
   try{
     if(mode==='move'&&!requestId.current)requestId.current=createRequestId()
     if(mode==='item'){const n=amount(threshold,category);if(n===null)throw Error('Seuil invalide.');await flockRequest('stock/items',{name,category,threshold:n},token)}
     if(mode==='move'&&item){const n=amount(qty,item.category);if(!n)throw Error('Quantité invalide.');await flockRequest('stock/move',{item_id:item.id,delta:direction==='in'?n:-n,notes,request_id:requestId.current},token)}
     if(mode==='task')await flockRequest('health/tasks',{lot_id:Number(lotId),title:name,due_date:date,notes},token)
     if(mode==='complete'&&task){const n=healthItem==='0'?0:amount(qty,'vaccine');if(n===null||(healthItem!=='0'&&!n))throw Error('Quantité invalide.');await flockRequest('health/complete',{task_id:task.id,item_id:Number(healthItem),quantity:n},token)}
     setMode(null);notifySuccess('Opération enregistrée.');await refresh()
   }catch(e){setError(e instanceof Error?e.message:'Impossible de continuer.')}finally{setBusy(false)}
 }
 if(!stock||!overview)return <>{loading?<p role="status">Chargement…</p>:<><p role="alert" className="error">{error}</p><button className="primary" onClick={()=>void refresh()}>Réessayer</button></>}</>
 const labels={done:'Réalisé',late:'En retard',today:'À faire',upcoming:'À venir'}
 return <section className="inventory-workspace">
 <div className="daily-toolbar"><button className="small-action" disabled={busy} onClick={mode?()=>{setMode(null);setError('')}:onBack}><ArrowLeft size={18}/> {mode?'Retour':'Menu'}</button></div>
 {error&&<p role="alert" className="error">{error}</p>}
 {mode?<section className="farm-form-panel"><h2>{mode==='item'?'Nouveau produit':mode==='move'?'Mouvement · '+item?.name:mode==='task'?'Programmer un soin':'Confirmer le soin'}</h2><form className="auth-form farm-form" onSubmit={e=>{e.preventDefault();void save()}}><fieldset className="daily-fields" disabled={busy}>
 {mode==='item'&&<><label>Nom du produit<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><label>Catégorie<select value={category} onChange={e=>setCategory(e.target.value as Category)}>{categories.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label><label>Seuil d’alerte ({category==='feed'?'kg':'unités'})<input required inputMode="decimal" value={threshold} onChange={e=>setThreshold(e.target.value)}/></label></>}
 {mode==='move'&&item&&<><p className="report-note">Disponible : {displayQuantity(item.balance,item.category)}</p><label>Type<select value={direction} onChange={e=>setDirection(e.target.value)}><option value="in">Entrée</option><option value="out">Sortie / ajustement</option></select></label><label>Quantité ({item.category==='feed'?'kg':'unités'})<input required inputMode="decimal" value={qty} onChange={e=>setQty(e.target.value)}/></label><label>Motif<input required maxLength={200} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Achat, inventaire…"/></label></>}
 {mode==='task'&&<><label>Lot<select required value={lotId} onChange={e=>setLotId(e.target.value)}>{overview.lots.map(l=><option key={l.id} value={l.id}>{lotLabel(l,overview.lots)}</option>)}</select></label><label>Vaccin ou traitement<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><label>Date prévue<input required type="date" min={overview.lots.find(l=>String(l.id)===lotId)?.arrival_date} value={date} onChange={e=>setDate(e.target.value)}/></label><label>Observations<input maxLength={500} value={notes} onChange={e=>setNotes(e.target.value)}/></label><p className="report-note">Suivez le protocole validé par votre vétérinaire.</p></>}
 {mode==='complete'&&<><p><strong>{task?.title}</strong> · {task?shortReference(task.lot_reference):''}</p><label>Produit utilisé<select value={healthItem} onChange={e=>setHealthItem(e.target.value)}><option value="0">Hors stock / aucun</option>{stock.items.filter(i=>i.category==='vaccine'||i.category==='medicine').map(i=><option key={i.id} value={i.id}>{i.name} · {i.balance} unités</option>)}</select></label>{healthItem!=='0'&&<label>Quantité (unités)<input required inputMode="numeric" value={qty} onChange={e=>setQty(e.target.value)}/></label>}<p className="report-note">Date de réalisation : aujourd’hui. Confirmez uniquement un soin réellement effectué.</p></>}
 </fieldset><button className="primary" type="submit" disabled={busy}>{busy?'Enregistrement…':'Enregistrer'}</button></form></section>:page==='Stocks'?<>
 <div className="metrics"><article className="metric"><Package size={26}/><span>Produits</span><strong>{stock.items.length}</strong></article><article className="metric"><Wheat size={26}/><span>Stocks faibles</span><strong>{stock.items.filter(lowStock).length}</strong></article></div>
 <button className="primary" onClick={()=>open('item')}><Plus size={20}/> Ajouter un produit</button>
 <p className="report-note">Œufs disponibles : {stock.eggs_available} · Total produit : {stock.eggs_produced}.</p>
 {stock.items.map(i=><button key={i.id} className="farm-card daily-history" onClick={()=>open('move',i)}><Package size={24}/><div><strong>{i.name}</strong><small>{categories.find(c=>c.id===i.category)?.label}{lowStock(i)?' · Stock faible':''}</small></div><strong>{displayQuantity(i.balance,i.category)}</strong><Plus size={18}/></button>)}
 {!stock.items.length&&<article className="empty-state"><Package size={32}/><h2>Aucun produit</h2><p>Ajoutez vos aliments et produits sanitaires.</p></article>}
 {stock.movements.length>0&&<><h2><History size={18}/> Derniers mouvements</h2>{stock.movements.map(m=><article className="farm-card" key={m.id}><div><strong>{m.item}</strong><small>{m.notes}</small><small>{new Date(m.created_at).toLocaleDateString('fr-FR')}</small></div><strong>{m.delta>0?'+':''}{displayQuantity(m.delta,m.category)}</strong></article>)}</>}
 </>:<>
 <div className="metrics"><article className="metric"><CalendarDays size={26}/><span>À venir / à faire</span><strong>{tasks.filter(t=>t.status==='upcoming'||t.status==='today').length}</strong></article><article className="metric"><Syringe size={26}/><span>En retard</span><strong>{tasks.filter(t=>t.status==='late').length}</strong></article></div>
 <button className="primary" disabled={!overview.lots.length} onClick={()=>open('task')}><Plus size={20}/> Programmer un soin</button>
 {!overview.lots.length&&<p className="report-note">Créez un lot avant de programmer un soin.</p>}
 {tasks.filter(t=>t.status!=='done').map(t=><article className="health-card" key={t.id}><div className="section-head"><h2>{t.title}</h2><span className={'health-status '+t.status}>{labels[t.status]}</span></div><p>{shortReference(t.lot_reference)} · {dateLabel(t.due_date)}</p>{t.notes&&<p>{t.notes}</p>}<button className="primary" onClick={()=>open('complete',undefined,t)}><Check size={20}/> Marquer comme réalisé</button></article>)}
 <h2>Historique</h2>{tasks.filter(t=>t.status==='done').map(t=><article className="farm-card" key={t.id}><Syringe size={24}/><div><strong>{t.title}</strong><small>{shortReference(t.lot_reference)} · {dateLabel(t.completed_date!)}</small></div><span className="health-status done">Réalisé</span></article>)}
 {!tasks.length&&<article className="empty-state"><Syringe size={32}/><h2>Aucun soin programmé</h2></article>}
 </>}
 </section>
}

import {shortReference} from './displayFormat'
import {notifySuccess} from './successAlert'
import {useEffect,useState} from 'react'
import LoadingScreen from './LoadingScreen'
import {Bird,House as HouseIcon,Layers,Plus,ArrowLeft,MapPin,CalendarDays,Search,ChevronRight,Egg,Wheat,Activity,ClipboardList,Syringe,Package,Pencil,Target} from 'lucide-react'
import {flockRequest,kinds,occupation,today,cycleStatus} from './flocks'
import type {Overview,Kind,House,Flock} from './flocks'
import type {Account} from './auth'

type Tab='lots'|'houses'|'farms'
type Form='farm'|'house'|'lot'|'editHouse'|'cycle'|'renameLot'
const number=(n:number)=>new Intl.NumberFormat('fr-ML').format(n)
export default function FarmWorkspace({user,page,token,onLots,onDaily,onHealth,onStock}:{user:Account;page:'Accueil'|'Lots';token:string;onLots:()=>void;onDaily:()=>void;onHealth:()=>void;onStock:()=>void}){
 const [data,setData]=useState<Overview|null>(null)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [tab,setTab]=useState<Tab>('lots')
 const [form,setForm]=useState<Form|null>(null)
 const [busy,setBusy]=useState(false)
 const [query,setQuery]=useState('')
 const [name,setName]=useState('')
 const [locality,setLocality]=useState('')
 const [farm,setFarm]=useState('')
 const [house,setHouse]=useState('')
 const [capacity,setCapacity]=useState('')
 const [count,setCount]=useState('')
 const [kind,setKind]=useState<Kind>('poussins')
 const [strain,setStrain]=useState('')
 const [arrival,setArrival]=useState(today)
 const [age,setAge]=useState('0')
 const [origin,setOrigin]=useState('')
 const [cost,setCost]=useState('0')
 const [editingHouse,setEditingHouse]=useState<House|null>(null)
 const [editingLot,setEditingLot]=useState<Flock|null>(null)
 const [saleAge,setSaleAge]=useState('')
 const commerceOnly=user.exploitation.activities.length===1&&user.exploitation.activities.includes('poussins')
 const allowed=kinds.filter(k=>k.id==='poussins'||user.exploitation.activities.includes(k.id))
 async function refresh(){
   setLoading(true);setError('')
   try{setData(await flockRequest<Overview>('overview'))}catch(e){setError(e instanceof Error?e.message:'Chargement impossible.')}finally{setLoading(false)}
 }
 useEffect(()=>{void refresh()},[user.exploitation.id])
 function open(f:Form){
   setError('');setName('');setLocality('');setCapacity('');setCount('');setStrain('');setArrival(today());setAge('0');setOrigin('');setCost('0');setSaleAge('');setEditingHouse(null);setEditingLot(null)
   setFarm(String(data?.farms[0]?.id??''));setHouse(String(data?.houses[0]?.id??''));setKind(allowed[0]?.id??'poussins');setForm(f)
 }
 function editHouse(h:House){open('editHouse');setEditingHouse(h);setName(h.name);setCapacity(String(h.capacity));setFarm(String(h.farm_id))}
 function editCycle(l:Flock){open('cycle');setEditingLot(l);setKind(l.kind);setSaleAge(l.sale_age==null?'':String(l.sale_age))}
 function renameLot(l:Flock){open('renameLot');setEditingLot(l);setName(l.name??'')}
 async function submit(){
   if(!form||busy)return
   setBusy(true);setError('')
   try{
     if(form==='farm')await flockRequest('farms',{name,locality},token)
     if(form==='house')await flockRequest('houses',{name,farm_id:Number(farm),capacity:Number(capacity)},token)
     if(form==='editHouse'&&editingHouse)await flockRequest('houses/update',{house_id:editingHouse.id,name,capacity:Number(capacity)},token)
     if(form==='cycle'&&editingLot)await flockRequest('lots/cycle',{lot_id:editingLot.id,kind,sale_age:kind==='chair'&&saleAge!==''?Number(saleAge):null},token)
     if(form==='renameLot'&&editingLot)await flockRequest('lots/rename',{lot_id:editingLot.id,name},token)
     if(form==='lot')await flockRequest('lots',{name,house_id:Number(house),kind,strain,arrival_date:arrival,arrival_age:Number(age),initial_count:Number(count),origin,purchase_cost:Number(cost),sale_age:kind==='chair'&&saleAge!==''?Number(saleAge):null},token)
     setTab(form==='farm'?'farms':(form==='house'||form==='editHouse')?'houses':'lots');setForm(null);notifySuccess(form==='renameLot'||form==='editHouse'||form==='cycle'?'Modification enregistrée.':form==='farm'?'Ferme ajoutée.':form==='house'?'Poulailler ajouté.':'Lot ajouté.');await refresh()
   }catch(e){setError(e instanceof Error?e.message:'Impossible d’enregistrer.')}finally{setBusy(false)}
 }
 if(loading&&!data)return <LoadingScreen label="Chargement de votre exploitation…"/>
 if(!data)return <><p role="alert" className="error">{error}</p><button className="primary" onClick={()=>void refresh()}>Réessayer</button></>
 const next:Form=commerceOnly?'lot':!data.farms.length?'farm':!data.houses.length?'house':'lot'
 const selectedHouse=data.houses.find(h=>h.id===Number(house))
 const matches=(s:string)=>s.toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr'))
 const heading=form==='farm'?'Nouvelle ferme':form==='house'?'Nouveau poulailler':form==='editHouse'?'Modifier le poulailler':form==='renameLot'?'Renommer le lot':form==='cycle'?'Objectif du lot':commerceOnly?'Réception de poussins':'Nouveau lot'
 return <>
 {error&&<p role="alert" className="error">{error}</p>}
 {form?<section className="farm-form-panel"><div className="section-head"><button className="icon-action" aria-label="Retour" onClick={()=>{setForm(null);setError('')}} disabled={busy}><ArrowLeft size={20}/></button><h2>{heading}</h2></div>
 <form className="auth-form farm-form" onSubmit={e=>{e.preventDefault();void submit()}}>
 {form==='farm'&&<><label>Nom de la ferme<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Ferme principale"/></label><label>Localité (facultatif)<input maxLength={100} value={locality} onChange={e=>setLocality(e.target.value)}/></label></>}
 {form==='house'&&<><label>Ferme<select required value={farm} onChange={e=>setFarm(e.target.value)}>{data.farms.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label><label>Nom du poulailler<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Poulailler 1"/></label><label>Capacité (volailles)<input required type="number" inputMode="numeric" min={1} max={1000000} value={capacity} onChange={e=>setCapacity(e.target.value)}/></label></>}
 {form==='editHouse'&&editingHouse&&<><label>Nom du poulailler<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><p className="cycle-note">{number(editingHouse.occupied)} volailles présentes · capacité actuelle : {number(editingHouse.capacity)}</p><label>Nouvelle capacité totale<input required type="number" inputMode="numeric" min={Math.max(1,editingHouse.occupied)} max={1000000} value={capacity} onChange={e=>setCapacity(e.target.value)}/></label></>}
 {form==='renameLot'&&editingLot&&<><p className="cycle-note">Référence permanente : {shortReference(editingLot.reference)}</p><label>Nom personnalisé du lot<input maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Ex. Bande de décembre"/><small>Facultatif. Laissez vide pour afficher la référence automatique. Les saisies et les ventes restent liées au même lot.</small></label></>}
 {form==='cycle'&&editingLot&&<><p className="cycle-note">{shortReference(editingLot.reference)} · {editingLot.age_days} jours · {number(editingLot.living_count)} vivantes</p><label>Destination du lot<select value={kind} disabled={editingLot.kind!=='poussins'} onChange={e=>setKind(e.target.value as Kind)}>{allowed.map(k=><option key={k.id} value={k.id}>{k.label}</option>)}</select></label>{kind==='chair'&&<label>Âge prévu de vente (jours)<input type="number" min={1} max={3650} inputMode="numeric" value={saleAge} onChange={e=>setSaleAge(e.target.value)} placeholder="Ex. 45"/><small>Objectif indicatif, modifiable. La vente reste manuelle.</small></label>}</>}
 {form==='lot'&&<><label>Nom du lot (facultatif)<input maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Ex. Bande de décembre"/><small>Une référence unique sera créée automatiquement.</small></label>{(!commerceOnly||data.houses.length>1)&&<label>{commerceOnly?'Espace de réception':'Poulailler'}<select required value={house} onChange={e=>setHouse(e.target.value)}>{data.houses.map(h=><option key={h.id} value={h.id}>{h.name}{!commerceOnly&&' · '+number(h.capacity-h.occupied)+' libres / '+number(h.capacity)}</option>)}</select></label>}
 {!commerceOnly&&selectedHouse&&<p className="cycle-note">Capacité totale : {number(selectedHouse.capacity)} · Présentes : {number(selectedHouse.occupied)} · Libres : {number(selectedHouse.capacity-selectedHouse.occupied)}</p>}
 {!commerceOnly&&<label>Type de lot<select value={kind} onChange={e=>setKind(e.target.value as Kind)}>{allowed.map(k=><option key={k.id} value={k.id}>{k.label}</option>)}</select></label>}
 {!commerceOnly&&<p className="cycle-note">{kind==='chair'?'Choisissez chair même pour des poussins d’un jour. Le lot reste le même jusqu’à la vente.':kind==='pondeuses'?'Choisissez pondeuses même pour de jeunes poulettes.':'Poussins destinés à la revente ou à un futur élevage. Renseignez leur souche pour la vente en carton.'}</p>}
 {kind==='chair'&&<label>Âge prévu de vente (jours)<input type="number" min={1} max={3650} inputMode="numeric" value={saleAge} onChange={e=>setSaleAge(e.target.value)} placeholder="Ex. 45"/><small>Facultatif, selon la souche, le poids et votre objectif.</small></label>}
 <label>{commerceOnly?'Nombre de poussins reçus':'Nombre de volailles'}<input required type="number" inputMode="numeric" min={1} max={selectedHouse?selectedHouse.capacity-selectedHouse.occupied:1000000} value={count} onChange={e=>setCount(e.target.value)}/></label><label>Date d’arrivée<input required type="date" max={today()} value={arrival} onChange={e=>setArrival(e.target.value)}/></label>
 <label>Souche / race<input required={commerceOnly} maxLength={100} value={strain} onChange={e=>setStrain(e.target.value)} placeholder="Ex. Cobb 500, Sasso, race locale"/></label><details className="optional-fields" open={commerceOnly?true:undefined}><summary>{commerceOnly?'Fournisseur et achat':'Informations complémentaires'}</summary><label>Âge à l’arrivée (jours)<input type="number" min={0} max={3650} value={age} onChange={e=>setAge(e.target.value)}/></label><label>Origine / fournisseur<input maxLength={120} value={origin} onChange={e=>setOrigin(e.target.value)}/></label><label>Coût total d’achat (FCFA)<input type="number" min={0} max={1000000000000} value={cost} onChange={e=>setCost(e.target.value)}/></label></details></>}
 <button type="submit" className="primary" disabled={busy}>{busy?'Enregistrement…':'Enregistrer'}</button>
 </form></section>:page==='Accueil'?<>
 <h2 className="workspace-greeting">Bonjour, {user.name}</h2>
 <div className="metrics">{[{label:commerceOnly?'Poussins disponibles':'Volailles vivantes',value:number(data.living_count),Icon:Bird},{label:user.exploitation.activities.includes('pondeuses')?'Œufs du jour':'Lots enregistrés',value:number(user.exploitation.activities.includes('pondeuses')?data.today.eggs:data.lots.length),Icon:user.exploitation.activities.includes('pondeuses')?Egg:Layers},{label:'Aliment du jour',value:number(data.today.feed_grams/1000)+' kg',Icon:Wheat},{label:'Mortalité du jour',value:number(data.today.losses),Icon:Activity}].map(({label,value,Icon})=><article className="metric" key={label}><Icon size={26}/><span>{label}</span><strong>{value}</strong></article>)}</div>
 <div className="finance-home"><span>Ventes du jour</span><strong>{number(data.today.revenue)} FCFA</strong></div>
 {data.lots.length>0?<div className="daily-actions"><button className="primary" onClick={onDaily}><ClipboardList size={20}/> Saisir la journée</button><button className="secondary-action" onClick={()=>open('lot')}><Plus size={18}/> {commerceOnly?'Réceptionner':'Ajouter un lot'}</button></div>:<button className="primary" onClick={()=>open(next)}><Plus size={20}/>{commerceOnly?'Réceptionner des poussins':next==='farm'?'Créer ma première ferme':next==='house'?'Ajouter un poulailler':'Ajouter un lot'}</button>}
 {data.alerts.health_due+data.alerts.health_upcoming>0&&<button className="alert" onClick={onHealth}><Syringe size={24}/><span><strong>Suivi sanitaire</strong><small>{data.alerts.health_due} à faire ou en retard · {data.alerts.health_upcoming} à venir</small></span><ChevronRight size={18}/></button>}
 {data.alerts.low_stock>0&&<button className="alert" style={{marginTop:8}} onClick={onStock}><Package size={24}/><span><strong>Stocks faibles</strong><small>{data.alerts.low_stock} produit(s) à vérifier</small></span><ChevronRight size={18}/></button>}
 {data.lots.length>0&&<><div className="section-head"><h2>Derniers lots</h2><button className="small-action" onClick={onLots}>Tout voir <ChevronRight size={16}/></button></div>{data.lots.slice(0,3).map(l=><article className="farm-card" key={l.id}><Bird size={26}/><div><strong>{l.name||shortReference(l.reference)}</strong>{l.name&&<small>{shortReference(l.reference)}</small>}<small>{kinds.find(k=>k.id===l.kind)?.label} · {l.age_days} j</small></div><strong>{number(l.living_count)}</strong></article>)}</>}
 </>:<>
 <div className="farm-tabs" role="group" aria-label="Gestion de l’élevage">{([{id:'lots',label:commerceOnly?'Réceptions':'Lots'},{id:'houses',label:commerceOnly?'Espaces':'Poulaillers'},{id:'farms',label:commerceOnly?'Sites':'Fermes'}] as const).map(t=><button key={t.id} className={tab===t.id?'selected':''} aria-pressed={tab===t.id} onClick={()=>{setTab(t.id);setQuery('')}}>{t.label}</button>)}</div>
 <button className="primary" onClick={()=>open(tab==='farms'?'farm':tab==='houses'?(data.farms.length?'house':'farm'):next)}><Plus size={20}/>{tab==='farms'?'Nouvelle ferme':tab==='houses'?(data.farms.length?'Nouveau poulailler':'Créer une ferme'):commerceOnly?'Réceptionner des poussins':next==='farm'?'Créer une ferme':next==='house'?'Créer un poulailler':'Nouveau lot'}</button>
 <details className="farm-help optional-fields"><summary>Comprendre {commerceOnly?'les réceptions':'les fermes, poulaillers et lots'}</summary>{commerceOnly?<p>Un site regroupe les espaces de réception. Un lot correspond à un arrivage de poussins, avec sa souche et sa date.</p>:<><p><strong>Ferme :</strong> lieu de votre élevage, contenant un ou plusieurs poulaillers.</p><p><strong>Poulailler :</strong> bâtiment ou espace dont vous définissez la capacité.</p><p><strong>Lot :</strong> groupe de volailles suivi ensemble, de l’arrivée à la vente. Plusieurs lots peuvent partager un poulailler si leur élevage est compatible et la capacité suffisante.</p></>}</details>
 <label className="farm-search"><Search size={19}/><input aria-label="Rechercher" placeholder="Rechercher…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 {tab==='farms'&&data.farms.filter(f=>matches(f.name+' '+f.locality)).map(f=><article className="farm-card" key={f.id}><MapPin size={25}/><div><strong>{f.name}</strong><small>{f.locality||'Ferme'} · {data.houses.filter(h=>h.farm_id===f.id).length} {commerceOnly?'espace(s)':'poulailler(s)'} · {data.lots.filter(l=>data.houses.some(h=>h.id===l.house_id&&h.farm_id===f.id)).length} lot(s)</small></div></article>)}
 {tab==='houses'&&data.houses.filter(h=>matches(h.name)).map(h=><article className="farm-card" key={h.id}><HouseIcon size={25}/><div><strong>{h.name}</strong><small>{data.farms.find(f=>f.id===h.farm_id)?.name} · {number(h.occupied)} / {number(h.capacity)}</small><small>{data.lots.filter(l=>l.house_id===h.id&&l.living_count>0).length} lot(s) actif(s) · {number(h.capacity-h.occupied)} places libres</small><div className="capacity-track"><span style={{width:Math.min(100,occupation(h))+'%'}}/></div></div><div className="house-actions"><strong>{occupation(h)}%</strong><button type="button" className="secondary-action" onClick={()=>editHouse(h)}><Pencil size={16}/> Modifier</button></div></article>)}
 {tab==='lots'&&data.lots.filter(l=>matches((l.name??'')+' '+l.reference+' '+shortReference(l.reference)+' '+l.strain+' '+(kinds.find(k=>k.id===l.kind)?.label??''))).map(l=><article className="farm-card lot-card" key={l.id}>
 <div className="lot-card-main"><Bird size={25}/><div className="lot-card-info"><strong>{l.name||shortReference(l.reference)}</strong>{l.name&&<small className="lot-ref">{shortReference(l.reference)}</small>}<small>{kinds.find(k=>k.id===l.kind)?.label}{l.strain?' · '+l.strain:''}</small><small><CalendarDays size={14}/> {l.age_days} jours · {data.houses.find(h=>h.id===l.house_id)?.name}</small></div><div className="lot-count"><strong>{number(l.living_count)}</strong><small>vivants</small></div></div>
 {!commerceOnly&&(l.kind==='chair'||l.kind==='poussins')&&<p className="lot-cycle-note">{cycleStatus(l)}</p>}
 <div className="lot-card-actions"><button type="button" className="secondary-action" onClick={()=>renameLot(l)}><Pencil size={16}/> Renommer</button>{!commerceOnly&&(l.kind==='chair'||l.kind==='poussins')&&<button type="button" className="secondary-action" onClick={()=>editCycle(l)}><Target size={16}/> {l.kind==='poussins'?'Orientation':'Objectif de vente'}</button>}</div>
 </article>)}
 {!(tab==='farms'?data.farms.filter(f=>matches(f.name+' '+f.locality)).length:tab==='houses'?data.houses.filter(h=>matches(h.name)).length:data.lots.filter(l=>matches((l.name??'')+' '+l.reference+' '+shortReference(l.reference)+' '+l.strain+' '+(kinds.find(k=>k.id===l.kind)?.label??''))).length)&&<article className="empty-state"><Layers size={32}/><h2>{query?'Aucun résultat':'Aucun enregistrement'}</h2><p>{query?'Essayez un autre terme.':'Utilisez le bouton ci-dessus pour commencer.'}</p></article>}
 </>}
 </>
}

import {shortReference,lotLabel} from './displayFormat'
import {notifySuccess} from './successAlert'
import {useEffect,useState} from 'react'
import {Egg,Wheat,Activity,Scale,Minus,Plus,Save,CalendarDays,ArrowLeft,FileText,ChevronLeft,ChevronRight,CheckCircle2} from 'lucide-react'
import {flockRequest,kinds,today,cycleStatus} from './flocks'
import type {Overview,Flock} from './flocks'
type DailyContext=Pick<Overview,'farms'|'houses'>&{lots:Omit<Flock,'purchase_cost'|'origin'>[];feed_items:Item[]}
import DailyReport from './DailyReport'
import type {Item} from './inventory'
import {displayQuantity} from './inventory'
import {loadDay,loadDaySummary,kgToGrams,gramsToKg,eggCount,addDailyAmounts} from './production'
import type {Day,DailyRecord,DaySummaryRow} from './production'
const fmt=(n:number)=>new Intl.NumberFormat('fr-ML',{maximumFractionDigits:3}).format(n)
type Fields={eggs:string;broken:string;feed:string;losses:string;weighed:string;weight:string;notes:string;feedItem:string}
function fromRecord(r:Day):Fields{return {eggs:String(r.eggs),broken:String(r.broken),feed:gramsToKg(r.feed_grams),losses:String(r.losses),weighed:String(r.weighed_count),weight:gramsToKg(r.weighed_grams),notes:r.notes,feedItem:String(r.feed_item_id??0)}}
function Counter({label,value,onChange,decimal=false,Icon}:{label:string;value:string;onChange:(v:string)=>void;decimal?:boolean;Icon:typeof Egg}){
 return <div className="field daily-field"><label><Icon size={22}/><span>{label}</span></label><div className="stepper"><button type="button" aria-label={'Diminuer '+label} onClick={()=>onChange(String(Math.max(0,(Number(value.replace(',','.'))||0)-1)))}><Minus size={18}/></button><input aria-label={label} inputMode={decimal?'decimal':'numeric'} value={value} onChange={e=>onChange(e.target.value)} required/><button type="button" aria-label={'Augmenter '+label} onClick={()=>onChange(String((Number(value.replace(',','.'))||0)+1))}><Plus size={18}/></button></div></div>
}
export default function DailyWorkspace({token,onLots,onBack,worker=false,readOnly=false,activities=[],workerName='',historyMode=false}:{token:string;onLots:()=>void;onBack:()=>void;worker?:boolean;readOnly?:boolean;activities?:string[];workerName?:string;historyMode?:boolean}){
 const [feedItems,setFeedItems]=useState<Item[]>([])
 const [overview,setOverview]=useState<DailyContext|null>(null)
 const [lotId,setLotId]=useState('')
 const [day,setDay]=useState(today)
 const [record,setRecord]=useState<Day|null>(null)
 const [fields,setFields]=useState<Fields|null>(null)
 const [history,setHistory]=useState<DailyRecord[]>([])
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [reload,setReload]=useState(0)
 const [reportMode,setReportMode]=useState(false)
 const [completing,setCompleting]=useState(false)
 const [monitor,setMonitor]=useState(true)
 const [summary,setSummary]=useState<DaySummaryRow[]|null>(null)
 const [summaryError,setSummaryError]=useState('')
 const [summaryKind,setSummaryKind]=useState('all')
 const [summaryFarm,setSummaryFarm]=useState('all')
 const [summaryStatus,setSummaryStatus]=useState('all')
 const [summaryReload,setSummaryReload]=useState(0)
 const [summaryDay,setSummaryDay]=useState(()=>{const day=today();if(!historyMode)return day;const date=new Date(day+'T00:00:00Z');date.setUTCDate(date.getUTCDate()-1);return date.toISOString().slice(0,10)})
 useEffect(()=>{if(!monitor)return;const c=new AbortController();setSummary(null);setSummaryError('');loadDaySummary(summaryDay,c.signal).then(r=>{if(!c.signal.aborted)setSummary(r.rows)}).catch(e=>{if(!c.signal.aborted)setSummaryError(e.message)});return()=>c.abort()},[monitor,summaryDay,summaryReload])
 function shiftDay(delta:number){const date=new Date(summaryDay+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+delta);const next=date.toISOString().slice(0,10);if(next<=today())setSummaryDay(next)}
 function openDay(r:DaySummaryRow){setRecord(null);setFields(null);setHistory([]);setLotId(String(r.lot_id));setDay(summaryDay);setReportMode(r.version>0);setMonitor(false)}
 const lot=overview?.lots.find(l=>String(l.id)===lotId)
 useEffect(()=>{let active=true;flockRequest<DailyContext>('daily/context').then(d=>{if(active){setFeedItems(d.feed_items);setOverview(d);setLotId(old=>old||String(d.lots[0]?.id??''));setLoading(false)}}).catch(e=>{if(active){setError(e.message);setLoading(false)}});return()=>{active=false}},[summaryReload])
 useEffect(()=>{
   if(!lotId||monitor)return
   const controller=new AbortController()
   setLoading(true);setRecord(null);setFields(null);setCompleting(false);setError('')
   loadDay(Number(lotId),day,controller.signal).then(d=>{if(!controller.signal.aborted){setRecord(d.record);setFields(fromRecord(d.record));setHistory(d.history)}}).catch(e=>{if(!controller.signal.aborted)setError(e.message)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
   return()=>controller.abort()
 },[lotId,day,reload,monitor])
 function change(key:keyof Fields,value:string){setFields(old=>old?{...old,[key]:value}:old)}
 async function save(){
   if(!record||!fields||!lot||busy||readOnly)return
   setError('')
   const feed=kgToGrams(fields.feed), weight=kgToGrams(fields.weight)
   const ints=[fields.eggs,fields.broken,fields.losses,fields.weighed]
   if(ints.some(v=>!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v)))||feed===null||weight===null){setError('Vérifiez les quantités saisies.');return}
   if(Number(fields.broken)>Number(fields.eggs)){setError('Les œufs cassés dépassent la récolte.');return}
   if(Number(fields.losses)>record.start_count){setError('Les pertes dépassent l’effectif disponible.');return}
   if(completing&&!Number(fields.eggs)&&!Number(fields.broken)&&!feed&&!Number(fields.losses)){setError('Renseignez au moins une quantité supplémentaire.');return}
   setBusy(true)
   try{
     const amounts={eggs:Number(fields.eggs),broken:Number(fields.broken),feed_grams:feed,losses:Number(fields.losses)}
     const totals=completing?addDailyAmounts(record,amounts):amounts
     const r=await flockRequest<Day>('daily/save',{lot_id:lot.id,day,version:record.version,...totals,feed_item_id:Number(fields.feedItem),weighed_count:Number(fields.weighed),weighed_grams:weight,notes:fields.notes},token)
     setRecord(r);setFields(fromRecord(r));setCompleting(false);setHistory(old=>[r,...old.filter(h=>h.day!==r.day)].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,14));notifySuccess(completing?'Journée complétée.':record.version?'Saisie corrigée.':'Journée enregistrée.');setReportMode(true)
     try{const refreshed=await flockRequest<{feed_items:Item[]}>('daily/context');setFeedItems(refreshed.feed_items)}catch{/* saved record remains valid; refresh on next visit */}
   }catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.')}finally{setBusy(false)}
 }
 if(!overview)return <>{error?<p role="alert" className="error">{error}</p>:<p role="status">Chargement…</p>}{error&&<button className="primary" onClick={onBack}>Retour à l’accueil</button>}</>
 if(!overview.lots.length)return <article className="empty-state"><Egg size={32}/><h2>{worker?'Aucun lot disponible':'Créez votre premier lot'}</h2>{worker?<p>Le propriétaire doit enregistrer les lots.</p>:<button className="primary" onClick={onLots}>Gérer mes lots</button>}</article>
 if(monitor){
 const rows=(summary??[]).filter(r=>(summaryKind==='all'||r.kind===summaryKind)&&(summaryFarm==='all'||r.farm===summaryFarm))
 const visible=rows.filter(r=>summaryStatus==='all'||(summaryStatus==='done'?r.version>0:r.version===0))
 const done=rows.filter(r=>r.version>0)
 if(worker&&!historyMode){
 const pending=rows.filter(r=>!r.version)
 const cards=[...(!activities.length||activities.includes('pondeuses')?[{label:'Œufs récoltés',value:fmt(done.reduce((n,r)=>n+r.eggs,0)),Icon:Egg}]:[]),{label:'Aliment consommé',value:fmt(done.reduce((n,r)=>n+r.feed_grams,0)/1000)+' kg',Icon:Wheat},{label:'Mortalité',value:fmt(done.reduce((n,r)=>n+r.losses,0)),Icon:Activity},{label:'Lots à saisir',value:String(pending.length),Icon:CalendarDays}]
 const dateLabel=new Intl.DateTimeFormat('fr-FR',{dateStyle:'full',timeZone:'UTC'}).format(new Date(summaryDay+'T00:00:00Z'))
 return <section className="daily-workspace worker-day"><div className="daily-toolbar"><div><h2>Bonjour, {workerName}</h2><small>{dateLabel}</small></div><button className="small-action" onClick={()=>{setSummaryDay(today());setSummaryReload(n=>n+1)}}>Actualiser</button></div>
 {summaryError?<p className="error" role="alert">{summaryError}</p>:summary===null?<p role="status">Chargement du suivi…</p>:<>
 <article className="worker-progress"><div><strong>Ma journée</strong><span>{done.length}/{rows.length} lots saisis</span></div><progress aria-label="Lots saisis" value={done.length} max={Math.max(1,rows.length)}/></article>
 <div className="metrics worker-metrics">{cards.map(({label,value,Icon})=><article className="metric" key={label}><Icon size={22}/><span>{label}</span><strong>{value}</strong></article>)}</div>
 <h2>À faire aujourd’hui</h2>{pending.length?pending.map(r=><article className="worker-task" key={r.lot_id}><div className="worker-task-head"><Activity size={24}/><div><strong>{r.name||r.strain||shortReference(r.reference)}</strong><small>{kinds.find(k=>k.id===r.kind)?.label} · {fmt(r.start_count)} volailles</small><small>{r.farm} · {r.house}</small><small>{shortReference(r.reference)}</small></div><span className="monitor-pending">À saisir</span></div><button className="primary" onClick={()=>openDay(r)}><FileText size={19}/>{readOnly?'Consulter':'Saisir la journée'}</button></article>):<p className="worker-progress">{rows.length?'Toutes les journées de vos lots sont renseignées.':'Aucun lot à contrôler aujourd’hui.'}</p>}
 <h2>Déjà renseignés</h2>{done.length?done.map(r=><button className="farm-card daily-history monitor-card" key={r.lot_id} onClick={()=>openDay(r)}><CheckCircle2 size={24}/><div><strong>{r.name||r.strain||shortReference(r.reference)}</strong><small>{kinds.find(k=>k.id===r.kind)?.label} · {shortReference(r.reference)}</small><small>{r.house}{r.author?' · '+r.author:''}</small></div><span>Détails</span><ChevronRight size={17}/></button>):<p className="report-note">Aucune saisie enregistrée.</p>}
 <p className="report-note">Totaux des saisies enregistrées uniquement.</p></>}</section>
 }
 return <section className="daily-workspace"><div className="daily-toolbar">{!worker&&<button className="small-action" onClick={onBack}><ArrowLeft size={18}/> Accueil</button>}<h2>{worker?'Historique':'Suivi par journée'}</h2><button className="small-action" onClick={()=>setSummaryReload(n=>n+1)}>Actualiser</button></div>
 <div className="day-switch"><button className="icon-action" aria-label="Jour précédent" onClick={()=>shiftDay(-1)}><ChevronLeft size={22}/></button><input aria-label="Date du suivi" type="date" max={today()} value={summaryDay} onChange={e=>{if(e.target.value&&e.target.value<=today())setSummaryDay(e.target.value)}}/><button className="icon-action" aria-label="Jour suivant" disabled={summaryDay>=today()} onClick={()=>shiftDay(1)}><ChevronRight size={22}/></button></div>
 <p className="report-note">{summaryDay.split('-').reverse().join('/')}</p><div className="farm-tabs"><button className={summaryDay===today()?'selected':''} onClick={()=>setSummaryDay(today())}>Aujourd’hui</button><button onClick={()=>{const now=new Date(today()+'T00:00:00Z');now.setUTCDate(now.getUTCDate()-1);setSummaryDay(now.toISOString().slice(0,10))}}>Hier</button></div>
 <div className="daily-filter-grid"><label>Activité<select value={summaryKind} onChange={e=>setSummaryKind(e.target.value)}><option value="all">Tous les lots</option>{kinds.filter(k=>!activities.length||k.id==='poussins'||activities.includes(k.id)).map(k=><option key={k.id} value={k.id}>{k.label}</option>)}</select></label><label>Ferme<select value={summaryFarm} onChange={e=>setSummaryFarm(e.target.value)}><option value="all">Toutes les fermes</option>{overview.farms.map(f=><option key={f.id} value={f.name}>{f.name}</option>)}</select></label></div>
 {summaryError?<p role="alert" className="error">{summaryError}</p>:summary===null?<p role="status">Chargement du suivi…</p>:<><div className="metrics">{[{label:'Lots saisis',value:done.length+' / '+rows.length},{label:'À saisir',value:rows.length-done.length},...(!activities.length||activities.includes('pondeuses')?[{label:'Œufs récoltés',value:fmt(done.reduce((n,r)=>n+r.eggs,0))}]:[]),{label:'Aliment consommé',value:fmt(done.reduce((n,r)=>n+r.feed_grams,0)/1000)+' kg'},{label:'Mortalité déclarée',value:fmt(done.reduce((n,r)=>n+r.losses,0))},{label:'Volailles vendues',value:fmt(rows.reduce((n,r)=>n+r.sold_count,0))}].map(m=><article className="metric" key={m.label}><span>{m.label}</span><strong>{m.value}</strong></article>)}</div><p className="report-note">Totaux des saisies enregistrées. Un lot non saisi reste à contrôler.</p><div className="farm-tabs">{[{id:'all',label:'Tous'},{id:'pending',label:'À saisir'},{id:'done',label:'Saisis'}].map(t=><button key={t.id} className={summaryStatus===t.id?'selected':''} onClick={()=>setSummaryStatus(t.id)}>{t.label}</button>)}</div>{visible.map(r=><button className="farm-card daily-history monitor-card" key={r.lot_id} onClick={()=>openDay(r)}><div><strong>{r.name||shortReference(r.reference)} {r.strain&&'· '+r.strain}</strong><small>{r.farm} · {r.house}</small><small>{kinds.find(k=>k.id===r.kind)?.label}{r.author?' · '+r.author:''}</small></div><span className={r.version?'monitor-done':'monitor-pending'}>{r.version?<><CheckCircle2 size={15}/> Saisi</>:'À saisir'}</span><ChevronRight size={18}/></button>)}{!visible.length&&<p>Aucun lot correspondant à cette date et ces filtres.</p>}</>}</section>
 }
 return <section className="daily-workspace">
 <div className="daily-toolbar"><button className="small-action" onClick={()=>{setSummaryDay(worker&&!historyMode?today():day);setMonitor(true)}} disabled={busy}><ArrowLeft size={18}/> {worker&&!historyMode?'Ma journée':'Suivi par journée'}</button>{record&&record.version>0&&record.day===day&&!reportMode&&!loading&&<button className="small-action" onClick={()=>setReportMode(true)} disabled={busy}><FileText size={18}/> Voir le rapport</button>}</div>
 <div className="auth-form farm-form daily-selector report-controls"><label>Lot<select value={lotId} disabled={busy} onChange={e=>{const l=overview.lots.find(v=>String(v.id)===e.target.value);setRecord(null);setFields(null);setHistory([]);setReportMode(true);setLotId(e.target.value);if(l&&day<l.arrival_date)setDay(l.arrival_date)}}>{overview.lots.map(l=><option key={l.id} value={l.id}>{lotLabel(l,overview.lots)}</option>)}</select></label><label>Date<input aria-label={'Date : '+day.split('-').reverse().join('/')} type="date" value={day} min={lot?.arrival_date} max={today()} disabled={busy} onChange={e=>{if(e.target.value){setRecord(null);setFields(null);setReportMode(true);setDay(e.target.value)}}}/></label></div>
 {lot&&<p className="daily-lot-label">{kinds.find(k=>k.id===lot.kind)?.label}{lot.strain?" · "+lot.strain:""} · {lot.arrival_age+Math.max(0,Math.round((Date.parse(day)-Date.parse(lot.arrival_date))/86400000))} j à cette date</p>}
 {error&&<><p role="alert" className="error">{error}</p><button className="small-action" disabled={busy} onClick={()=>setReload(n=>n+1)}>Recharger la journée</button></>}
 
 {lot?.kind==='chair'&&<p className="cycle-note">{cycleStatus(lot)} (aujourd’hui). Contrôlez le poids avant la vente.</p>}
 {loading?<p role="status">Chargement de la journée…</p>:record&&fields&&lot&&(reportMode&&record.version>0?<DailyReport record={record} lot={lot} overview={overview} feedName={feedItems.find(i=>i.id===record.feed_item_id)?.name} readOnly={readOnly} onEdit={()=>{setCompleting(false);setFields(fromRecord(record));setReportMode(false)}} onComplete={()=>{setCompleting(true);setFields({...fromRecord(record),eggs:'0',broken:'0',feed:'0',losses:'0'});setError('');setReportMode(false)}}/>:<form onSubmit={e=>{e.preventDefault();void save()}}>
 {completing&&<div className="cycle-note"><strong>Compléter la journée</strong><br/>Déjà enregistré : {lot.kind==='pondeuses'?fmt(record.eggs)+' œufs · ':''}{fmt(record.feed_grams/1000)} kg · {fmt(record.losses)} pertes.<br/>Saisissez seulement les quantités supplémentaires.</div>}<div className="daily-meta"><span>{fmt(record.start_count)} volailles en début de journée</span><span>{record.version?'Déjà saisie':'Nouvelle saisie'}</span></div>
 <fieldset className="daily-fields" disabled={busy||readOnly}>
 {lot.kind==='pondeuses'&&<><Counter label={completing?"Œufs supplémentaires":"Œufs récoltés"} Icon={Egg} value={fields.eggs} onChange={v=>change('eggs',v)}/><Counter label="Dont cassés" Icon={Egg} value={fields.broken} onChange={v=>change('broken',v)}/></>}
 <Counter label={completing?"Aliment supplémentaire (kg)":"Aliment (kg)"} Icon={Wheat} value={fields.feed} onChange={v=>change('feed',v)} decimal/>
 <label className="stock-feed-select">Aliment utilisé<select disabled={completing&&record.feed_grams>0} value={fields.feedItem} onChange={e=>change('feedItem',e.target.value)}><option value="0">Hors stock / non affecté</option>{feedItems.map(i=><option key={i.id} value={i.id}>{i.name} · {displayQuantity(i.balance,i.category)}</option>)}</select><small>{fields.feedItem==='0'?'Aucun mouvement de stock pour cette saisie.':'Le stock sera ajusté automatiquement.'}</small></label>
 <div className="cycle-note">Volailles vendues ce jour : <strong>{fmt(record.sold_count)}</strong> · saisies depuis Ventes.</div>
 <Counter label={completing?"Pertes supplémentaires":"Mortalité"} Icon={Activity} value={fields.losses} onChange={v=>change('losses',v)}/>
 {!completing&&<details className="optional-fields" open={lot.kind==='chair'?true:undefined}><summary><Scale size={17}/> Pesée et observations</summary><Counter label="Volailles pesées" Icon={Scale} value={fields.weighed} onChange={v=>change('weighed',v)}/><Counter label="Poids total (kg)" Icon={Scale} value={fields.weight} onChange={v=>change('weight',v)} decimal/><label>Observations<textarea maxLength={500} rows={3} value={fields.notes} onChange={e=>change('notes',e.target.value)}/></label></details>}
 </fieldset>
 <div className="daily-preview"><div><small>Effectif fin de journée</small><strong>{fmt(Math.max(0,record.start_count-record.sold_count-(completing?record.losses:0)-(Number(fields.losses)||0)))}</strong></div>{lot.kind==='pondeuses'&&<div><small>Œufs commercialisables</small><strong>{fmt(eggCount((completing?record.eggs:0)+(Number(fields.eggs)||0),(completing?record.broken:0)+(Number(fields.broken)||0)))}</strong></div>}</div>
 <div className="daily-save-bar"><button type="submit" className="primary" disabled={busy||readOnly}><Save size={20}/>{busy?'Enregistrement…':completing?'Ajouter à la journée':record.version?'Mettre à jour la journée':'Enregistrer la journée'}</button></div>
 </form>)}
 {history.length>0&&<><h2>Dernières saisies</h2>{history.map(h=><button disabled={busy} className="farm-card daily-history" key={h.day} onClick={()=>{setReportMode(true);if(h.day!==day){setRecord(null);setFields(null);setDay(h.day)}}}><CalendarDays size={22}/><div><strong>{h.day.split('-').reverse().join('/')}</strong><small>{fmt(h.feed_grams/1000)} kg · {h.losses} perte(s){lot?.kind==='pondeuses'?' · '+h.saleable_eggs+' œufs commercialisables':''}</small></div><span>Détails</span></button>)}</>}
 </section>
}

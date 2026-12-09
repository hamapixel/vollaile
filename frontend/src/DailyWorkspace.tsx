import {useEffect,useState} from 'react'
import {Egg,Wheat,Activity,Scale,Minus,Plus,Save,CalendarDays,ArrowLeft,FileText} from 'lucide-react'
import {flockRequest,kinds,today,cycleStatus} from './flocks'
import type {Overview} from './flocks'
import DailyReport from './DailyReport'
import type {Stock,Item} from './inventory'
import {displayQuantity} from './inventory'
import {loadDay,kgToGrams,gramsToKg,eggCount} from './production'
import type {Day,DailyRecord} from './production'
const fmt=(n:number)=>new Intl.NumberFormat('fr-ML',{maximumFractionDigits:3}).format(n)
type Fields={eggs:string;broken:string;feed:string;losses:string;weighed:string;weight:string;notes:string;feedItem:string}
function fromRecord(r:Day):Fields{return {eggs:String(r.eggs),broken:String(r.broken),feed:gramsToKg(r.feed_grams),losses:String(r.losses),weighed:String(r.weighed_count),weight:gramsToKg(r.weighed_grams),notes:r.notes,feedItem:String(r.feed_item_id??0)}}
function Counter({label,value,onChange,decimal=false,Icon}:{label:string;value:string;onChange:(v:string)=>void;decimal?:boolean;Icon:typeof Egg}){
 return <div className="field daily-field"><label><Icon size={22}/><span>{label}</span></label><div className="stepper"><button type="button" aria-label={'Diminuer '+label} onClick={()=>onChange(String(Math.max(0,(Number(value.replace(',','.'))||0)-1)))}><Minus size={18}/></button><input aria-label={label} inputMode={decimal?'decimal':'numeric'} value={value} onChange={e=>onChange(e.target.value)} required/><button type="button" aria-label={'Augmenter '+label} onClick={()=>onChange(String((Number(value.replace(',','.'))||0)+1))}><Plus size={18}/></button></div></div>
}
export default function DailyWorkspace({token,onLots,onBack}:{token:string;onLots:()=>void;onBack:()=>void}){
 const [feedItems,setFeedItems]=useState<Item[]>([])
 const [overview,setOverview]=useState<Overview|null>(null)
 const [lotId,setLotId]=useState('')
 const [day,setDay]=useState(today)
 const [record,setRecord]=useState<Day|null>(null)
 const [fields,setFields]=useState<Fields|null>(null)
 const [history,setHistory]=useState<DailyRecord[]>([])
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [reload,setReload]=useState(0)
 const [reportMode,setReportMode]=useState(false)
 const lot=overview?.lots.find(l=>String(l.id)===lotId)
 useEffect(()=>{let active=true;Promise.all([flockRequest<Overview>('overview'),flockRequest<Stock>('stock')]).then(([d,s])=>{if(active){setFeedItems(s.items.filter(i=>i.category==='feed'));setOverview(d);setLotId(String(d.lots[0]?.id??''));setLoading(false)}}).catch(e=>{if(active){setError(e.message);setLoading(false)}});return()=>{active=false}},[])
 useEffect(()=>{
   if(!lotId)return
   const controller=new AbortController()
   setLoading(true);setRecord(null);setFields(null);setError('');setNotice('')
   loadDay(Number(lotId),day,controller.signal).then(d=>{if(!controller.signal.aborted){setRecord(d.record);setFields(fromRecord(d.record));setHistory(d.history)}}).catch(e=>{if(!controller.signal.aborted)setError(e.message)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
   return()=>controller.abort()
 },[lotId,day,reload])
 function change(key:keyof Fields,value:string){setFields(old=>old?{...old,[key]:value}:old);setNotice('')}
 async function save(){
   if(!record||!fields||!lot||busy)return
   setError('');setNotice('')
   const feed=kgToGrams(fields.feed), weight=kgToGrams(fields.weight)
   const ints=[fields.eggs,fields.broken,fields.losses,fields.weighed]
   if(ints.some(v=>!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v)))||feed===null||weight===null){setError('Vérifiez les quantités saisies.');return}
   if(Number(fields.broken)>Number(fields.eggs)){setError('Les œufs cassés dépassent la récolte.');return}
   if(Number(fields.losses)>record.start_count){setError('Les pertes dépassent l’effectif disponible.');return}
   setBusy(true)
   try{
     const r=await flockRequest<Day>('daily/save',{lot_id:lot.id,day,version:record.version,eggs:Number(fields.eggs),broken:Number(fields.broken),feed_grams:feed,feed_item_id:Number(fields.feedItem),losses:Number(fields.losses),weighed_count:Number(fields.weighed),weighed_grams:weight,notes:fields.notes},token)
     setRecord(r);setFields(fromRecord(r));setHistory(old=>[r,...old.filter(h=>h.day!==r.day)].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,14));setNotice('Journée enregistrée avec succès.');setReportMode(true)
     try{const refreshed=await flockRequest<Stock>('stock');setFeedItems(refreshed.items.filter(i=>i.category==='feed'))}catch{/* saved record remains valid; refresh on next visit */}
   }catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.')}finally{setBusy(false)}
 }
 if(!overview)return <>{error?<p role="alert" className="error">{error}</p>:<p role="status">Chargement…</p>}{error&&<button className="primary" onClick={onBack}>Retour à l’accueil</button>}</>
 if(!overview.lots.length)return <article className="empty-state"><Egg size={32}/><h2>Créez votre premier lot</h2><button className="primary" onClick={onLots}>Gérer mes lots</button></article>
 return <section className="daily-workspace">
 <div className="daily-toolbar"><button className="small-action" onClick={reportMode?()=>setReportMode(false):onBack} disabled={busy}><ArrowLeft size={18}/> {reportMode?'Retour à la saisie':'Accueil'}</button>{record&&record.version>0&&record.day===day&&!reportMode&&!loading&&<button className="small-action" onClick={()=>setReportMode(true)} disabled={busy}><FileText size={18}/> Voir le rapport</button>}</div>
 <div className="auth-form farm-form daily-selector report-controls"><label>Lot<select value={lotId} disabled={busy} onChange={e=>{const l=overview.lots.find(v=>String(v.id)===e.target.value);setRecord(null);setFields(null);setHistory([]);setLotId(e.target.value);if(l&&day<l.arrival_date)setDay(l.arrival_date)}}>{overview.lots.map(l=><option key={l.id} value={l.id}>{l.reference}</option>)}</select></label><label>Date<input type="date" value={day} min={lot?.arrival_date} max={today()} disabled={busy} onChange={e=>{if(e.target.value){setRecord(null);setFields(null);setDay(e.target.value)}}}/></label></div>
 {lot&&<p className="daily-lot-label">{kinds.find(k=>k.id===lot.kind)?.label}{lot.strain?" · "+lot.strain:""} · {lot.arrival_age+Math.max(0,Math.round((Date.parse(day)-Date.parse(lot.arrival_date))/86400000))} j à cette date</p>}
 {error&&<><p role="alert" className="error">{error}</p><button className="small-action" disabled={busy} onClick={()=>setReload(n=>n+1)}>Recharger la journée</button></>}
 {notice&&<p role="status" className="success">{notice}</p>}
 {lot?.kind==='chair'&&<p className="cycle-note">{cycleStatus(lot)} (aujourd’hui). Contrôlez le poids avant la vente.</p>}
 {loading?<p role="status">Chargement de la journée…</p>:record&&fields&&lot&&(reportMode&&record.version>0?<DailyReport record={record} lot={lot} overview={overview} feedName={feedItems.find(i=>i.id===record.feed_item_id)?.name} onEdit={()=>{setFields(fromRecord(record));setReportMode(false)}}/>:<form onSubmit={e=>{e.preventDefault();void save()}}>
 <div className="daily-meta"><span>{fmt(record.start_count)} volailles en début de journée</span><span>{record.version?'Déjà saisie':'Nouvelle saisie'}</span></div>
 <fieldset className="daily-fields" disabled={busy}>
 {lot.kind==='pondeuses'&&<><Counter label="Œufs récoltés" Icon={Egg} value={fields.eggs} onChange={v=>change('eggs',v)}/><Counter label="Dont cassés" Icon={Egg} value={fields.broken} onChange={v=>change('broken',v)}/></>}
 <Counter label="Aliment (kg)" Icon={Wheat} value={fields.feed} onChange={v=>change('feed',v)} decimal/>
 <label className="stock-feed-select">Aliment utilisé<select value={fields.feedItem} onChange={e=>change('feedItem',e.target.value)}><option value="0">Hors stock / non affecté</option>{feedItems.map(i=><option key={i.id} value={i.id}>{i.name} · {displayQuantity(i.balance,i.category)}</option>)}</select><small>{fields.feedItem==='0'?'Aucun mouvement de stock pour cette saisie.':'Le stock sera ajusté automatiquement.'}</small></label>
 <div className="cycle-note">Volailles vendues ce jour : <strong>{fmt(record.sold_count)}</strong> · saisies depuis Ventes.</div>
 <Counter label="Mortalité" Icon={Activity} value={fields.losses} onChange={v=>change('losses',v)}/>
 <details className="optional-fields" open={lot.kind==='chair'?true:undefined}><summary><Scale size={17}/> Pesée et observations</summary><Counter label="Volailles pesées" Icon={Scale} value={fields.weighed} onChange={v=>change('weighed',v)}/><Counter label="Poids total (kg)" Icon={Scale} value={fields.weight} onChange={v=>change('weight',v)} decimal/><label>Observations<textarea maxLength={500} rows={3} value={fields.notes} onChange={e=>change('notes',e.target.value)}/></label></details>
 </fieldset>
 <div className="daily-preview"><div><small>Effectif fin de journée</small><strong>{fmt(Math.max(0,record.start_count-record.sold_count-(Number(fields.losses)||0)))}</strong></div>{lot.kind==='pondeuses'&&<div><small>Œufs commercialisables</small><strong>{fmt(eggCount(Number(fields.eggs)||0,Number(fields.broken)||0))}</strong></div>}</div>
 <div className="daily-save-bar"><button type="submit" className="primary" disabled={busy}><Save size={20}/>{busy?'Enregistrement…':record.version?'Mettre à jour la journée':'Enregistrer la journée'}</button></div>
 </form>)}
 {history.length>0&&<><h2>Dernières saisies</h2>{history.map(h=><button disabled={busy} className="farm-card daily-history" key={h.day} onClick={()=>{setReportMode(true);if(h.day!==day){setRecord(null);setFields(null);setDay(h.day)}}}><CalendarDays size={22}/><div><strong>{h.day.split('-').reverse().join('/')}</strong><small>{fmt(h.feed_grams/1000)} kg · {h.losses} perte(s){lot?.kind==='pondeuses'?' · '+h.saleable_eggs+' œufs commercialisables':''}</small></div><span>Détails</span></button>)}</>}
 </section>
}

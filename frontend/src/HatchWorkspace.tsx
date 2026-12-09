import {createRequestId} from './requestId'
import {shortReference,formatRate} from './displayFormat'
import {notifySuccess} from './successAlert'
import {useEffect,useState,useRef} from 'react'
import {Egg,Bird,Plus,ArrowLeft,CalendarDays,Thermometer,Check,ChevronRight,Eye,History,CircleHelp} from 'lucide-react'
import {flockRequest,today,kinds} from './flocks'
import type {Overview} from './flocks'
import type {Account} from './auth'
import type {HatchBatch} from './hatch'
import {whole,tenths,availableEggs,remainingEggs} from './hatch'
type Mode='receive'|'incubate'|'reading'|'candle'|'finish'
const labels={received:'Reçu',incubating:'En incubation',done:'Terminé'}
const titles={receive:'Réception des œufs',incubate:'Mise en incubation',reading:'Relevé du jour',candle:'Mirage',finish:'Résultat de l’éclosion'}
const glossary=[
 ['Œufs reçus','Nombre total d’œufs reçus.'],
 ['Œufs rejetés','Œufs écartés avant l’incubation, par exemple abîmés ou non conformes.'],
 ['Œufs conformes','Œufs reçus moins les œufs rejetés.'],
 ['Œufs incubés','Œufs placés dans une couveuse pour permettre le développement des poussins.'],
 ['Mirage','Observation de l’intérieur de l’œuf à l’aide d’une lumière pour vérifier son développement.'],
 ['Œufs viables (mirage)','Œufs dans lesquels un embryon vivant est observé.'],
 ['Œufs clairs','Œufs sans développement visible lors du mirage.'],
 ['Embryons morts','Œufs dans lesquels le développement de l’embryon s’est arrêté.'],
 ['Œufs contaminés','Œufs présentant des signes de contamination.'],
 ['Poussins viables','Poussins nés vivants, suffisamment vigoureux pour poursuivre leur élevage.'],
 ['Poussins non viables','Poussins éclos qui ne sont pas en mesure de poursuivre normalement leur élevage.'],
 ['Œufs non éclos','Œufs incubés qui n’ont pas donné de poussin à la fin du cycle, y compris les rejets au mirage.'],
 ['Taux d’éclosion','Nombre total de poussins éclos (viables et non viables), divisé par les œufs incubés, multiplié par 100.']
] as const
const dateLabel=(s:string|null)=>s?s.split('-').reverse().join('/'):'—'
const fmt=(n:number)=>new Intl.NumberFormat('fr-ML',{maximumFractionDigits:2}).format(n)
export default function HatchWorkspace({token,user,onBack,onLots}:{token:string;user:Account;onBack:()=>void;onLots:()=>void}){
 const [batches,setBatches]=useState<HatchBatch[]>([])
 const [overview,setOverview]=useState<Overview|null>(null)
 const [selected,setSelected]=useState<number|null>(null)
 const [mode,setMode]=useState<Mode|null>(null)
 const [fields,setFields]=useState<Record<string,string>>({})
 const [turned,setTurned]=useState(false)
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const requestId=useRef('')
 const batch=batches.find(b=>b.id===selected)
 const allowed=kinds.filter(k=>k.id==='poussins'||user.exploitation.activities.includes(k.id))
 async function refresh(){
  setLoading(true);setError('')
  try{const [h,o]=await Promise.all([flockRequest<{batches:HatchBatch[]}>('hatch'),flockRequest<Overview>('overview')]);setBatches(h.batches);setOverview(o)}catch(e){setError(e instanceof Error?e.message:'Chargement impossible.')}finally{setLoading(false)}
 }
 useEffect(()=>{void refresh()},[])
 function open(m:Mode){
  setMode(m);setError('');setTurned(false);requestId.current=''
  setFields({received_date:today(),received:'',rejected:'0',origin:'',strain:'',incubated:batch?String(availableEggs(batch)):'',incubator:'',incubation_date:today(),transfer_date:'',expected_date:'',day:today(),temperature:'',humidity:'',notes:'',viable:'0',clear:'0',dead:'0',contaminated:'0',nonviable:'0',hatch_date:today(),house_id:String(overview?.houses[0]?.id??''),kind:'poussins'})
 }
 function field(key:string,label:string,type='text',required=true){
  const term=mode==='candle'&&key==='viable'?'Œufs viables (mirage)':label
  const help=glossary.find(([name])=>name===term)?.[1]
  const id='hatch-help-'+key
  return <label key={key}><span>{label}{!required&&<small className="hatch-optional"> (facultatif)</small>}</span><input aria-describedby={help?id:undefined} required={required} type={type} inputMode={type==='number'?'numeric':undefined} min={type==='number'?0:undefined} value={fields[key]??''} onChange={e=>setFields(old=>({...old,[key]:e.target.value}))}/>{help&&<small className="hatch-field-help" id={id}>{help}</small>}</label>
 }
 function amount(key:string){return whole(fields[key]??'')}
 async function save(){
  if(!mode||busy)return
  setBusy(true);setError('')
  try{
   if(mode==='receive'&&!requestId.current)requestId.current=createRequestId()
   const base={batch_id:batch?.id}
   let payload:object={}
   if(mode==='receive')payload={request_id:requestId.current,received_date:fields.received_date,received:amount('received'),rejected:amount('rejected'),origin:fields.origin,strain:fields.strain}
   if(mode==='incubate')payload={...base,incubated:amount('incubated'),incubator:fields.incubator,incubation_date:fields.incubation_date,transfer_date:fields.transfer_date,expected_date:fields.expected_date}
   if(mode==='reading')payload={...base,day:fields.day,temperature_tenths:tenths(fields.temperature),humidity_tenths:tenths(fields.humidity),turned,notes:fields.notes}
   if(mode==='candle')payload={...base,day:fields.day,viable:amount('viable'),clear:amount('clear'),dead:amount('dead'),contaminated:amount('contaminated')}
   if(mode==='finish'){
    if(!batch)throw Error('Lot introuvable.')
    const viable=amount('viable'),nonviable=amount('nonviable')
    const unhatched=remainingEggs(batch.incubated,viable,nonviable)
    if(unhatched<0)throw Error('Le total dépasse les œufs incubés.')
    payload={...base,hatch_date:fields.hatch_date,viable,nonviable,unhatched,house_id:viable?Number(fields.house_id):0,kind:fields.kind}
   }
   const result=await flockRequest<HatchBatch>('hatch/'+mode,payload,token)
   setBatches(old=>[result,...old.filter(b=>b.id!==result.id)]);setSelected(result.id);setMode(null);notifySuccess('Opération enregistrée.')
   try{setOverview(await flockRequest<Overview>('overview'))}catch{/* operation already confirmed */}
  }catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.')}finally{setBusy(false)}
 }
 if(!overview)return <>{loading?<p role="status">Chargement…</p>:<><p role="alert" className="error">{error}</p><button className="primary" onClick={()=>void refresh()}>Réessayer</button></>}</>
 return <section className="hatch-workspace">
 <div className="daily-toolbar"><button className="small-action" disabled={busy} onClick={mode?()=>{setMode(null);setError('')}:batch?()=>{setSelected(null)}:onBack}><ArrowLeft size={18}/> {mode||batch?'Retour':'Menu'}</button>{batch&&!mode&&<span className="report-note">{shortReference(batch.reference)}</span>}</div>
 <details className="hatch-help"><summary><CircleHelp size={19}/><span>Aide · comprendre les termes</span><ChevronRight size={16} className="help-chevron"/></summary><div className="hatch-help-body"><dl>{glossary.map(([term,definition])=><div key={term}><dt>{term}</dt><dd>{definition}</dd></div>)}</dl><div className="hatch-help-example"><strong>Exemple : 100 œufs incubés</strong><p>80 poussins viables + 2 non viables + 18 œufs non éclos = 100. Le taux d’éclosion est de 82 % et le nouveau lot contient 80 poussins.</p></div></div></details>
 {error&&<p className="error" role="alert">{error}</p>}
 {mode?<section className="farm-form-panel"><h2>{titles[mode]}</h2><form className="auth-form farm-form" onSubmit={e=>{e.preventDefault();void save()}}><fieldset className="daily-fields hatch-fields" disabled={busy}>
 {mode==='receive'&&<>{field('received_date','Date de réception','date')}{field('received','Œufs reçus','number')}{field('rejected','Œufs rejetés','number')}{field('origin','Origine','text',false)}{field('strain','Souche','text',false)}</>}
 {mode==='incubate'&&<><p className="report-note">{batch?availableEggs(batch):0} œufs conformes</p>{field('incubator','Nom de la couveuse')}{field('incubated','Œufs incubés','number')}{field('incubation_date','Date de mise en incubation','date')}{field('transfer_date','Transfert prévu','date')}{field('expected_date','Éclosion prévue','date')}</>}
 {mode==='reading'&&<>{field('day','Date du relevé','date')}{field('temperature','Température (°C)')}{field('humidity','Humidité (%)')}<label className="hatch-check"><input type="checkbox" checked={turned} onChange={e=>setTurned(e.target.checked)}/> Retournement effectué</label>{field('notes','Observations','text',false)}<p className="report-note">Mesures relevées manuellement selon votre protocole.</p></>}
 {mode==='candle'&&<><p className="report-note">Le total doit correspondre aux {batch?.incubated} œufs incubés.</p>{field('day','Date du mirage','date')}{field('viable','Œufs viables','number')}{field('clear','Œufs clairs','number')}{field('dead','Embryons morts','number')}{field('contaminated','Œufs contaminés','number')}</>}
 {mode==='finish'&&<><p className="report-note">{batch?.incubated} œufs incubés</p>{field('hatch_date','Date d’éclosion','date')}{field('viable','Poussins viables','number')}{field('nonviable','Poussins non viables','number')}<div className="hatch-total hatch-result-field"><div><strong>Œufs non éclos</strong><small>Calcul automatique</small></div><output aria-label="Œufs non éclos" aria-live="polite">{remainingEggs(batch?.incubated??0,Number(fields.viable)||0,Number(fields.nonviable)||0)>=0?fmt(remainingEggs(batch?.incubated??0,Number(fields.viable)||0,Number(fields.nonviable)||0)):'—'}</output><p className="hatch-field-help">{glossary.find(([name])=>name==='Œufs non éclos')?.[1]}</p>{remainingEggs(batch?.incubated??0,Number(fields.viable)||0,Number(fields.nonviable)||0)<0&&<p className="hatch-field-warning" role="alert">Le total des poussins dépasse les œufs incubés.</p>}</div>{Number(fields.viable)>0&&<><label>Poulailler de destination<select required value={fields.house_id} onChange={e=>setFields(f=>({...f,house_id:e.target.value}))}><option value="">Choisir un poulailler</option>{overview.houses.map(h=><option key={h.id} value={h.id}>{h.name} · {h.capacity-h.occupied} places</option>)}</select></label>{!overview.houses.length&&<button type="button" className="secondary-action" onClick={onLots}>Créer un poulailler</button>}<label>Type du nouveau lot<select value={fields.kind} onChange={e=>setFields(f=>({...f,kind:e.target.value}))}>{allowed.map(k=><option key={k.id} value={k.id}>{k.label}</option>)}</select></label></>}<p className="report-note">La validation est définitive et crée automatiquement le lot de poussins viables.</p></>}
 </fieldset><button type="submit" className="primary" disabled={busy}>{busy?'Enregistrement…':mode==='finish'?'Clôturer et valider':'Enregistrer'}</button></form></section>:batch?<>
 <article className="health-card"><div className="section-head"><h2>{shortReference(batch.reference)}</h2><span className={'health-status '+(batch.status==='done'?'done':'upcoming')}>{labels[batch.status]}</span></div><p>{batch.strain||'Souche non renseignée'} · {batch.origin||'Origine non renseignée'}</p><div className="report-lines"><div><span>Œufs reçus</span><strong>{fmt(batch.received)}</strong></div><div><span>Œufs rejetés</span><strong>{fmt(batch.rejected)}</strong></div><div><span>Œufs conformes</span><strong>{fmt(availableEggs(batch))}</strong></div>{batch.incubation_date&&<><div><span>Œufs incubés</span><strong>{fmt(batch.incubated)}</strong></div><div><span>Conformes non incubés</span><strong>{fmt(availableEggs(batch)-batch.incubated)}</strong></div><div><span>Couveuse</span><strong>{batch.incubator}</strong></div><div><span>Début</span><strong>{dateLabel(batch.incubation_date)}</strong></div><div><span>Transfert prévu</span><strong>{dateLabel(batch.transfer_date)}</strong></div><div><span>Éclosion prévue</span><strong>{dateLabel(batch.expected_date)}</strong></div></>}</div>
 {batch.status==='received'&&<button className="primary" disabled={!availableEggs(batch)} onClick={()=>open('incubate')}><Egg size={19}/> Mettre en incubation</button>}</article>
 {batch.status==='incubating'&&<div className="hatch-actions"><button className="secondary-action" onClick={()=>open('reading')}><Thermometer size={18}/> Relevé du jour</button>{!batch.mirage&&<button className="secondary-action" onClick={()=>open('candle')}><Eye size={18}/> Mirage</button>}<button className="primary" onClick={()=>open('finish')}><Check size={18}/> Enregistrer l’éclosion</button></div>}
 {batch.mirage&&<article className="health-card"><h2>Mirage · {dateLabel(batch.mirage.day)}</h2><div className="report-lines">{[['Viables',batch.mirage.viable],['Clairs',batch.mirage.clear],['Morts',batch.mirage.dead],['Contaminés',batch.mirage.contaminated]].map(([k,v])=><div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div></article>}
 {batch.status==='done'&&<article className="health-card"><h2>Éclosion · {dateLabel(batch.hatch_date)}</h2><div className="metrics"><div className="metric"><Bird size={24}/><span>Poussins viables</span><strong>{fmt(batch.viable)}</strong></div><div className="metric"><Egg size={24}/><span>Taux d’éclosion</span><strong>{formatRate(batch.hatch_rate??0)}</strong></div></div><div className="report-lines"><div><span>Non viables</span><strong>{batch.nonviable}</strong></div><div><span>Non éclos</span><strong>{batch.unhatched}</strong></div><div><span>Taux de poussins viables</span><strong>{formatRate(batch.viable_rate??0)}</strong></div></div>{batch.chick_reference&&<button className="primary" onClick={onLots}><Bird size={20}/> {shortReference(batch.chick_reference)}</button>}</article>}
 {batch.readings.length>0&&<><h2><History size={17}/> Relevés</h2>{batch.readings.map(r=><article className="farm-card" key={r.day}><Thermometer size={22}/><div><strong>{dateLabel(r.day)}</strong><small>{fmt(r.temperature_tenths/10)} °C · {fmt(r.humidity_tenths/10)} %</small><small>{r.turned?'Retournement effectué':'Retournement non indiqué'}{r.notes?' · '+r.notes:''}</small></div></article>)}</>}
 </>:<>
 <div className="metrics"><article className="metric"><Egg size={25}/><span>En incubation</span><strong>{fmt(batches.filter(b=>b.status==='incubating').reduce((a,b)=>a+b.incubated,0))}</strong></article><article className="metric"><Bird size={25}/><span>Poussins viables produits</span><strong>{fmt(batches.reduce((a,b)=>a+b.viable,0))}</strong></article></div>
 <button className="primary" onClick={()=>open('receive')}><Plus size={20}/> Réception des œufs</button>
 {batches.map(b=><button className="farm-card daily-history" key={b.id} onClick={()=>{setSelected(b.id)}}><Egg size={25}/><div><strong>{shortReference(b.reference)}</strong><small>{labels[b.status]} · {fmt(b.received)} œufs</small>{b.expected_date&&b.status==='incubating'&&<small><CalendarDays size={14}/> Éclosion : {dateLabel(b.expected_date)}</small>}</div><ChevronRight size={18}/></button>)}
 {!batches.length&&<article className="empty-state"><Egg size={32}/><h2>Aucune réception</h2><p>Enregistrez vos premiers œufs à couver.</p></article>}
 </>}
 </section>
}

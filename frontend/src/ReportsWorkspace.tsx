import {shortReference,lotLabel} from './displayFormat'
import {DocumentHeader,DocumentFooter,useDocumentPreview} from './documents'
import {useEffect,useState} from 'react'
import {ArrowLeft,Printer,Download,Bird,Egg,Wheat,Activity,BarChart3} from 'lucide-react'
import {flockRequest,today} from './flocks'
import type {Overview} from './flocks'
import {periodDates} from './finance'
import type {Period} from './finance'
import {loadProductionReport,productionCsv} from './reporting'
import type {ProductionReport} from './reporting'
const fmt=(n:number)=>new Intl.NumberFormat('fr-ML',{maximumFractionDigits:3}).format(n)
const dateLabel=(s:string)=>s.split('-').reverse().join('/')
const presets=[{id:'today',label:'Aujourd’hui'},{id:'week',label:'Semaine'},{id:'month',label:'Mois'},{id:'custom',label:'Période'}] as const
export default function ReportsWorkspace({farmName,onBack}:{farmName:string;onBack:()=>void}){
 const documentPreview=useDocumentPreview()
 const [overview,setOverview]=useState<Overview|null>(null)
 const [period,setPeriod]=useState<Period>('today')
 const [dates,setDates]=useState(()=>periodDates('today',today()))
 const [lot,setLot]=useState(0)
 const [report,setReport]=useState<ProductionReport|null>(null)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [lotError,setLotError]=useState('')
 const [retry,setRetry]=useState(0)
 const [orientation,setOrientation]=useState<'portrait'|'landscape'>('portrait')
 useEffect(()=>{let active=true;flockRequest<Overview>('overview').then(r=>{if(active){setOverview(r);setLotError('')}}).catch(e=>{if(active)setLotError(e instanceof Error?e.message:'Lots indisponibles.')});return()=>{active=false}},[retry])
 useEffect(()=>{
  const c=new AbortController()
  setReport(null);setError('')
  if(!dates.start||!dates.end||dates.start>dates.end||dates.end>today()){setLoading(false);setError('Choisissez des dates valides.');return}
  setLoading(true)
  loadProductionReport(dates.start,dates.end,lot,c.signal).then(r=>{if(!c.signal.aborted)setReport(r)}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Rapport indisponible.')}).finally(()=>{if(!c.signal.aborted)setLoading(false)})
  return()=>c.abort()
 },[dates.start,dates.end,lot,retry])
 const r=report?.start===dates.start&&report?.end===dates.end&&report?.lot_id===lot?report:null
 function exportCsv(){
  if(!r)return
  const url=URL.createObjectURL(new Blob([productionCsv(r)],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download='production-'+r.start+'-'+r.end+'.csv';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return <section className="reports-workspace">
 <div className="daily-toolbar"><button className="small-action" onClick={onBack}><ArrowLeft size={18}/> Menu</button><button className="small-action" onClick={()=>setRetry(n=>n+1)}>Actualiser</button></div>
 <div className="finance-period-controls"><div className="farm-tabs" role="group" aria-label="Période">{presets.map(p=><button key={p.id} className={period===p.id?'selected':''} aria-pressed={period===p.id} onClick={()=>{setPeriod(p.id);if(p.id!=='custom')setDates(periodDates(p.id,today()))}}>{p.label}</button>)}</div>
 {period==='custom'&&<div className="auth-form farm-form finance-dates"><label>Du<input type="date" max={today()} value={dates.start} onChange={e=>setDates(d=>({...d,start:e.target.value}))}/></label><label>Au<input type="date" min={dates.start} max={today()} value={dates.end} onChange={e=>setDates(d=>({...d,end:e.target.value}))}/></label></div>}
 <label className="stock-feed-select">Lot<select value={lot} onChange={e=>setLot(Number(e.target.value))}><option value={0}>Tous les lots</option>{overview?.lots.map(l=><option key={l.id} value={l.id}>{lotLabel(l,overview?.lots??[])}</option>)}</select></label>
 {lotError&&<p className="error" role="alert">{lotError}</p>}
 <div className="finance-print-tools"><label>Format<select value={orientation} onChange={e=>setOrientation(e.target.value as 'portrait'|'landscape')}><option value="portrait">A4 portrait</option><option value="landscape">A4 paysage</option></select></label><button className="secondary-action" disabled={!r||loading} onClick={()=>documentPreview.open(orientation)}><Printer size={18}/> PDF</button><button className="secondary-action" disabled={!r||loading} onClick={exportCsv}><Download size={18}/> CSV</button></div></div>
 {error&&<p role="alert" className="error">{error}</p>}{loading&&<p role="status">Chargement du rapport…</p>}
 {r&&<article className="daily-report production-report"><DocumentHeader/><div className="report-heading"><div className="report-symbol"><BarChart3 size={24}/></div><div><h2>Rapport de production</h2><p>{farmName} · {dateLabel(r.start)} – {dateLabel(r.end)}</p><p>{lot?overview?.lots.find(x=>x.id===lot)?.name||shortReference(r.lots[0]?.reference??'Lot sélectionné'):'Tous les lots'}</p></div></div>
 <div className="finance-summary">{[{t:'Effectif fin de période',v:fmt(r.totals.closing),Icon:Bird},{t:'Œufs commercialisables',v:fmt(r.totals.saleable_eggs),Icon:Egg},{t:'Aliment consommé',v:fmt(r.totals.feed_grams/1000)+' kg',Icon:Wheat},{t:'Mortalité',v:fmt(r.totals.losses),Icon:Activity}].map(({t,v,Icon})=><article className="metric" key={t}><Icon size={20}/><span>{t}</span><strong>{v}</strong></article>)}</div>
 <section className="report-section"><h3>Évolution des effectifs</h3><div className="report-lines">{[['Effectif ouverture',r.totals.opening],['Arrivées',r.totals.arrivals],['Mortalité',r.totals.losses],['Volailles vendues',r.totals.sold],['Effectif clôture',r.totals.closing]].map(([k,v])=><div key={k}><span>{k}</span><strong>{fmt(Number(v))}</strong></div>)}</div></section>
 <section className="report-section"><h3>Production d’œufs</h3><div className="finance-chart">{[{label:'Récoltés',value:r.totals.eggs,kind:'revenue'},{label:'Commercialisables',value:r.totals.saleable_eggs,kind:'received'},{label:'Cassés',value:r.totals.broken,kind:'expenses'}].map(x=><div className="finance-chart-row" key={x.kind}><div><span>{x.label}</span><strong>{fmt(x.value)}</strong></div><div className="finance-chart-track"><span className={x.kind} style={{width:(x.value/Math.max(1,r.totals.eggs)*100)+'%'}}/></div></div>)}</div><p className="report-note">Production de la période, distincte du stock disponible.</p></section>
 <section className="report-section"><h3>Détail journalier</h3>{r.days.length?<div className="finance-day-table production-day-table"><table><thead><tr><th>Date</th><th>Œufs</th><th>Cassés</th><th>Aliment kg</th><th>Pertes</th><th>Vendus</th></tr></thead><tbody>{r.days.map(d=><tr key={d.day}><td>{dateLabel(d.day)}</td><td>{fmt(d.eggs)}</td><td>{fmt(d.broken)}</td><td>{fmt(d.feed_grams/1000)}</td><td>{fmt(d.losses)}</td><td>{fmt(d.sold)}</td></tr>)}</tbody><tfoot><tr><th>Total</th><th>{fmt(r.totals.eggs)}</th><th>{fmt(r.totals.broken)}</th><th>{fmt(r.totals.feed_grams/1000)}</th><th>{fmt(r.totals.losses)}</th><th>{fmt(r.totals.sold)}</th></tr></tfoot></table></div>:<p className="report-note">Aucune opération enregistrée pendant la période.</p>}<p className="report-note">Les jours sans saisie ne sont pas des jours à zéro confirmé.</p></section>
 <section className="report-section"><h3>Suivi par lot</h3>{r.lots.map(l=><article className="finance-lot-report" key={l.id}><strong>{overview?.lots.find(x=>x.id===l.id)?.name||shortReference(l.reference)}</strong><p className="report-note">{l.farm} · {l.house} · {l.recorded_days} journée(s) saisie(s)</p>{[['Effectif ouverture',fmt(l.opening)],['Arrivées',fmt(l.arrivals)],['Mortalité',fmt(l.losses)],['Vendus',fmt(l.sold)],['Effectif clôture',fmt(l.closing)],['Œufs commercialisables',fmt(l.eggs-l.broken)],['Aliment',fmt(l.feed_grams/1000)+' kg'],['Poids moyen des pesées',l.average_weight_grams===null?'Non renseigné':fmt(l.average_weight_grams/1000)+' kg']].map(([k,v])=><div className="finance-line" key={k}><span>{k}</span><strong>{v}</strong></div>)}</article>)}</section>
 <DocumentFooter/>
 </article>}
 </section>
}

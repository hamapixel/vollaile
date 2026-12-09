import {shortReference} from './displayFormat'
import {DocumentHeader,DocumentFooter,useDocumentPreview} from './documents'
import {useEffect,useState} from 'react'
import {Printer,BarChart3,CalendarDays} from 'lucide-react'
import {today} from './flocks'
import {money,periodDates,loadFinanceReport,expenseCategories} from './finance'
import type {FinanceReport,Period} from './finance'
const dateLabel=(s:string)=>s.split('-').reverse().join('/')
const presets=[{id:'today',label:'Aujourd’hui'},{id:'week',label:'Semaine'},{id:'month',label:'Mois'},{id:'custom',label:'Période'}] as const
export default function FinanceReportView({farmName,currentDue}:{farmName:string;currentDue:number}){
 const documentPreview=useDocumentPreview()
 const [period,setPeriod]=useState<Period>('today')
 const [dates,setDates]=useState(()=>periodDates('today',today()))
 const [report,setReport]=useState<FinanceReport|null>(null)
 const [error,setError]=useState('')
 const [loading,setLoading]=useState(true)
 const [orientation,setOrientation]=useState<'portrait'|'landscape'>('portrait')
 const [retry,setRetry]=useState(0)
 useEffect(()=>{
  const c=new AbortController()
  setReport(null);setError('')
  if(!dates.start||!dates.end||dates.start>dates.end||dates.end>today()){setError('Choisissez des dates valides.');setLoading(false);return}
  setLoading(true)
  loadFinanceReport(dates.start,dates.end,c.signal).then(r=>{if(!c.signal.aborted)setReport(r)}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Chargement impossible.')}).finally(()=>{if(!c.signal.aborted)setLoading(false)})
  return()=>c.abort()
 },[dates.start,dates.end,retry])
 const r=report?.start===dates.start&&report?.end===dates.end?report:null
 const bars=r?[{label:'Ventes',amount:r.revenue,kind:'revenue'},{label:'Encaissements',amount:r.received,kind:'received'},{label:'Dépenses',amount:r.expenses,kind:'expenses'}]:[]
 const max=Math.max(1,...bars.map(b=>b.amount))
 return <>
 <div className="finance-period-controls"><div className="farm-tabs" role="group" aria-label="Période du bilan">{presets.map(p=><button key={p.id} aria-pressed={period===p.id} className={period===p.id?'selected':''} onClick={()=>{setPeriod(p.id);if(p.id!=='custom')setDates(periodDates(p.id,today()))}}>{p.label}</button>)}</div>
 {period==='custom'&&<div className="auth-form farm-form finance-dates"><label>Du<input type="date" max={today()} value={dates.start} onChange={e=>setDates(d=>({...d,start:e.target.value}))}/></label><label>Au<input type="date" min={dates.start} max={today()} value={dates.end} onChange={e=>setDates(d=>({...d,end:e.target.value}))}/></label></div>}
 <div className="finance-print-tools"><label>Format<select value={orientation} onChange={e=>setOrientation(e.target.value as 'portrait'|'landscape')}><option value="portrait">A4 portrait</option><option value="landscape">A4 paysage</option></select></label><button className="secondary-action" disabled={!r||loading} onClick={()=>documentPreview.open(orientation)}><Printer size={18}/> Imprimer / PDF</button></div></div>
 {error&&<><p className="error" role="alert">{error}</p><button className="small-action" onClick={()=>setRetry(n=>n+1)}>Réessayer</button></>}
 {loading&&<p role="status">Chargement du bilan…</p>}
 {r&&<article className="daily-report finance-period-report"><DocumentHeader/><div className="report-heading"><div className="report-symbol"><BarChart3 size={24}/></div><div><h2>Bilan financier</h2><p>{farmName} · {dateLabel(r.start)} – {dateLabel(r.end)}</p></div></div>
 <div className="finance-summary">{[{k:'Chiffre d’affaires',v:r.revenue,c:'revenue'},{k:'Encaissements',v:r.received,c:'received'},{k:'Dépenses payées',v:r.expenses,c:'expenses'},{k:'Flux net',v:r.net,c:r.net<0?'expenses':'received'}].map(x=><article className={'metric finance-kpi '+x.c} key={x.k}><span>{x.k}</span><strong>{money(x.v)}</strong></article>)}</div>
 <section className="finance-chart"><h3>Ventes et dépenses</h3>{bars.map(b=><div className="finance-chart-row" key={b.kind}><div><span>{b.label}</span><strong>{money(b.amount)}</strong></div><div className="finance-chart-track"><span className={b.kind} style={{width:(b.amount/max*100)+'%'}}/></div></div>)}</section>
 <section className="finance-current-debt"><span>Créances actuelles (toutes périodes)</span><strong>{money(currentDue)}</strong></section>
 <p className="report-note">Flux net = encaissements − dépenses payées. Les paiements de ventes anciennes sont comptés à la date de leur réception. Ce n’est pas le bénéfice comptable.</p>
 <section className="report-section"><h3><CalendarDays size={18}/> Détail par jour</h3>{r.days.length?<div className="finance-day-table"><table><thead><tr><th>Date</th><th>Ventes</th><th>Encaissé</th><th>Dépenses</th></tr></thead><tbody>{r.days.map(d=><tr key={d.day}><td>{dateLabel(d.day)}</td><td>{money(d.revenue)}</td><td>{money(d.received)}</td><td>{money(d.expenses)}</td></tr>)}</tbody><tfoot><tr><th>Total</th><th>{money(r.revenue)}</th><th>{money(r.received)}</th><th>{money(r.expenses)}</th></tr></tfoot></table></div>:<p className="report-note">Aucune opération sur cette période.</p>}</section>
 <section className="report-section"><h3>Dépenses par catégorie</h3>{r.expense_categories.length?r.expense_categories.map(x=><div className="finance-line" key={x.category}><span>{expenseCategories.find(c=>c.id===x.category)?.label??x.category}</span><strong>{money(x.amount)}</strong></div>):<p className="report-note">Aucune dépense.</p>}</section>
 <section className="report-section"><h3>Suivi par lot</h3>{r.lots.map(l=><div className="finance-lot-report" key={l.id}><strong>{shortReference(l.reference)}</strong><div className="finance-line"><span>Ventes</span><strong>{money(l.revenue)}</strong></div><div className="finance-line"><span>Dépenses affectées</span><strong>{money(l.expenses)}</strong></div><div className="finance-line"><span>Écart enregistré</span><strong>{money(l.revenue-l.expenses)}</strong></div></div>)}{!r.lots.length&&<p className="report-note">Aucune opération affectée à un lot.</p>}<div className="finance-line"><span>Charges générales non affectées</span><strong>{money(r.general_expenses)}</strong></div><p className="report-note">Écart indicatif, hors coûts non saisis et charges générales.</p></section>
 <DocumentFooter/>
 </article>}
 </>
}

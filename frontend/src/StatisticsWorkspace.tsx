import {useEffect,useState} from 'react'
import {ArrowLeft,RefreshCw,BarChart3,Egg,Bird,Wallet,Activity} from 'lucide-react'
import {today} from './flocks'
import {money,loadFinanceReport} from './finance'
import type {FinanceReport} from './finance'
import {loadProductionReport} from './reporting'
import type {ProductionReport} from './reporting'
type Range='7'|'30'|'180'
const fmt=(n:number)=>n.toLocaleString('fr-ML')
const rangeStart=(end:string,days:number)=>{const d=new Date(end+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-days+1);return d.toISOString().slice(0,10)}
export default function StatisticsWorkspace({onBack}:{onBack:()=>void}){
 const [range,setRange]=useState<Range>('30')
 const [retry,setRetry]=useState(0)
 const [data,setData]=useState<{finance:FinanceReport;production:ProductionReport}|null>(null)
 const [error,setError]=useState('')
 const end=today(),start=rangeStart(end,Number(range))
 useEffect(()=>{const c=new AbortController();setData(null);setError('');Promise.all([loadFinanceReport(start,end,c.signal),loadProductionReport(start,end,0,c.signal)]).then(([finance,production])=>{if(!c.signal.aborted)setData({finance,production})}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Statistiques indisponibles.')});return()=>c.abort()},[start,end,retry])
 const rows=new Map<string,{sales:number;expenses:number;eggs:number;sold:number;losses:number;production:boolean}>()
 const bucket=(day:string)=>{const key=range==='180'?day.slice(0,7):day;let v=rows.get(key);if(!v){v={sales:0,expenses:0,eggs:0,sold:0,losses:0,production:false};rows.set(key,v)}return v}
 if(data){for(const d of data.finance.days){const v=bucket(d.day);v.sales+=d.revenue;v.expenses+=d.expenses}for(const d of data.production.days){const v=bucket(d.day);v.eggs+=d.eggs;v.sold+=d.sold;v.losses+=d.losses;v.production=true}}
 const entries=[...rows.entries()].sort(([a],[b])=>a.localeCompare(b))
 const maxFinance=Math.max(1,...entries.map(([,v])=>Math.max(v.sales,v.expenses)))
 const maxEggs=Math.max(1,...entries.map(([,v])=>v.eggs))
 const label=(s:string)=>s.length===7?s.slice(5)+'/'+s.slice(0,4):s.slice(8)+'/'+s.slice(5,7)
 return <section className="stats-workspace"><div className="daily-toolbar"><button className="small-action" onClick={onBack}><ArrowLeft size={18}/> Menu</button><button className="small-action" onClick={()=>setRetry(n=>n+1)}><RefreshCw size={17}/> Actualiser</button></div><div className="farm-tabs" role="group" aria-label="Période des statistiques">{(['7','30','180'] as const).map(v=><button key={v} className={range===v?'selected':''} aria-pressed={range===v} onClick={()=>{if(v!==range){setData(null);setRange(v)}}}>{v==='180'?'180 jours':v+' jours'}</button>)}</div>
 {error?<p className="error" role="alert">{error}</p>:!data?<p role="status">Chargement des statistiques…</p>:<>
 <div className="metrics">{[{title:'Chiffre d’affaires',value:money(data.finance.revenue),Icon:BarChart3},{title:'Dépenses payées',value:money(data.finance.expenses),Icon:Wallet},{title:'Encaissements',value:money(data.finance.received),Icon:Wallet},{title:'Flux net',value:money(data.finance.net),Icon:Activity},{title:'Volailles vendues',value:fmt(data.production.totals.sold),Icon:Bird},{title:'Œufs commercialisables',value:fmt(data.production.totals.saleable_eggs),Icon:Egg}].map(({title,value,Icon})=><article className="metric" key={title}><Icon size={22}/><span>{title}</span><strong>{value}</strong></article>)}</div>
 <article className="stats-panel"><h2>Ventes et dépenses</h2><p className="report-note">Chiffre d’affaires et dépenses payées · {range==='180'?'par mois':'par jour'}. Le flux net n’est pas le bénéfice comptable.</p><div className="stats-legend"><span>Ventes</span><span>Dépenses</span></div>{entries.length?entries.map(([day,v])=><div className="stats-chart-row" key={day}><small>{label(day)}</small><div><div className="stats-track"><span style={{width:v.sales/maxFinance*100+'%'}}/></div><div className="stats-track expense"><span style={{width:v.expenses/maxFinance*100+'%'}}/></div></div><div className="stats-values"><small>{money(v.sales)}</small><small>{money(v.expenses)}</small></div></div>):<p>Aucune opération sur cette période.</p>}</article>
 <article className="stats-panel"><h2>Production d’œufs</h2>{entries.some(([,v])=>v.production)?entries.filter(([,v])=>v.production).map(([day,v])=><div className="stats-chart-row" key={day}><small>{label(day)}</small><div className="stats-track"><span style={{width:v.eggs/maxEggs*100+'%'}}/></div><strong>{fmt(v.eggs)}</strong></div>):<p>Aucune activité de production enregistrée.</p>}<small className="report-note">Les jours non renseignés ne sont pas des zéros confirmés.</small></article>
 <article className="stats-panel"><h2>Effectifs</h2><div className="report-lines">{[['Arrivées',data.production.totals.arrivals],['Vendus',data.production.totals.sold],['Mortalité',data.production.totals.losses],['Effectif en fin de période',data.production.totals.closing]].map(([k,v])=><div key={k}><span>{k}</span><strong>{fmt(Number(v))}</strong></div>)}</div></article></>}</section>
}

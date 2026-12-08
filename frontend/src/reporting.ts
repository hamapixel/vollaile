import {useCallback,useEffect,useRef,useState} from 'react'
export type NoticeTarget='Vaccins'|'Stocks'|'Ventes'|'Couvoir'
export type Notice={id:string;kind:'health'|'stock'|'credit'|'hatch';severity:'urgent'|'warning'|'info';title:string;detail:string;target:NoticeTarget;day:string|null}
export type Notices={items:Notice[];count:number;urgent:number}
export type ProductionTotals={opening:number;arrivals:number;closing:number;losses:number;sold:number;eggs:number;broken:number;feed_grams:number;recorded_days:number;saleable_eggs:number}
export type ProductionLot=Omit<ProductionTotals,'saleable_eggs'>&{id:number;reference:string;kind:string;farm:string;house:string;average_weight_grams:number|null}
export type ProductionReport={start:string;end:string;lot_id:number;totals:ProductionTotals;lots:ProductionLot[];days:{day:string;eggs:number;broken:number;feed_grams:number;losses:number;sold:number}[]}
async function read<T>(path:string,signal:AbortSignal):Promise<T>{
 const r=await fetch('/api/v1/flocks/'+path,{credentials:'same-origin',cache:'no-store',signal})
 const json=await r.json().catch(()=>({detail:'Service indisponible.'}))
 if(!r.ok)throw Error(typeof json.detail==='string'?json.detail:'Chargement impossible.')
 return json as T
}
export function loadProductionReport(start:string,end:string,lot:number,signal:AbortSignal){
 return read<ProductionReport>('reports/production/?'+new URLSearchParams({start,end,lot_id:String(lot)}),signal)
}
export function useNotifications(owner:number|undefined,page:string){
 const [state,setState]=useState<{owner:number;data:Notices|null;error:string;loading:boolean}|null>(null)
 const active=useRef<AbortController|null>(null)
 const refresh=useCallback(async()=>{
  active.current?.abort()
  if(owner===undefined)return
  const c=new AbortController();active.current=c
  setState(old=>({owner,data:old?.owner===owner?old.data:null,error:'',loading:true}))
  try{const data=await read<Notices>('notifications/',c.signal);if(!c.signal.aborted)setState({owner,data,error:'',loading:false})}
  catch(e){if(!c.signal.aborted)setState(old=>({owner,data:old?.owner===owner?old.data:null,error:e instanceof Error?e.message:'Chargement impossible.',loading:false}))}
 },[owner])
 useEffect(()=>{
  if(owner===undefined){setState(null);return}
  void refresh()
  const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh()},60000)
  const focus=()=>{if(document.visibilityState==='visible')void refresh()}
  window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus)
  return()=>{active.current?.abort();window.clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus)}
 },[owner,page,refresh])
 const own=state?.owner===owner?state:null
 return {data:own?.data??null,error:own?.error??'',loading:own?.loading??false,refresh}
}
export function csvCell(value:string|number){
 let s=String(value)
 if(typeof value==='string'&&/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s
 return '"'+s.replace(/"/g,'""')+'"'
}
export function productionCsv(r:ProductionReport){
 const rows:(string|number)[][]=[['Date','Œufs récoltés','Œufs cassés','Œufs commercialisables','Aliment (kg)','Mortalité','Volailles vendues'],...r.days.map(d=>[d.day,d.eggs,d.broken,d.eggs-d.broken,String(d.feed_grams/1000).replace('.',','),d.losses,d.sold]),['Total',r.totals.eggs,r.totals.broken,r.totals.saleable_eggs,String(r.totals.feed_grams/1000).replace('.',','),r.totals.losses,r.totals.sold]]
 return '\uFEFF'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n')
}

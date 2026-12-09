export type DailyValues={eggs:number;broken:number;feed_grams:number;losses:number;weighed_count:number;weighed_grams:number;notes:string;feed_item_id:number|null}
export type DailyRecord=DailyValues & {day:string;version:number;saleable_eggs:number;average_weight_grams:number|null}
export type Day=DailyRecord & {author?:string|null;updated_at?:string|null;start_count:number;end_count:number;sold_count:number;laying_rate:number|null}
export type DayResponse={record:Day;history:DailyRecord[]}
export function kgToGrams(value:string):number|null{
  const s=value.trim().replace(',','.')
  if(!/^\d+(\.\d{1,3})?$/.test(s))return null
  const [whole,fraction='']=s.split('.')
  const g=Number(whole)*1000+Number(fraction.padEnd(3,'0'))
  return Number.isSafeInteger(g)&&g<=1e12?g:null
}
export function gramsToKg(value:number){return String(value/1000)}
export function eggCount(eggs:number,broken:number){return Math.max(0,eggs-broken)}
export async function loadDay(lot:number,day:string,signal?:AbortSignal):Promise<DayResponse>{
  const params=new URLSearchParams({lot_id:String(lot),day})
  const r=await fetch('/api/v1/flocks/daily/?'+params,{credentials:'same-origin',cache:'no-store',signal})
  const json=await r.json().catch(()=>({detail:'Service indisponible.'}))
  if(!r.ok)throw new Error(typeof json.detail==='string'?json.detail:'Impossible de charger la journée.')
  return json as DayResponse
}

export type DaySummaryRow=Day & {lot_id:number;reference:string;name?:string;kind:import('./flocks').Kind;strain:string;farm:string;house:string}
export async function loadDaySummary(day:string,signal?:AbortSignal):Promise<{day:string;rows:DaySummaryRow[]}>{const r=await fetch('/api/v1/flocks/daily/summary/?'+new URLSearchParams({day}),{credentials:'same-origin',cache:'no-store',signal});const j=await r.json().catch(()=>({detail:'Service indisponible.'}));if(!r.ok)throw Error(j.detail??'Chargement impossible.');return j}

export function addDailyAmounts(base:Pick<DailyValues,'eggs'|'broken'|'losses'|'feed_grams'>,extra:Pick<DailyValues,'eggs'|'broken'|'losses'|'feed_grams'>){
 const keys=['eggs','broken','losses','feed_grams'] as const
 if(keys.some(k=>!Number.isSafeInteger(extra[k])||extra[k]<0||!Number.isSafeInteger(base[k]+extra[k])))throw Error('Vérifiez les quantités supplémentaires.')
 if(extra.broken>extra.eggs)throw Error('Les œufs cassés supplémentaires dépassent la nouvelle récolte. Utilisez Corriger pour rectifier la casse précédente.')
 return {eggs:base.eggs+extra.eggs,broken:base.broken+extra.broken,losses:base.losses+extra.losses,feed_grams:base.feed_grams+extra.feed_grams}
}

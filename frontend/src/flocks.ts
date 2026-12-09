export type Farm={id:number;name:string;locality:string}
export type House={id:number;farm_id:number;name:string;capacity:number;occupied:number}
export type Kind='chair'|'pondeuses'|'poussins'
export type Flock={id:number;reference:string;name?:string;house_id:number;kind:Kind;strain:string;arrival_date:string;arrival_age:number;age_days:number;initial_count:number;living_count:number;origin:string;purchase_cost:number;sale_age?:number|null}
export type Overview={alerts:{low_stock:number;health_due:number;health_upcoming:number};farms:Farm[];houses:House[];lots:Flock[];living_count:number;today:{eggs:number;broken:number;feed_grams:number;losses:number;saleable_eggs:number;revenue:number}}
export const kinds=[{id:'chair',label:'Poulets de chair'},{id:'pondeuses',label:'Poules pondeuses'},{id:'poussins',label:'Poussins'}] as const
export function occupation(h:House){return h.capacity>0?Math.round(h.occupied/h.capacity*100):0}
export function today(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Bamako',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
export async function flockRequest<T>(path:string, data?:object,token?:string):Promise<T>{
  const r=await fetch('/api/v1/flocks/'+path+'/',data===undefined?{credentials:'same-origin',cache:'no-store'}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRFToken':token??''},body:JSON.stringify(data)})
  const json=await r.json().catch(()=>({detail:'Service indisponible.'}))
  if(!r.ok)throw new Error(typeof json.detail==='string'?json.detail:'Impossible de continuer.')
  return json as T
}

export function cycleStatus(l:Pick<Flock,'kind'|'age_days'|'sale_age'|'living_count'>){
 if(l.living_count===0)return 'Lot sans volailles restantes'
 if(l.kind==='poussins')return 'Revente directe ou orientation facultative'
 if(l.kind!=='chair')return ''
 if(l.sale_age==null)return 'Âge de vente non défini'
 const remaining=l.sale_age-l.age_days
 return remaining>0?'Objectif de vente dans '+remaining+' j':'Objectif d’âge atteint · vérifier le poids'
}

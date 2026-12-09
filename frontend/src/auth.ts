export const activities = [{id:'chair',label:'Poulets de chair'},{id:'pondeuses',label:'Poules pondeuses'},{id:'couvoir',label:'Couvoir'},{id:'poussins',label:'Commerce de poussins'}] as const
export type Activity = typeof activities[number]['id']
export type Subscription={plan:'trial'|'monthly'|'annual';status:'trial'|'active'|'expired'|'suspended';until:string;can_write:boolean}
export type Account = {role?:'owner'|'worker';name:string;phone:string;exploitation:{id:number;name:string;locality:string;activities:Activity[];document_settings?:Partial<import('./documents').DocumentIdentity>;subscription?:Subscription}}
export type Session = {user:Account|null;csrfToken:string}
export function normalizePhone(value:string):string|null {
  let p=value.replace(/[\s-]/g,'')
  if(p.startsWith('00223'))p='+'+p.slice(2)
  if(/^[0-9]{8}$/.test(p))p='+223'+p
  return /^\+223[0-9]{8}$/.test(p)?p:null
}
export async function authRequest<T>(path:string, data?:object, token?:string):Promise<T>{
  const response=await fetch('/api/v1/auth/'+path+'/',data===undefined?{credentials:'same-origin',cache:'no-store'}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRFToken':token??''},body:JSON.stringify(data)})
  const result=await response.json().catch(()=>({detail:'Service indisponible. Réessayez.'}))
  if(!response.ok)throw new Error(typeof result.detail==='string'?result.detail:'Une erreur est survenue.')
  return result as T
}

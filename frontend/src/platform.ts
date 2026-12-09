import {useEffect,useState} from 'react'
export type Plan={code:'monthly'|'annual';name:string;price:number|null}
export type Company={id:number;name:string;owner:string;phone:string;locality:string;activities:string[];plan:string;status:string;until:string;suspended:boolean}
export type Deposit={id:number;company:string;plan:string;amount:number;method:string;reference:string;until:string;day:string}
export type CompanyDetail={company:Company;received:number;count:number;deposits:Deposit[]}
export type PlatformData={companies:Company[];plans:Plan[];deposits:Deposit[];received:number}
export type PlatformSession={admin:string|null;csrfToken:string}
export const fmtMoney=(v:number)=>v.toLocaleString('fr-FR')+' FCFA'
export const phone='74980744'
export const email='hamaatraore@gmail.com'
export function contact(message='Bonjour, je souhaite des informations sur Aviculture Mali.'){return 'https://wa.me/223'+phone+'?text='+encodeURIComponent(message)}
export async function platform<T>(path:string,data?:object,token?:string):Promise<T>{
 const r=await fetch('/api/v1/platform/'+path+'/',data===undefined?{credentials:'same-origin',cache:'no-store'}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRFToken':token??''},body:JSON.stringify(data)})
 const json=await r.json().catch(()=>({detail:'Service indisponible.'}))
 if(!r.ok)throw Error(typeof json.detail==='string'?json.detail:'Erreur de communication.')
 return json as T
}
export function usePlans(){
 const [plans,setPlans]=useState<Plan[]>([{code:'monthly',name:'PRO Mensuel',price:null},{code:'annual',name:'PRO Annuel',price:null}])
 useEffect(()=>{let active=true;platform<{plans:Plan[]}>('plans').then(r=>{if(active)setPlans(r.plans)}).catch(()=>{});return()=>{active=false}},[])
 return plans
}
export function endDate(current:string,plan:'monthly'|'annual',today:string){
 const start=new Date((current>=today?current:today)+'T00:00:00Z')
 if(current>=today)start.setUTCDate(start.getUTCDate()+1)
 const day=start.getUTCDate()
 const d=new Date(start);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+(plan==='monthly'?1:12))
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
 d.setUTCDate(Math.min(day,last))
 d.setUTCDate(d.getUTCDate()-1)
 return d.toISOString().slice(0,10)
}

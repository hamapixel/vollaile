import type {Company,Deposit} from './platform'
const normalize=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
function matches(query:string,fields:string[]){
 const q=normalize(query)
 if(!q)return true
 const plain=fields.map(normalize).join(' ')
 const digits=q.replace(/[\s+().-]/g,'')
 return plain.includes(q)||(/^[0-9]+$/.test(digits)&&fields.some(f=>f.replace(/[\s+().-]/g,'').includes(digits)))
}
export function filterCompanies(rows:Company[],query:string,status:string,plan:string){
 return rows.filter(c=>(status==='all'||c.status===status)&&(plan==='all'||c.plan===plan)&&matches(query,[c.name,c.owner,c.phone,c.locality]))
}
export function filterDeposits(rows:Deposit[],query:string,method:string){
 return rows.filter(d=>(method==='all'||d.method===method)&&matches(query,[d.company,d.reference,d.day,d.method]))
}

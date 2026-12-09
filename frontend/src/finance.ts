export type Product='egg'|'bird'
export type Unit='unit'|'kg'|'plateau'|'carton'
export type Method='cash'|'orange'|'moov'|'wave'|'bank'
export const methods=[{id:'cash',label:'Espèces'},{id:'orange',label:'Orange Money'},{id:'moov',label:'Moov Money'},{id:'wave',label:'Wave'},{id:'bank',label:'Virement'}] as const
export const expenseCategories=[{id:'feed',label:'Alimentation'},{id:'health',label:'Santé'},{id:'transport',label:'Transport'},{id:'salary',label:'Salaires'},{id:'equipment',label:'Équipement'},{id:'birds',label:'Achat de volailles'},{id:'other',label:'Autres'}] as const
export type Sale={id:number;reference:string;lot_id:number;lot_reference:string;strain?:string;day:string;product:Product;unit:Unit;quantity:number;pack_size:number;weight_grams:number;unit_price:number;total:number;customer:string;phone:string;initial_paid:number;initial_method:string;paid:number;due:number;payments:{id:number;day:string;amount:number;method:Method}[]}
export type Expense={id:number;day:string;category:string;description:string;amount:number;method:Method;lot_id:number|null}
export type FinanceLot={id:number;reference:string;name?:string;kind:string;strain:string;initial_count:number;purchase_cost:number;sold_count:number;losses:number;living_count:number;eggs_available:number;revenue:number;recorded_expenses:number}
export type Finance={sales:Sale[];expenses:Expense[];lots:FinanceLot[];today:{revenue:number;received:number;expenses:number};totals:{revenue:number;received:number;expenses:number;due:number}}
export const money=(n:number)=>new Intl.NumberFormat('fr-ML',{maximumFractionDigits:0}).format(n)+' FCFA'
export const methodName=(v:string)=>methods.find(m=>m.id===v)?.label??'—'
export function saleTotal(unit:Unit,qty:number,price:number,grams:number){if(![qty,price,grams].every(v=>Number.isSafeInteger(v)&&v>=0))return 0;return unit==='kg'?Number((BigInt(grams)*BigInt(price)+500n)/1000n):qty*price}
export function saleLabel(s:Sale){return (s.product==='egg'?'Œufs':'Volailles')+(s.strain?' · '+s.strain:'')+' · '+s.quantity+(s.unit==='kg'?' tête(s) / '+s.weight_grams/1000+' kg':s.unit==='unit'?' unité(s)':' '+s.unit+'(s) de '+s.pack_size)}

export type FinanceReport={start:string;end:string;revenue:number;received:number;expenses:number;net:number;general_expenses:number;days:{day:string;revenue:number;received:number;expenses:number}[];lots:{id:number;reference:string;revenue:number;expenses:number}[];expense_categories:{category:string;amount:number}[]}
export type Period='today'|'week'|'month'|'custom'
export function paymentStatus(s:Pick<Sale,'paid'|'due'>){return s.due===0?'paid':s.paid===0?'credit':'partial'}
export const paymentLabels={paid:'Payé',credit:'À crédit',partial:'Partiel'} as const
export function periodDates(period:Exclude<Period,'custom'>,day:string){
 const d=new Date(day+'T00:00:00Z')
 if(period==='week')d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
 if(period==='month')d.setUTCDate(1)
 return {start:d.toISOString().slice(0,10),end:day}
}
export async function loadFinanceReport(start:string,end:string,signal?:AbortSignal):Promise<FinanceReport>{
 const r=await fetch('/api/v1/flocks/finance/report/?'+new URLSearchParams({start,end}),{credentials:'same-origin',cache:'no-store',signal})
 const result=await r.json().catch(()=>({detail:'Service indisponible.'}))
 if(!r.ok)throw Error(typeof result.detail==='string'?result.detail:'Impossible de charger le bilan.')
 return result as FinanceReport
}

export function groupChicks(lots:FinanceLot[]){
 const groups=new Map<string,{strain:string;available:number;received:number;sold:number;losses:number;revenue:number;lots:FinanceLot[]}>()
 for(const l of lots){if(l.kind!=='poussins')continue;const strain=l.strain.trim()||'Souche non renseignée';const key=strain.toLocaleLowerCase('fr');const group=groups.get(key)??{strain,available:0,received:0,sold:0,losses:0,revenue:0,lots:[]};group.available+=l.living_count;group.received+=l.initial_count;group.sold+=l.sold_count;group.losses+=l.losses;group.revenue+=l.revenue;group.lots.push(l);groups.set(key,group)}
 return [...groups.values()].sort((a,b)=>a.strain.localeCompare(b.strain,'fr'))
}

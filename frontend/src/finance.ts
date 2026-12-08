export type Product='egg'|'bird'
export type Unit='unit'|'kg'|'plateau'|'carton'
export type Method='cash'|'orange'|'moov'|'wave'|'bank'
export const methods=[{id:'cash',label:'Espèces'},{id:'orange',label:'Orange Money'},{id:'moov',label:'Moov Money'},{id:'wave',label:'Wave'},{id:'bank',label:'Virement'}] as const
export const expenseCategories=[{id:'feed',label:'Alimentation'},{id:'health',label:'Santé'},{id:'transport',label:'Transport'},{id:'salary',label:'Salaires'},{id:'equipment',label:'Équipement'},{id:'birds',label:'Achat de volailles'},{id:'other',label:'Autres'}] as const
export type Sale={id:number;reference:string;lot_id:number;lot_reference:string;day:string;product:Product;unit:Unit;quantity:number;pack_size:number;weight_grams:number;unit_price:number;total:number;customer:string;phone:string;initial_paid:number;initial_method:string;paid:number;due:number;payments:{id:number;day:string;amount:number;method:Method}[]}
export type Expense={id:number;day:string;category:string;description:string;amount:number;method:Method;lot_id:number|null}
export type FinanceLot={id:number;reference:string;kind:string;living_count:number;eggs_available:number;revenue:number;recorded_expenses:number}
export type Finance={sales:Sale[];expenses:Expense[];lots:FinanceLot[];today:{revenue:number;received:number;expenses:number};totals:{revenue:number;received:number;expenses:number;due:number}}
export const money=(n:number)=>new Intl.NumberFormat('fr-ML',{maximumFractionDigits:0}).format(n)+' FCFA'
export const methodName=(v:string)=>methods.find(m=>m.id===v)?.label??'—'
export function saleTotal(unit:Unit,qty:number,price:number,grams:number){if(![qty,price,grams].every(v=>Number.isSafeInteger(v)&&v>=0))return 0;return unit==='kg'?Number((BigInt(grams)*BigInt(price)+500n)/1000n):qty*price}
export function saleLabel(s:Sale){return (s.product==='egg'?'Œufs':'Volailles')+' · '+s.quantity+(s.unit==='kg'?' tête(s) / '+s.weight_grams/1000+' kg':s.unit==='unit'?' unité(s)':' '+s.unit+'(s) de '+s.pack_size)}

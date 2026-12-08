export type Category='feed'|'vaccine'|'medicine'|'other'
export type Item={id:number;name:string;category:Category;balance:number;threshold:number}
export type Stock={items:Item[];eggs_produced:number;eggs_available:number;movements:{id:number;item:string;category:Category;delta:number;source:string;notes:string;created_at:string}[]}
export type Task={id:number;lot_id:number;lot_reference:string;title:string;due_date:string;completed_date:string|null;status:'done'|'late'|'today'|'upcoming';notes:string;item_id:number|null;quantity:number}
export const categories=[{id:'feed',label:'Aliments'},{id:'vaccine',label:'Vaccins'},{id:'medicine',label:'Médicaments'},{id:'other',label:'Autres'}] as const
export function displayQuantity(n:number,category:Category){return new Intl.NumberFormat('fr-ML',{maximumFractionDigits:3}).format(category==='feed'?n/1000:n)+(category==='feed'?' kg':' unités')}
export function lowStock(item:Item){return item.balance<=item.threshold}

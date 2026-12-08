export type Reading={day:string;temperature_tenths:number;humidity_tenths:number;turned:boolean;notes:string}
export type Mirage={day:string;viable:number;clear:number;dead:number;contaminated:number}
export type HatchBatch={id:number;reference:string;received_date:string;origin:string;strain:string;received:number;rejected:number;incubator:string;incubated:number;incubation_date:string|null;transfer_date:string|null;expected_date:string|null;mirage:Mirage|null;hatch_date:string|null;viable:number;nonviable:number;unhatched:number;chick_reference:string|null;status:'received'|'incubating'|'done';hatch_rate:number|null;viable_rate:number|null;readings:Reading[]}
export function whole(value:string):number{
 if(!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value)))throw Error('Vérifiez les quantités.')
 return Number(value)
}
export function tenths(value:string):number{
 const v=value.trim().replace(',','.')
 if(!/^-?\d+(\.\d)?$/.test(v))throw Error('Utilisez au maximum une décimale.')
 const n=Math.round(Number(v)*10)
 if(!Number.isSafeInteger(n))throw Error('Mesure invalide.')
 return n
}
export function availableEggs(b:Pick<HatchBatch,'received'|'rejected'>){return b.received-b.rejected}
export function remainingEggs(total:number,...counts:number[]){return total-counts.reduce((a,b)=>a+b,0)}

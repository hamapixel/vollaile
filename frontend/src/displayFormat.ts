/** Display only: the stored reference and all API identifiers remain unchanged. */
export function shortReference(reference:string):string{
 return reference.replace(/^([A-Z]+(?:-[A-Z]+)*-\d{4}-)0+(?=\d)/,'$1')
}
type NamedLot={name?:string;reference:string;id:number}
export function lotLabel(lot:NamedLot,all:readonly NamedLot[]):string{
 const name=lot.name?.trim()
 if(!name)return shortReference(lot.reference)
 return all.some(other=>other.id!==lot.id&&other.name?.trim().toLocaleLowerCase('fr')===name.toLocaleLowerCase('fr'))?name+' · '+shortReference(lot.reference):name
}
export function formatRate(value:number):string{
 if(!Number.isFinite(value))return '—'
 if(value>0&&value<0.01)return '< 0,01 %'
 return new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(value)+' %'
}

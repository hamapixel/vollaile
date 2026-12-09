import {DocumentHeader,DocumentFooter,useDocumentPreview} from './documents'
import {Bird,Egg,Wheat,Activity,Scale,FileText,Printer,Pencil} from 'lucide-react'
import type {Day} from './production'
import type {Flock,Overview} from './flocks'
import {kinds} from './flocks'
const fmt=(n:number)=>new Intl.NumberFormat('fr-ML',{maximumFractionDigits:3}).format(n)
const dateLabel=(s:string)=>s.split('-').reverse().join('/')
export default function DailyReport({record:r,lot,overview,feedName,onEdit,readOnly=false}:{record:Day;lot:Omit<Flock,'purchase_cost'|'origin'>;overview:Pick<Overview,'farms'|'houses'>;feedName?:string;onEdit:()=>void;readOnly?:boolean}){
 const documentPreview=useDocumentPreview()
 const house=overview.houses.find(h=>h.id===lot.house_id)
 const farm=overview.farms.find(f=>f.id===house?.farm_id)
 const mortality=r.start_count?fmt(r.losses/r.start_count*100)+' %':'—'
 const rows=[['Effectif début de journée',fmt(r.start_count)],['Mortalité du jour',fmt(r.losses)],['Taux de mortalité',mortality],['Volailles vendues',fmt(r.sold_count)],['Effectif fin de journée',fmt(r.end_count)]]
 const production=[['Œufs récoltés',fmt(r.eggs)],['Œufs cassés',fmt(r.broken)],['Œufs commercialisables',fmt(r.saleable_eggs)],['Taux de ponte',r.laying_rate===null?'—':fmt(r.laying_rate)+' %']]
 function lines(values:string[][]){return <dl className="report-lines">{values.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
 return <article className="daily-report"><DocumentHeader/>
 <div className="report-heading"><div className="report-symbol"><FileText size={24}/></div><div><h2>Rapport journalier</h2><p>{dateLabel(r.day)} · {lot.reference}</p></div><span className="report-status">Enregistré</span></div>
 <dl className="report-identity"><div><dt>Ferme</dt><dd>{farm?.name??'—'}</dd></div><div><dt>Poulailler</dt><dd>{house?.name??'—'}</dd></div><div><dt>Type de lot</dt><dd>{kinds.find(k=>k.id===lot.kind)?.label}</dd></div><div><dt>Souche</dt><dd>{lot.strain||'Non renseignée'}</dd></div></dl>
 <section className="report-section"><h3><Bird size={20}/> Effectifs et mortalité</h3>{lines(rows)}</section>
 {lot.kind==='pondeuses'&&<section className="report-section"><h3><Egg size={20}/> Production d’œufs</h3>{lines(production)}<p className="report-note">Taux : œufs récoltés / effectif en début de journée.</p></section>}
 <section className="report-section"><h3><Wheat size={20}/> Alimentation</h3>{lines([['Aliment consommé',fmt(r.feed_grams/1000)+' kg'],['Produit',feedName??'Hors stock / non affecté']])}</section>
 <section className="report-section"><h3><Scale size={20}/> Pesée</h3>{r.weighed_count?lines([['Volailles pesées',fmt(r.weighed_count)],['Poids total',fmt(r.weighed_grams/1000)+' kg'],['Poids moyen',r.average_weight_grams===null?'—':fmt(r.average_weight_grams/1000)+' kg']]):<p className="report-note">Aucune pesée enregistrée.</p>}</section>
 <section className="report-section"><h3><Activity size={20}/> Observations</h3><p className="report-observations">{r.notes||'Aucune observation.'}</p></section>
 <p className="report-note">Version de la saisie : {r.version}{r.author?' · Dernière saisie par '+r.author:' · Auteur non renseigné'}</p>
 <DocumentFooter/>
 <div className="report-actions"><button className="secondary-action" disabled={readOnly} onClick={onEdit}><Pencil size={18}/> Modifier</button><button className="primary" onClick={()=>documentPreview.open('portrait')}><Printer size={18}/> Imprimer / PDF</button></div>
 </article>
}

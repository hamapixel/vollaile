import {useState} from 'react'
import './payment.css'
import {MessageCircle,Mail,Phone,Plus,Minus} from 'lucide-react'
import {contact,email,phone,fmtMoney,usePlans} from './platform'
export function SupportLinks(){return <div className="support-links"><a href={contact()} target="_blank" rel="noopener noreferrer"><MessageCircle size={18}/> WhatsApp · +223 {phone}</a><a href={'mailto:'+email}><Mail size={18}/> {email}</a><a href={'tel:+223'+phone}><Phone size={18}/> Appeler le support</a></div>}
export function PaymentContact({company='',initial='monthly'}:{company?:string;initial?:'monthly'|'annual'}){
 const [plan,setPlan]=useState<'monthly'|'annual'>(initial)
 const [open,setOpen]=useState(false)
 const plans=usePlans();const price=plans.find(p=>p.code===plan)?.price
 return <div className="payment-contact"><button type="button" className="secondary-action" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>Payer / Renouveler {open?<Minus size={17}/>:<Plus size={17}/>}</button>{open&&<div className="payment-instructions"><label>Formule<select value={plan} onChange={e=>setPlan(e.target.value as typeof plan)}><option value="monthly">PRO Mensuel</option><option value="annual">PRO Annuel</option></select></label><strong>{price==null?'Tarif à confirmer':fmtMoney(price)}</strong><p>1. Contactez le support pour confirmer votre formule et les coordonnées du dépôt.</p><p>2. Effectuez le dépôt convenu et transmettez sa référence au support.</p><p>3. Après vérification, l’administrateur crée votre compte si nécessaire et active votre abonnement.</p><a className="payment-whatsapp" href={contact('Bonjour, je souhaite '+(company?'renouveler '+company:'souscrire à Aviculture Mali')+' — formule '+(plan==='monthly'?'PRO Mensuel':'PRO Annuel')+'. Merci de confirmer les modalités du dépôt.')} target="_blank" rel="noopener noreferrer"><MessageCircle size={19}/> Contacter sur WhatsApp</a><a href={'mailto:'+email}>Contacter par e-mail</a><small>Aucun débit automatique. Ne communiquez jamais votre code PIN.</small></div>}</div>
}

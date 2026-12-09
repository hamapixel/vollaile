import {createRequestId} from './requestId'
import {shortReference,lotLabel} from './displayFormat'
import {notifySuccess} from './successAlert'
import {DocumentHeader,DocumentFooter,useDocumentPreview} from './documents'
import {useEffect,useState,useRef} from 'react'
import {ShoppingCart,Wallet,Plus,ArrowLeft,Receipt,Printer,Banknote,ChevronRight,Search} from 'lucide-react'
import {flockRequest} from './flocks'
import {kgToGrams} from './production'
import FinanceReportView from './FinanceReportView'
import {methods,expenseCategories,money,methodName,saleTotal,saleLabel,paymentStatus,paymentLabels,groupChicks} from './finance'
import type {Finance,Sale,Product,Unit,Method,Expense} from './finance'
type Tab='sales'|'chicks'|'debts'|'expenses'|'summary'
type Form='sale'|'payment'|'expense'
const dateLabel=(s:string)=>s.split('-').reverse().join('/')
export default function FinanceWorkspace({token,farmName,commerceOnly=false}:{token:string;farmName:string;commerceOnly?:boolean}){
 const documentPreview=useDocumentPreview()
 const [data,setData]=useState<Finance|null>(null)
 const [tab,setTab]=useState<Tab>(commerceOnly?'chicks':'sales')
 const [form,setForm]=useState<Form|null>(null)
 const [selected,setSelected]=useState<Sale|null>(null)
 const [selectedExpense,setSelectedExpense]=useState<Expense|null>(null)
 const [statusFilter,setStatusFilter]=useState('all')
 const [fields,setFields]=useState<Record<string,string>>({})
 const [product,setProduct]=useState<Product>('egg')
 const [unit,setUnit]=useState<Unit>('unit')
 const [payment,setPayment]=useState('full')
 const [method,setMethod]=useState<Method>('cash')
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const [loading,setLoading]=useState(true)
 const [query,setQuery]=useState('')
 const key=useRef('')
 const refreshId=useRef(0)
 async function refresh(){
  const id=++refreshId.current
  setLoading(true)
  try{const f=await flockRequest<Finance>('finance');if(id===refreshId.current)setData(f)}catch(e){if(id===refreshId.current)setError(e instanceof Error?e.message:'Chargement impossible.')}finally{if(id===refreshId.current)setLoading(false)}
 }
 useEffect(()=>{void refresh();return()=>{refreshId.current++}},[])
 const lot=data?.lots.find(l=>String(l.id)===fields.lot)
 const quantity=Number(fields.qty)||0
 const price=Number(fields.price)||0
 const grams=kgToGrams(fields.weight??'')??0
 const total=saleTotal(unit,quantity,price,grams)
 const physical=quantity*(unit==='carton'||unit==='plateau'?Number(fields.pack)||0:1)
 const available=lot?(product==='egg'?lot.eggs_available:lot.living_count):0
 const chickLots=(data?.lots??[]).filter(l=>l.kind==='poussins')
 const chickGroups=groupChicks(chickLots)
 const shownChicks=chickGroups.filter(x=>x.strain.toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')))
 const paid=payment==='full'?total:payment==='credit'?0:Number(fields.paid)||0
 function change(k:string,v:string){setFields(old=>({...old,[k]:v}))}
 function open(mode:Form,s?:Sale,chickId?:number){
  setError('');setForm(mode);setSelected(s??null);key.current='';setUnit('unit');setPayment('full');setMethod('cash')
  const first=data?.lots.find(l=>l.kind==='pondeuses'&&l.eggs_available>0)
  const firstBird=data?.lots.find(l=>l.living_count>0)
  setProduct(chickId?'bird':first?'egg':'bird')
  setFields({lot:mode==='expense'?'0':String(chickId??(first??firstBird)?.id??''),qty:'',price:'',pack:'30',weight:'',paid:'',customer:'',phone:'',amount:s?String(s.due):'',category:'feed',description:''})
 }
 function field(k:string,label:string,numeric=false,required=true){
  return <label>{label}<input required={required} type="text" inputMode={numeric?'numeric':undefined} value={fields[k]??''} onChange={e=>change(k,e.target.value)}/></label>
 }
 function positive(k:string,allowZero=false){
  const raw=fields[k]??''
  if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw))||(!allowZero&&Number(raw)<=0))throw Error('Vérifiez les montants et quantités.')
  return Number(raw)
 }
 async function submit(){
  if(!form||busy)return
  setBusy(true);setError('')
  try{
   if(!key.current)key.current=createRequestId()
   if(form==='sale'){
    if(!lot)throw Error('Choisissez un lot.')
    const weight=unit==='kg'?kgToGrams(fields.weight):0
    if(weight===null||(unit==='kg'&&!weight))throw Error('Poids total invalide.')
    const qty=positive('qty'),price=positive('price')
    const pack=unit==='plateau'||unit==='carton'?positive('pack'):1
    const amount=saleTotal(unit,qty,price,weight)
    if(product==='bird'&&unit==='carton'&&(lot.kind!=='poussins'||!lot.strain.trim()))throw Error('Choisissez un lot de poussins avec une souche renseignée.')
    const initial_paid=payment==='full'?amount:payment==='credit'?0:positive('paid')
    if(!Number.isSafeInteger(amount)||amount<=0||initial_paid>amount)throw Error('Montant de vente ou encaissement invalide.')
    const s=await flockRequest<Sale>('finance/sales',{request_id:key.current,lot_id:lot.id,product,unit,quantity:qty,unit_price:price,pack_size:pack,weight_grams:weight,initial_paid,initial_method:initial_paid?method:'',customer:fields.customer,phone:fields.phone},token)
    setSelected(s);setData(old=>old?{...old,sales:[s,...old.sales.filter(x=>x.id!==s.id)]}:old);setTab('sales')
   }else if(form==='payment'&&selected){
    const updated=await flockRequest<Sale>('finance/payments',{request_id:key.current,sale_id:selected.id,amount:positive('amount'),method},token)
    setSelected(updated);setData(old=>old?{...old,sales:old.sales.map(x=>x.id===updated.id?updated:x)}:old)
   }else if(form==='expense'){
    const expense=await flockRequest<Expense>('finance/expenses',{request_id:key.current,lot_id:Number(fields.lot),category:fields.category,description:fields.description,amount:positive('amount'),method},token)
    setSelectedExpense(expense)
    setTab('expenses')
   }
   setForm(null);notifySuccess(form==='sale'?'Vente enregistrée.':form==='payment'?'Versement enregistré.':'Dépense enregistrée.');await refresh()
  }catch(e){setError(e instanceof Error?e.message:'Impossible de continuer.')}finally{setBusy(false)}
 }
 if(!data)return <>{loading?<p role="status">Chargement…</p>:<><p className="error" role="alert">{error}</p><button className="primary" onClick={()=>void refresh()}>Réessayer</button></>}</>
 const listed=data.sales.filter(s=>(tab!=='debts'||s.due>0)&&(statusFilter==='all'||paymentStatus(s)===statusFilter)&&(s.reference+' '+shortReference(s.reference)+' '+s.customer+' '+s.phone+' '+(s.strain??'')).toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')))
 const payMethods=<label>Mode de paiement<select value={method} onChange={e=>setMethod(e.target.value as Method)}>{methods.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
 return <section className="finance-workspace">
 {error&&<><p className="error" role="alert">{error}</p>{!form&&<button className="small-action" onClick={()=>{setError('');void refresh()}}>Actualiser les données</button>}</>}{loading&&<p className="report-note" role="status">Actualisation…</p>}
 {selectedExpense&&!form?<><div className="daily-toolbar"><button className="small-action" onClick={()=>{setSelectedExpense(null)}}><ArrowLeft size={18}/> Retour</button></div><article className="daily-report compact-document"><DocumentHeader/><div className="report-heading"><div className="report-symbol"><Banknote size={24}/></div><div><h2>Détail de la dépense</h2><p>{dateLabel(selectedExpense.day)}</p></div></div><h3>{farmName}</h3><div className="report-lines">{[['Motif',selectedExpense.description],['Catégorie',expenseCategories.find(c=>c.id===selectedExpense.category)?.label??selectedExpense.category],['Mode de paiement',methodName(selectedExpense.method)],['Lot',data.lots.find(l=>l.id===selectedExpense.lot_id)?.name||shortReference(data.lots.find(l=>l.id===selectedExpense.lot_id)?.reference??'Exploitation entière')],['Montant payé',money(selectedExpense.amount)]].map(([k,v])=><div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div><DocumentFooter/><div className="report-actions"><button className="primary" onClick={()=>documentPreview.open('a5')}><Printer size={18}/> Aperçu / Impression</button></div></article></>:form?<><div className="daily-toolbar"><button className="small-action" disabled={busy} onClick={()=>{setForm(null);setError('')}}><ArrowLeft size={18}/> Retour</button></div><section className="farm-form-panel"><h2>{form==='sale'?'Nouvelle vente':form==='payment'?'Encaisser un versement':'Nouvelle dépense'}</h2><form className="auth-form farm-form" onSubmit={e=>{e.preventDefault();void submit()}}><fieldset className="daily-fields hatch-fields" disabled={busy}>
 {form==='sale'&&<>
 <label>Produit<select value={product} onChange={e=>{const p=e.target.value as Product;setProduct(p);setUnit('unit');change('lot',String(data.lots.find(l=>p==='egg'?l.kind==='pondeuses'&&l.eggs_available>0:l.living_count>0)?.id??''))}}><option value="egg">Œufs</option><option value="bird">Volailles / poussins</option></select></label>
 <label>Lot<select required value={fields.lot} onChange={e=>{setUnit('unit');change('lot',e.target.value)}}><option value="">Choisir un lot</option>{data.lots.filter(l=>product==='egg'?l.kind==='pondeuses':true).map(l=><option key={l.id} value={l.id}>{lotLabel(l,data.lots)}</option>)}</select></label>
 <label>Unité de vente<select value={unit} onChange={e=>{const u=e.target.value as Unit;setUnit(u);change('pack',u==='carton'?(product==='bird'?'':'360'):'30')}}><option value="unit">Unité</option>{product==='egg'?<><option value="plateau">Plateau</option><option value="carton">Carton</option></>:<><option value="kg">Kilogramme</option>{lot?.kind==='poussins'&&lot.strain.trim()&&<option value="carton">Carton</option>}</>}</select></label>
 {field('qty',unit==='carton'?'Nombre de cartons':unit==='plateau'?'Nombre de plateaux':product==='bird'?'Nombre de volailles':'Nombre d’œufs',true)}
 {(unit==='plateau'||unit==='carton')&&<>{field('pack',(product==='bird'?'Poussins':'Œufs')+' par '+unit,true)}</>}
 {lot&&<div className="cycle-note" role="status">Stock disponible : <strong>{available.toLocaleString('fr-ML')}</strong> {product==='egg'?'œufs':'volailles'}<br/>Quantité vendue : <strong>{physical.toLocaleString('fr-ML')}</strong><br/>{physical>available?<strong className="error">Stock insuffisant</strong>:<>Restant après vente : <strong>{(available-physical).toLocaleString('fr-ML')}</strong></>}</div>}
 {unit==='kg'&&<label>Poids total réel (kg)<input required inputMode="decimal" value={fields.weight} onChange={e=>change('weight',e.target.value)}/><small className="report-note">Poids de toutes les volailles vendues.</small></label>}
 {field('price','Prix par '+(unit==='kg'?'kg':unit==='unit'?'unité':unit)+' (FCFA)',true)}
 <div className="finance-total"><span>Montant total</span><strong>{money(total)}</strong></div>
 <label>Encaissement<select value={payment} onChange={e=>setPayment(e.target.value)}><option value="full">Tout payé</option><option value="partial">Paiement partiel</option><option value="credit">À crédit</option></select></label>
 {payment==='partial'&&field('paid','Montant reçu (FCFA)',true)}
 {payment!=='credit'&&payMethods}
 {field('customer',payment==='full'?'Client (facultatif)':'Nom du client',false,payment!=='full')}
 {field('phone','Téléphone (facultatif)',false,false)}
 <div className="finance-totals"><span>Encaissé <strong>{money(paid)}</strong></span><span>Reste à payer <strong>{money(Math.max(0,total-paid))}</strong></span></div>
 </>}
 {form==='payment'&&<><p className="report-note">{selected?shortReference(selected.reference):''} · {selected?.customer}</p><div className="finance-total"><span>Reste à payer</span><strong>{money(selected?.due??0)}</strong></div>{field('amount','Montant versé (FCFA)',true)}{payMethods}</>}
 {form==='expense'&&<><label>Catégorie<select value={fields.category} onChange={e=>change('category',e.target.value)}>{expenseCategories.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>{field('description','Motif de la dépense')}{field('amount','Montant payé (FCFA)',true)}{payMethods}<label>Lot concerné (facultatif)<select value={fields.lot} onChange={e=>change('lot',e.target.value)}><option value="0">Exploitation entière</option>{data.lots.map(l=><option key={l.id} value={l.id}>{lotLabel(l,data.lots)}</option>)}</select></label><p className="report-note">Enregistrez uniquement les dépenses réellement payées, une seule fois.</p></>}
 </fieldset><button className="primary" disabled={busy} type="submit">{busy?'Enregistrement…':'Valider'}</button></form></section></>:selected?<>
 <div className="daily-toolbar"><button className="small-action" onClick={()=>{setSelected(null)}}><ArrowLeft size={18}/> Retour</button></div>
 <article className="daily-report compact-document sale-receipt"><DocumentHeader/><div className="report-heading"><div><h2>Reçu de vente</h2><p>{shortReference(selected.reference)} · {dateLabel(selected.day)}</p></div><span className={'payment-status '+paymentStatus(selected)}>{paymentLabels[paymentStatus(selected)]}</span></div><div className="receipt-client"><div><small>Client</small><strong>{selected.customer||'Client comptant'}</strong>{selected.phone&&<span>{selected.phone}</span>}</div><div><small>Lot</small><strong>{shortReference(selected.lot_reference)}</strong></div></div><table className="receipt-items"><thead><tr><th>Article / quantité</th><th>Prix</th><th>Montant</th></tr></thead><tbody><tr><td>{saleLabel(selected)}</td><td>{money(selected.unit_price)}<small> / {selected.unit==='kg'?'kg':selected.unit==='carton'?'carton':selected.unit==='plateau'?'plateau':'unité'}</small></td><td>{money(selected.total)}</td></tr></tbody></table><div className="receipt-totals"><div className="receipt-grand-total"><span>Total</span><strong>{money(selected.total)}</strong></div><div><span>Encaissé</span><strong>{money(selected.paid)}</strong></div><div><span>Reste à payer</span><strong>{money(selected.due)}</strong></div></div>
 <h3>Encaissements</h3>{selected.initial_paid>0&&<p>{dateLabel(selected.day)} · {methodName(selected.initial_method)} · {money(selected.initial_paid)}</p>}{selected.payments.map(p=><p key={p.id}>{dateLabel(p.day)} · {methodName(p.method)} · {money(p.amount)}</p>)}
 <DocumentFooter/><div className="report-actions">{selected.due>0&&<button className="secondary-action" onClick={()=>open('payment',selected)}><Wallet size={18}/> Encaisser</button>}<button className="primary" onClick={()=>documentPreview.open('a5')}><Printer size={18}/> Aperçu / Impression</button></div></article></>:<>
 <div className="farm-tabs">{([{id:'sales',label:'Ventes'},{id:'chicks',label:'Poussins'},{id:'debts',label:'Crédits'},{id:'expenses',label:'Dépenses'},{id:'summary',label:'Bilan'}] as const).map(t=><button key={t.id} className={tab===t.id?'selected':''} aria-pressed={tab===t.id} onClick={()=>{setTab(t.id);setQuery('');setError('');setStatusFilter('all');void refresh()}}>{t.label}</button>)}</div>
 {tab==='chicks'?<><div className="metrics"><article className="metric"><span>Poussins disponibles</span><strong>{chickLots.reduce((n,l)=>n+l.living_count,0).toLocaleString('fr-ML')}</strong></article><article className="metric"><span>Vendus (lots actuels)</span><strong>{chickLots.reduce((n,l)=>n+l.sold_count,0).toLocaleString('fr-ML')}</strong></article></div><label className="farm-search"><Search size={18}/><input placeholder="Rechercher une race / souche…" aria-label="Rechercher une souche" value={query} onChange={e=>setQuery(e.target.value)}/></label><p className="report-note">Stock réel par lot · une unité = un poussin. Les arrivages s’enregistrent dans Lots.</p>{shownChicks.map(group=><article key={group.strain} className="chick-stock-card"><div className="section-head"><h2>{group.strain}</h2><strong>{group.available.toLocaleString('fr-ML')} disponibles</strong></div><div className="chick-stock-summary"><span>Reçus <b>{group.received}</b></span><span>Vendus <b>{group.sold}</b></span><span>Pertes <b>{group.losses}</b></span></div><small>Ventes enregistrées : {money(group.revenue)}</small>{group.lots.map(l=><div className="chick-stock-row" key={l.id}><div><strong>{l.name||shortReference(l.reference)}</strong><small>{l.living_count} disponibles</small></div><button className="secondary-action" disabled={!l.living_count} onClick={()=>open('sale',undefined,l.id)}>Vendre</button></div>)}</article>)}{!shownChicks.length&&<article className="empty-state"><h2>Aucun lot de poussins</h2><p>Enregistrez un arrivage dans Lots ou modifiez votre recherche.</p></article>}</>:tab==='summary'?<FinanceReportView farmName={farmName} currentDue={data.totals.due}/>:tab==='expenses'?<>
 <div className="finance-summary"><article className="metric"><Banknote size={24}/><span>Dépenses du jour</span><strong>{money(data.today.expenses)}</strong></article><article className="metric"><Banknote size={24}/><span>Total depuis le début</span><strong>{money(data.totals.expenses)}</strong></article></div>
 <button className="primary" onClick={()=>open('expense')}><Plus size={20}/> Nouvelle dépense</button>
 <label className="farm-search"><Search size={18}/><input placeholder="Rechercher une dépense…" aria-label="Rechercher une dépense" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 {data.expenses.filter(x=>(x.description+' '+(expenseCategories.find(c=>c.id===x.category)?.label??'')).toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr'))).map(x=><button className="farm-card daily-history" key={x.id} onClick={()=>{setSelectedExpense(x)}}><Banknote size={22}/><div><strong>{x.description}</strong><small>{dateLabel(x.day)} · {expenseCategories.find(c=>c.id===x.category)?.label} · {methodName(x.method)}</small></div><strong>{money(x.amount)}</strong><ChevronRight size={16}/></button>)}
 {query&&!data.expenses.some(x=>(x.description+' '+(expenseCategories.find(c=>c.id===x.category)?.label??'')).toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')))&&<p className="report-note">Aucun résultat.</p>}
 {!data.expenses.length&&<article className="empty-state"><Banknote size={30}/><h2>Aucune dépense</h2></article>}
 </>:<>
 <div className="finance-summary"><article className="metric"><ShoppingCart size={24}/><span>Ventes du jour</span><strong>{money(data.today.revenue)}</strong></article><article className="metric"><Wallet size={24}/><span>Reste à encaisser</span><strong>{money(data.totals.due)}</strong></article></div>
 {tab==='sales'&&<button className="primary" disabled={!data.lots.length} onClick={()=>open('sale')}><Plus size={20}/> Nouvelle vente</button>}
 <label className="farm-search"><Search size={18}/><input placeholder="Client, référence ou souche…" aria-label="Rechercher une vente" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <div className="finance-filters" role="group" aria-label="Statut de paiement">{(tab==='debts'?['all','partial','credit']:['all','paid','partial','credit']).map(status=><button type="button" key={status} aria-pressed={statusFilter===status} className={statusFilter===status?'selected':''} onClick={()=>setStatusFilter(status)}>{status==='all'?'Tous':paymentLabels[status as keyof typeof paymentLabels]}</button>)}</div>
 {listed.map(s=><article className="sale-list-card" key={s.id}><button className="sale-list-detail" onClick={()=>{setSelected(s)}}><Receipt size={22}/><div className="sale-list-info"><strong>{shortReference(s.reference)}</strong><small>{s.customer||'Client comptant'} · {dateLabel(s.day)}</small><small>{saleLabel(s)}</small></div><div className="sale-list-amount"><strong>{money(s.total)}</strong><span className={'payment-status '+paymentStatus(s)}>{paymentLabels[paymentStatus(s)]}</span></div><ChevronRight size={16}/></button>{s.due>0&&<div className="sale-list-footer"><span>Reste à payer <strong>{money(s.due)}</strong></span><button className="secondary-action" onClick={()=>open('payment',s)}><Wallet size={16}/> Encaisser</button></div>}</article>)}
 {!listed.length&&<article className="empty-state"><Receipt size={30}/><h2>Aucune vente {tab==='debts'?'à crédit':''}</h2></article>}
 </>}
 </>}
 </section>
}

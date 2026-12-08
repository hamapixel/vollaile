import {useEffect,useState,useRef} from 'react'
import {ShoppingCart,Wallet,Plus,ArrowLeft,Receipt,Printer,Banknote,ChevronRight,Search} from 'lucide-react'
import {flockRequest} from './flocks'
import {kgToGrams} from './production'
import {methods,expenseCategories,money,methodName,saleTotal,saleLabel} from './finance'
import type {Finance,Sale,Product,Unit,Method} from './finance'
type Tab='sales'|'debts'|'expenses'|'summary'
type Form='sale'|'payment'|'expense'
const dateLabel=(s:string)=>s.split('-').reverse().join('/')
export default function FinanceWorkspace({token,farmName}:{token:string;farmName:string}){
 const [data,setData]=useState<Finance|null>(null)
 const [tab,setTab]=useState<Tab>('sales')
 const [form,setForm]=useState<Form|null>(null)
 const [selected,setSelected]=useState<Sale|null>(null)
 const [fields,setFields]=useState<Record<string,string>>({})
 const [product,setProduct]=useState<Product>('egg')
 const [unit,setUnit]=useState<Unit>('unit')
 const [payment,setPayment]=useState('full')
 const [method,setMethod]=useState<Method>('cash')
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [busy,setBusy]=useState(false)
 const [loading,setLoading]=useState(true)
 const [query,setQuery]=useState('')
 const key=useRef('')
 async function refresh(){
  setLoading(true)
  try{const f=await flockRequest<Finance>('finance');setData(f)}catch(e){setError(e instanceof Error?e.message:'Chargement impossible.')}finally{setLoading(false)}
 }
 useEffect(()=>{void refresh()},[])
 const lot=data?.lots.find(l=>String(l.id)===fields.lot)
 const quantity=Number(fields.qty)||0
 const price=Number(fields.price)||0
 const grams=kgToGrams(fields.weight??'')??0
 const total=saleTotal(unit,quantity,price,grams)
 const paid=payment==='full'?total:payment==='credit'?0:Number(fields.paid)||0
 function change(k:string,v:string){setFields(old=>({...old,[k]:v}))}
 function open(mode:Form,s?:Sale){
  setError('');setNotice('');setForm(mode);setSelected(s??null);key.current=crypto.randomUUID();setUnit('unit');setPayment('full');setMethod('cash')
  const first=data?.lots.find(l=>l.kind==='pondeuses'&&l.eggs_available>0)
  const firstBird=data?.lots.find(l=>l.living_count>0)
  setProduct(first?'egg':'bird')
  setFields({lot:mode==='expense'?'0':String((first??firstBird)?.id??''),qty:'',price:'',pack:'30',weight:'',paid:'',customer:'',phone:'',amount:s?String(s.due):'',category:'feed',description:''})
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
   if(form==='sale'){
    if(!lot)throw Error('Choisissez un lot.')
    const weight=unit==='kg'?kgToGrams(fields.weight):0
    if(weight===null||(unit==='kg'&&!weight))throw Error('Poids total invalide.')
    const qty=positive('qty'),price=positive('price')
    const pack=unit==='plateau'||unit==='carton'?positive('pack'):1
    const amount=saleTotal(unit,qty,price,weight)
    const initial_paid=payment==='full'?amount:payment==='credit'?0:positive('paid')
    if(!Number.isSafeInteger(amount)||amount<=0||initial_paid>amount)throw Error('Montant de vente ou encaissement invalide.')
    const s=await flockRequest<Sale>('finance/sales',{request_id:key.current,lot_id:lot.id,product,unit,quantity:qty,unit_price:price,pack_size:pack,weight_grams:weight,initial_paid,initial_method:initial_paid?method:'',customer:fields.customer,phone:fields.phone},token)
    setSelected(s);setTab('sales')
   }else if(form==='payment'&&selected){
    setSelected(await flockRequest<Sale>('finance/payments',{request_id:key.current,sale_id:selected.id,amount:positive('amount'),method},token))
   }else if(form==='expense'){
    await flockRequest('finance/expenses',{request_id:key.current,lot_id:Number(fields.lot),category:fields.category,description:fields.description,amount:positive('amount'),method},token)
    setTab('expenses')
   }
   setForm(null);setNotice('Opération enregistrée.');await refresh()
  }catch(e){setError(e instanceof Error?e.message:'Impossible de continuer.')}finally{setBusy(false)}
 }
 if(!data)return <>{loading?<p role="status">Chargement…</p>:<><p className="error" role="alert">{error}</p><button className="primary" onClick={()=>void refresh()}>Réessayer</button></>}</>
 const listed=data.sales.filter(s=>(tab!=='debts'||s.due>0)&&(s.reference+' '+s.customer+' '+s.phone).toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')))
 const payMethods=<label>Mode de paiement<select value={method} onChange={e=>setMethod(e.target.value as Method)}>{methods.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
 return <section className="finance-workspace">
 {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success" role="status">{notice}</p>}
 {form?<><div className="daily-toolbar"><button className="small-action" disabled={busy} onClick={()=>{setForm(null);setError('')}}><ArrowLeft size={18}/> Retour</button></div><section className="farm-form-panel"><h2>{form==='sale'?'Nouvelle vente':form==='payment'?'Encaisser un versement':'Nouvelle dépense'}</h2><form className="auth-form farm-form" onSubmit={e=>{e.preventDefault();void submit()}}><fieldset className="daily-fields hatch-fields" disabled={busy}>
 {form==='sale'&&<>
 <label>Produit<select value={product} onChange={e=>{const p=e.target.value as Product;setProduct(p);setUnit('unit');change('lot',String(data.lots.find(l=>p==='egg'?l.kind==='pondeuses'&&l.eggs_available>0:l.living_count>0)?.id??''))}}><option value="egg">Œufs</option><option value="bird">Volailles / poussins</option></select></label>
 <label>Lot<select required value={fields.lot} onChange={e=>change('lot',e.target.value)}><option value="">Choisir un lot</option>{data.lots.filter(l=>product==='egg'?l.kind==='pondeuses':true).map(l=><option key={l.id} value={l.id}>{l.reference} · {product==='egg'?l.eggs_available+' œufs':l.living_count+' vivants'}</option>)}</select></label>
 <label>Unité de vente<select value={unit} onChange={e=>{const u=e.target.value as Unit;setUnit(u);change('pack',u==='carton'?'360':'30')}}><option value="unit">Unité</option>{product==='egg'?<><option value="plateau">Plateau</option><option value="carton">Carton</option></>:<option value="kg">Kilogramme</option>}</select></label>
 {field('qty',product==='bird'?'Nombre de volailles':unit==='unit'?'Nombre d’œufs':'Nombre de '+(unit==='plateau'?'plateaux':'cartons'),true)}
 {(unit==='plateau'||unit==='carton')&&<>{field('pack','Œufs par '+unit,true)}<p className="report-note">Total : {quantity*(Number(fields.pack)||0)} œufs</p></>}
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
 {form==='payment'&&<><p className="report-note">{selected?.reference} · {selected?.customer}</p><div className="finance-total"><span>Reste à payer</span><strong>{money(selected?.due??0)}</strong></div>{field('amount','Montant versé (FCFA)',true)}{payMethods}</>}
 {form==='expense'&&<><label>Catégorie<select value={fields.category} onChange={e=>change('category',e.target.value)}>{expenseCategories.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>{field('description','Motif de la dépense')}{field('amount','Montant payé (FCFA)',true)}{payMethods}<label>Lot concerné (facultatif)<select value={fields.lot} onChange={e=>change('lot',e.target.value)}><option value="0">Exploitation entière</option>{data.lots.map(l=><option key={l.id} value={l.id}>{l.reference}</option>)}</select></label><p className="report-note">Enregistrez uniquement les dépenses réellement payées, une seule fois.</p></>}
 </fieldset><button className="primary" disabled={busy} type="submit">{busy?'Enregistrement…':'Valider'}</button></form></section></>:selected?<>
 <div className="daily-toolbar"><button className="small-action" onClick={()=>{setSelected(null);setNotice('')}}><ArrowLeft size={18}/> Retour</button></div>
 <article className="daily-report"><div className="report-heading"><div className="report-symbol"><Receipt size={24}/></div><div><h2>Reçu de vente</h2><p>{selected.reference} · {dateLabel(selected.day)}</p></div></div><h3>{farmName}</h3><div className="report-lines">{[['Client',selected.customer||'Client comptant'],['Téléphone',selected.phone||'—'],['Lot',selected.lot_reference],['Produit',saleLabel(selected)],['Prix unitaire',money(selected.unit_price)],['Total',money(selected.total)],['Encaissé',money(selected.paid)],['Reste à payer',money(selected.due)]].map(([k,v])=><div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>
 <h3>Encaissements</h3>{selected.initial_paid>0&&<p>{dateLabel(selected.day)} · {methodName(selected.initial_method)} · {money(selected.initial_paid)}</p>}{selected.payments.map(p=><p key={p.id}>{dateLabel(p.day)} · {methodName(p.method)} · {money(p.amount)}</p>)}
 <div className="report-actions">{selected.due>0&&<button className="secondary-action" onClick={()=>open('payment',selected)}><Wallet size={18}/> Encaisser</button>}<button className="primary" onClick={()=>window.print()}><Printer size={18}/> Imprimer / PDF</button></div></article></>:<>
 <div className="farm-tabs">{([{id:'sales',label:'Ventes'},{id:'debts',label:'Crédits'},{id:'expenses',label:'Dépenses'},{id:'summary',label:'Bilan'}] as const).map(t=><button key={t.id} className={tab===t.id?'selected':''} aria-pressed={tab===t.id} onClick={()=>{setTab(t.id);setQuery('');setNotice('')}}>{t.label}</button>)}</div>
 {tab==='summary'?<><h2>Aujourd’hui</h2><div className="finance-summary">{[['Chiffre d’affaires',data.today.revenue],['Encaissements',data.today.received],['Dépenses payées',data.today.expenses],['Flux net',data.today.received-data.today.expenses]].map(([k,v])=><div className="metric" key={k}><span>{k}</span><strong>{money(Number(v))}</strong></div>)}</div><h2>Depuis le début</h2><div className="finance-summary">{[['Chiffre d’affaires',data.totals.revenue],['Encaissements',data.totals.received],['Dépenses payées',data.totals.expenses],['Créances',data.totals.due],['Flux net',data.totals.received-data.totals.expenses]].map(([k,v])=><div className="metric" key={k}><span>{k}</span><strong>{money(Number(v))}</strong></div>)}</div><p className="report-note">Flux net = encaissements − dépenses payées. Ce n’est pas le bénéfice comptable ni le solde de caisse.</p><h2>Suivi par lot</h2>{data.lots.map(l=><article className="health-card" key={l.id}><h3>{l.reference}</h3><div className="report-lines"><div><span>Ventes</span><strong>{money(l.revenue)}</strong></div><div><span>Dépenses affectées</span><strong>{money(l.recorded_expenses)}</strong></div><div><span>Écart enregistré</span><strong>{money(l.revenue-l.recorded_expenses)}</strong></div></div></article>)}<p className="report-note">Écart indicatif, hors charges non affectées au lot et coûts non saisis.</p></>:tab==='expenses'?<>
 <button className="primary" onClick={()=>open('expense')}><Plus size={20}/> Nouvelle dépense</button>
 {data.expenses.map(x=><article className="farm-card" key={x.id}><Banknote size={22}/><div><strong>{x.description}</strong><small>{dateLabel(x.day)} · {expenseCategories.find(c=>c.id===x.category)?.label} · {methodName(x.method)}</small></div><strong>{money(x.amount)}</strong></article>)}
 {!data.expenses.length&&<article className="empty-state"><Banknote size={30}/><h2>Aucune dépense</h2></article>}
 </>:<>
 <div className="finance-summary"><article className="metric"><ShoppingCart size={24}/><span>Ventes du jour</span><strong>{money(data.today.revenue)}</strong></article><article className="metric"><Wallet size={24}/><span>Reste à encaisser</span><strong>{money(data.totals.due)}</strong></article></div>
 {tab==='sales'&&<button className="primary" disabled={!data.lots.length} onClick={()=>open('sale')}><Plus size={20}/> Nouvelle vente</button>}
 <label className="farm-search"><Search size={18}/><input placeholder="Client ou référence…" aria-label="Rechercher une vente" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 {listed.map(s=><button className="farm-card daily-history" key={s.id} onClick={()=>{setSelected(s);setNotice('')}}><Receipt size={22}/><div><strong>{s.reference}</strong><small>{s.customer||'Client comptant'} · {dateLabel(s.day)}</small><small>{saleLabel(s)} · {s.due?'Reste '+money(s.due):'Payé'}</small></div><strong>{money(s.total)}</strong><ChevronRight size={16}/></button>)}
 {!listed.length&&<article className="empty-state"><Receipt size={30}/><h2>Aucune vente {tab==='debts'?'à crédit':''}</h2></article>}
 </>}
 </>}
 </section>
}

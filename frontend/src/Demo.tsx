import { useState } from 'react'
import { ArrowLeft, Bell, Bird, CalendarDays, Check, ChevronRight, CircleX, Egg, House, Layers, Minus, Moon, Package, Plus, Save, ShoppingCart, Sun, Syringe, Wheat } from 'lucide-react'
import { initialDaily, saleableEggs, validateDaily } from './daily'
import type { Daily } from './daily'
type Page = 'Accueil' | 'Lots' | 'Saisie' | 'Vaccins' | 'Ventes'
const nav = [{ name:'Accueil', Icon:House }, { name:'Lots', Icon:Layers }, { name:'Vaccins', Icon:Syringe }, { name:'Ventes', Icon:ShoppingCart }] as const
const fields = [{ key:'eggs', label:'Œufs récoltés', Icon:Egg }, { key:'broken', label:'Dont œufs cassés', Icon:Egg }, { key:'feed', label:'Aliment (kg)', Icon:Wheat }, { key:'losses', label:'Pertes', Icon:CircleX }] as const
const money = (n:number) => new Intl.NumberFormat('fr-ML').format(n) + ' FCFA'
export default function Demo(){
  const [page,setPage] = useState<Page>('Accueil')
  const [daily,setDaily] = useState<Daily>(initialDaily)
  const [saved,setSaved] = useState<Daily>(initialDaily)
  const [done,setDone] = useState(false)
  const [dark,setDark] = useState(false)
  const [message,setMessage] = useState('')
  const [error,setError] = useState('')
  function go(p:Page){ setPage(p); setError(''); setMessage(''); if(p==='Saisie') setDaily(saved) }
  function change(key:keyof Daily,value:number){setDaily(d=>({...d,[key]:Math.max(0,value)}));setError('')}
  function save(){const issue=validateDaily(daily,100);if(issue){setError(issue);return} setSaved({...daily});go('Accueil');setMessage('Journée enregistrée dans la démonstration.')}
  const cards=[{label:'Poules vivantes',value:100-saved.losses,Icon:Bird},{label:'Œufs du jour',value:saved.eggs,Icon:Egg},{label:'Stock',value:(saleableEggs(saved)-60>=0?saleableEggs(saved)-60:0)+' œufs',Icon:Package},{label:'Ventes',value:money(6000),Icon:ShoppingCart}]
  return <div className={'app '+(dark?'dark':'')}>
    <header className="hero">
      <div className="top"><div className="brand"><Bird size={40}/><div><strong>Aviculture</strong><small>🇲🇱 Mali</small></div></div><div className="tools"><button aria-label={dark?'Mode clair':'Mode sombre'} onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}</button><button aria-label="Alertes sanitaires" onClick={()=>go('Vaccins')}><Bell/></button></div></div>
      {page==='Saisie'&&<button className="back" onClick={()=>go('Accueil')}><ArrowLeft size={22}/> Retour</button>}
      <h1>{page==='Accueil'?'Aujourd’hui':page==='Saisie'?'Saisie du jour':page}</h1>
      <div className="scope">{page==='Accueil'?<House/>:<Layers/>}<span>{page==='Accueil'?'Poulailler 1':'Lot Pondeuses 01'}</span></div>
    </header>
    <main>
      <p className="demo">Mode démonstration · données fictives, non sauvegardées</p>
      {message&&<p className="success" role="status">{message}</p>}
      {page==='Accueil'&&<>
        <div className="metrics">{cards.map(({label,value,Icon})=><article key={label} className="metric"><Icon size={30}/><span>{label}</span><strong>{value}</strong></article>)}</div>
        <button className="primary" onClick={()=>go('Saisie')}><Plus/> Saisir la journée</button>
        {!done&&<button className="alert" onClick={()=>go('Vaccins')}><Syringe/><span><strong>Vaccin à venir</strong><small>Lot Pondeuses 01 · 12 décembre</small></span><ChevronRight/></button>}
      </>}
      {page==='Saisie'&&<form onSubmit={e=>{e.preventDefault();save()}}>
        {fields.map(({key,label,Icon})=><div className="field" key={key}><label htmlFor={key}><Icon size={27}/>{label}</label><div className="stepper"><button type="button" aria-label={'Diminuer '+label} onClick={()=>change(key,daily[key]-1)}><Minus size={19}/></button><input id={key} type="number" min="0" step={key==='feed'?'0.01':'1'} value={daily[key]} required onChange={e=>change(key,e.currentTarget.valueAsNumber||0)}/><button type="button" aria-label={'Augmenter '+label} onClick={()=>change(key,daily[key]+1)}><Plus size={19}/></button></div></div>)}
        {error&&<p role="alert" className="error">{error}</p>}
        <button className="primary" type="submit"><Save/> Enregistrer</button>
      </form>}
      {page==='Vaccins'&&<><article className="vaccine"><Syringe size={34}/><span className="status">{done?'Réalisé':'À faire'}</span><h2>Vaccination du lot</h2><p><CalendarDays size={20}/> Date prévue · 12 décembre</p>{!done&&<button className="primary" onClick={()=>{setDone(true);setMessage('Vaccination marquée comme réalisée dans la démonstration.')}}><Check/> Marquer comme réalisé</button>}</article><h2>Historique</h2><article className="history"><Syringe/><div><strong>Vaccination (exemple)</strong><small>15 novembre</small></div><span className="status">Réalisé</span></article></>}
      {page==='Lots'&&<article className="history"><Bird size={32}/><div><h2>Lot Pondeuses 01</h2><small>{100-saved.losses} poules vivantes · Poulailler 1</small></div></article>}
      {page==='Ventes'&&<article className="metric"><ShoppingCart size={30}/><span>Exemple de ventes du jour</span><strong>{money(6000)}</strong><p>La caisse et les factures seront disponibles dans une phase métier ultérieure.</p></article>}
    </main>
    <nav aria-label="Navigation principale">{nav.map(({name,Icon})=><button key={name} aria-current={page===name?'page':undefined} className={page===name?'active':''} onClick={()=>go(name)}><Icon size={25}/><span>{name}</span></button>)}</nav>
  </div>
}

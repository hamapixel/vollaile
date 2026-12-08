import {useEffect,useState} from 'react'
import {Bird,House,Layers,Syringe,ShoppingCart,Moon,Sun,LogOut,Eye,EyeOff,ArrowLeft,UserRound,Plus,Check} from 'lucide-react'
import {activities,authRequest,normalizePhone} from './auth'
import type {Account,Activity,Session} from './auth'
import Demo from './Demo'
type Page='Accueil'|'Lots'|'Vaccins'|'Ventes'|'Profil'
const nav=[{name:'Accueil',Icon:House},{name:'Lots',Icon:Layers},{name:'Vaccins',Icon:Syringe},{name:'Ventes',Icon:ShoppingCart},{name:'Profil',Icon:UserRound}] as const
export default function App(){
  const [session,setSession]=useState<Session|null>(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [dark,setDark]=useState(()=>localStorage.getItem('aviculture-theme')==='dark')
  const [demo,setDemo]=useState(false)
  const [register,setRegister]=useState(false)
  const [busy,setBusy]=useState(false)
  const [show,setShow]=useState(false)
  const [phone,setPhone]=useState('')
  const [password,setPassword]=useState('')
  const [name,setName]=useState('')
  const [farm,setFarm]=useState('')
  const [locality,setLocality]=useState('')
  const [selected,setSelected]=useState<Activity[]>([])
  const [page,setPage]=useState<Page>('Accueil')
  async function refresh(){
    setLoading(true);setError('')
    try{setSession(await authRequest<Session>('session'))}catch(e){setError(e instanceof Error?e.message:'Connexion impossible.')}finally{setLoading(false)}
  }
  useEffect(()=>{void refresh()},[])
  useEffect(()=>{localStorage.setItem('aviculture-theme',dark?'dark':'light')},[dark])
  function toggleActivity(a:Activity){setSelected(old=>old.includes(a)?old.filter(v=>v!==a):[...old,a])}
  async function submit(){
    if(busy||!session)return
    setError('')
    const normalized=normalizePhone(phone)
    if(!normalized){setError('Saisissez un numéro malien de 8 chiffres.');return}
    if(register&&!selected.length){setError('Choisissez au moins une activité.');return}
    setBusy(true)
    try{
      const next=await authRequest<Session>(register?'register':'login',register?{name,farm,locality,activities:selected,phone:normalized,password}:{phone:normalized,password},session.csrfToken)
      setSession(next);setPassword('');setPage('Accueil')
    }catch(e){setError(e instanceof Error?e.message:'Impossible de continuer.')}finally{setBusy(false)}
  }
  async function signOut(){
    if(!session||busy)return
    setBusy(true);setError('')
    try{setSession(await authRequest<Session>('logout',{},session.csrfToken));setPage('Accueil');setRegister(false);setPassword('')}catch(e){setError(e instanceof Error?e.message:'Déconnexion impossible.')}finally{setBusy(false)}
  }
  if(demo)return <><div className="demo-return"><button onClick={()=>setDemo(false)}><ArrowLeft size={18}/> Quitter la démonstration</button></div><Demo/></>
  const user=session?.user
  return <div className={'app '+(dark?'dark':'')+(user?'':' auth-app')}>
    <header className="hero"><div className="top"><div className="brand"><Bird size={40}/><div><strong>Aviculture</strong><small>🇲🇱 Mali</small></div></div><div className="tools"><button aria-label={dark?'Mode clair':'Mode sombre'} onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}</button></div></div>
      <h1>{user?(page==='Accueil'?'Aujourd’hui':page):register?'Créer mon exploitation':'Bienvenue !'}</h1>
      {user?<div className="scope"><House/><span>{user.exploitation.name}</span></div>:<p className="auth-subtitle">Votre élevage, simplement.</p>}
    </header>
    <main className={user?'':'auth-main'}>
      {error&&<p role="alert" className="error">{error}</p>}
      {loading?<p role="status">Connexion au service…</p>:!session?<button className="primary" onClick={refresh}>Réessayer</button>:user?<Workspace user={user} page={page} signOut={signOut} busy={busy}/>:<>
      <form className="auth-form" onSubmit={e=>{e.preventDefault();void submit()}}>
        {register&&<><label>Nom et prénom<input required maxLength={150} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>Nom de l’exploitation<input required maxLength={150} value={farm} onChange={e=>setFarm(e.target.value)}/></label><label>Localité (facultatif)<input maxLength={100} value={locality} onChange={e=>setLocality(e.target.value)}/></label></>}
        <label>Téléphone<div className="phone-input"><span>+223</span><input required type="tel" inputMode="tel" autoComplete="tel-national" placeholder="70 12 34 56" maxLength={24} value={phone} onChange={e=>setPhone(e.target.value)}/></div></label>
        <label>Mot de passe<div className="password-input"><input required type={show?'text':'password'} autoComplete={register?'new-password':'current-password'} minLength={register?10:undefined} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" aria-label={show?'Masquer le mot de passe':'Afficher le mot de passe'} onClick={()=>setShow(!show)}>{show?<EyeOff/>:<Eye/>}</button></div></label>
        {register&&<fieldset><legend>Votre activité</legend>{activities.map(a=><label key={a.id} className={'activity '+(selected.includes(a.id)?'selected':'')}><input type="checkbox" checked={selected.includes(a.id)} onChange={()=>toggleActivity(a.id)}/><span>{a.label}</span>{selected.includes(a.id)&&<Check size={18}/>}</label>)}</fieldset>}
        <button className="primary" disabled={busy} type="submit">{busy?'Veuillez patienter…':register?'Créer mon compte':'Se connecter'}</button>
      </form>
      <button className="text-button" disabled={busy} onClick={()=>{setRegister(!register);setError('');setPassword('')}}>{register?'Déjà un compte ? Se connecter':'Nouveau ? Créer mon exploitation'}</button>
      <button className="text-button muted" onClick={()=>setDemo(true)}>Découvrir la démonstration</button>
      </>}
    </main>
    {user&&<nav aria-label="Navigation principale">{nav.map(({name,Icon})=><button key={name} className={page===name?'active':''} aria-current={page===name?'page':undefined} onClick={()=>{setPage(name);setError('')}}><Icon size={24}/><span>{name}</span></button>)}</nav>}
  </div>
}
function Workspace({user,page,signOut,busy}:{user:Account;page:Page;signOut:()=>Promise<void>;busy:boolean}){
  if(page==='Profil')return <article className="metric"><UserRound size={32}/><h2>{user.name}</h2><span>{user.phone}</span><p>{user.exploitation.name}{user.exploitation.locality?' · '+user.exploitation.locality:''}</p><p>{activities.filter(a=>user.exploitation.activities.includes(a.id)).map(a=>a.label).join(' · ')}</p><button className="primary" disabled={busy} onClick={()=>void signOut()}><LogOut/> Se déconnecter</button></article>
  if(page==='Accueil')return <><h2>Bonjour, {user.name}</h2><div className="metrics">{[{label:'Volailles',Icon:Bird},{label:'Production',Icon:Layers},{label:'Vaccins',Icon:Syringe},{label:'Ventes',Icon:ShoppingCart}].map(({label,Icon})=><article key={label} className="metric"><Icon size={30}/><span>{label}</span><strong>—</strong></article>)}</div><article className="empty-state"><Plus size={32}/><h2>Votre exploitation est prête</h2><p>Votre compte est créé. La gestion de vos poulaillers et de vos lots sera activée dans la prochaine phase.</p></article></>
  return <article className="empty-state"><Layers size={34}/><h2>{page}</h2><p>Ce module métier n’est pas encore disponible. Aucune donnée fictive n’est ajoutée à votre exploitation.</p></article>
}

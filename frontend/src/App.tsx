import {useEffect,useState,lazy,Suspense} from 'react'
import {CalendarDays,Bird,House,Layers,Syringe,ShoppingCart,Moon,Sun,LogOut,Eye,EyeOff,UserRound,Plus,Check,ArrowRight,LockKeyhole,ClipboardList,Menu,Package,Egg,Bell,ChartNoAxesCombined,Settings,ShieldCheck} from 'lucide-react'


import LoadingScreen from './LoadingScreen'




import {DocumentProvider,PreviewToolbar,useDocumentPreview} from './documents'

import {InstallPanel} from './InstallCenter'



import {useNotifications} from './reporting'
import {activities,authRequest,normalizePhone} from './auth'
import type {Account,Activity,Session} from './auth'
const PasswordSettings=lazy(()=>import('./PasswordSettings'))
const FarmWorkspace=lazy(()=>import('./FarmWorkspace'))
const WorkersWorkspace=lazy(()=>import('./WorkersWorkspace'))
const DailyWorkspace=lazy(()=>import('./DailyWorkspace'))
const InventoryWorkspace=lazy(()=>import('./InventoryWorkspace'))
const HatchWorkspace=lazy(()=>import('./HatchWorkspace'))
const FinanceWorkspace=lazy(()=>import('./FinanceWorkspace'))
const DocumentSettings=lazy(()=>import('./DocumentSettings'))
const ReportsWorkspace=lazy(()=>import('./ReportsWorkspace'))
const StatisticsWorkspace=lazy(()=>import('./StatisticsWorkspace'))
const NotificationsWorkspace=lazy(()=>import('./NotificationsWorkspace'))
const SubscriptionPanel=lazy(()=>import('./CommercialWorkspace').then(m=>({default:m.SubscriptionPanel})))
type Page='Accueil'|'Lots'|'Saisie'|'Vaccins'|'Ventes'|'Profil'|'Stocks'|'Plus'|'Couvoir'|'Rapports'|'Statistiques'|'Notifications'|'Paramètres'|'Abonnement'|'Équipe'|'Historique'
const nav=[{name:'Accueil',Icon:House},{name:'Lots',Icon:Layers},{name:'Saisie',Icon:ClipboardList},{name:'Ventes',Icon:ShoppingCart},{name:'Plus',Icon:Menu}] as const
export default function App(){return <DocumentProvider><Application/></DocumentProvider>}
function Application(){
  const preview=useDocumentPreview()
  const [session,setSession]=useState<Session|null>(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [dark,setDark]=useState(()=>localStorage.getItem('aviculture-theme')==='dark')
  const [register,setRegister]=useState(()=>new URLSearchParams(window.location.search).get('inscription')==='1')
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
  const user=session?.user
  useEffect(()=>{preview.setIdentity(user??null)},[user])
  const worker=user?.role==='worker'
  const alerts=useNotifications(worker?undefined:user?.exploitation.id,page)
  if(loading)return <LoadingScreen full dark={dark} label="Connexion au service…"/>
  if(worker&&user&&session)return <div className={'app '+(dark?'dark':'')+(preview.orientation?' document-preview-open':'')}>
    {preview.orientation&&<PreviewToolbar/>}<header className="hero workspace-hero"><div className="top"><div className="brand"><Bird size={32}/><div><strong>Aviculture</strong><small>Espace fermier</small></div></div><div className="tools"><button aria-label={dark?'Mode clair':'Mode sombre'} onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}</button></div></div><div className="workspace-heading"><h1>{page==='Profil'?'Profil':page==='Historique'?'Historique':'Ma journée'}</h1><div className="scope"><House size={16}/><span>{user.exploitation.name}</span></div></div></header>
    <main><Suspense fallback={<LoadingScreen dark={dark} label="Chargement du module…"/>}>{error&&<p role="alert" className="error">{error}</p>}{user.exploitation.subscription&&!user.exploitation.subscription.can_write&&<p className="cycle-note">Abonnement expiré : consultation uniquement.</p>}{page==='Profil'?<article className="metric profile-panel"><UserRound size={30}/><h2>{user.name}</h2><span>{user.phone}</span><p>Fermier · {user.exploitation.name}</p><PasswordSettings token={session.csrfToken} onSaved={setSession}/><InstallPanel/><button className="primary" disabled={busy} onClick={()=>void signOut()}><LogOut size={18}/> Se déconnecter</button></article>:<DailyWorkspace key={user.exploitation.id+':'+(page==='Historique'?'history':'today')} workerName={user.name} historyMode={page==='Historique'} token={session.csrfToken} onLots={()=>setPage('Profil')} onBack={()=>setPage('Profil')} worker readOnly={user.exploitation.subscription?.can_write===false} activities={user.exploitation.activities}/>}</Suspense></main>
    <nav aria-label="Navigation fermier"><button className={page!=='Profil'&&page!=='Historique'?'active':''} onClick={()=>setPage('Saisie')}><House size={24}/><span>Aujourd’hui</span></button><button className={page==='Historique'?'active':''} onClick={()=>setPage('Historique')}><CalendarDays size={24}/><span>Historique</span></button><button className={page==='Profil'?'active':''} onClick={()=>setPage('Profil')}><UserRound size={24}/><span>Profil</span></button></nav></div>
  return <div className={'app '+(dark?'dark':'')+(user?'':' auth-app')+(preview.orientation?' document-preview-open':'')}>
    {preview.orientation&&<PreviewToolbar/>}
    <header className={user?"hero workspace-hero":"hero auth-hero"}><div className="top"><div className="brand">{user?.exploitation.document_settings?.logo?<img className="company-app-logo" src={user.exploitation.document_settings.logo} alt="Logo de l’exploitation"/>:<Bird size={40}/>}<div><strong>Aviculture</strong><small className="brand-country"><span className="mali-flag" aria-hidden="true"/> Mali</small></div></div><div className="tools">{user&&<button className="notification-bell" aria-label={alerts.data?`Notifications : ${alerts.data.count} alertes actives`:"Notifications"} onClick={()=>{setPage("Notifications");void alerts.refresh()}}><Bell/>{!!alerts.data?.count&&<span className="notification-count">{alerts.data.count>99?"99+":alerts.data.count}</span>}</button>}<button aria-label={dark?'Mode clair':'Mode sombre'} onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}</button></div></div>
      {user?<div className="workspace-heading"><h1>{page==='Accueil'?'Aujourd’hui':page==='Saisie'?'Saisie du jour':page}</h1><div className="scope" title={user.exploitation.name}><House size={16} aria-hidden="true"/><span>{user.exploitation.name}</span></div></div>:<div className="auth-story"><p>Votre élevage, en toute simplicité.</p><FarmIllustration/></div>}
    </header>
    <main className={user?'':'auth-main'}><Suspense fallback={<LoadingScreen dark={dark} label="Chargement du module…"/>}>{!user&&<div className="auth-heading"><h1>{register?'Essai gratuit — 14 jours':'Connexion'}</h1>{register&&<p>Créez votre exploitation pour essayer toutes les fonctionnalités. Après 14 jours, seul le Superadmin peut activer votre abonnement PRO.</p>}</div>}
      {error&&<p role="alert" className="error">{error}</p>}
      {user?.exploitation.subscription&&!user.exploitation.subscription.can_write&&page!=='Abonnement'&&<div className="subscription-banner"><strong>Accès en lecture seule</strong><span>Vos données restent disponibles.</span><button className="small-action" onClick={()=>setPage('Abonnement')}>Voir mon abonnement <ArrowRight size={16}/></button></div>}
      {!session?<button className="primary" onClick={refresh}>Réessayer</button>:user?(page==='Équipe'?<WorkersWorkspace token={session.csrfToken} onBack={()=>setPage('Profil')}/>:page==='Abonnement'?<SubscriptionPanel user={user} onBack={()=>setPage('Profil')} onRefresh={refresh}/>:page==='Paramètres'?<DocumentSettings key={user.exploitation.id} user={user} token={session.csrfToken} onSaved={setSession} onBack={()=>setPage('Profil')}/>:page==='Notifications'?<NotificationsWorkspace data={alerts.data} error={alerts.error} loading={alerts.loading} onRefresh={alerts.refresh} onOpen={setPage} onBack={()=>setPage('Accueil')}/>:page==='Statistiques'?<StatisticsWorkspace key={user.exploitation.id} onBack={()=>setPage('Plus')}/>:page==='Rapports'?<ReportsWorkspace key={user.exploitation.id} farmName={user.exploitation.name} onBack={()=>setPage('Plus')}/>:page==='Ventes'?<FinanceWorkspace key={user.exploitation.id} token={session.csrfToken} farmName={user.exploitation.name} commerceOnly={user.exploitation.activities.length===1&&user.exploitation.activities.includes('poussins')}/>:page==='Plus'?<div className="more-menu">{([{name:'Stocks',Icon:Package},{name:'Vaccins',Icon:Syringe},{name:'Couvoir',Icon:Egg},{name:'Statistiques',Icon:ChartNoAxesCombined},{name:'Rapports',Icon:ClipboardList},{name:'Profil',Icon:UserRound}] as const).filter(x=>x.name!=='Couvoir'||user.exploitation.activities.includes('couvoir')).map(({name,Icon})=><button key={name} className="farm-card daily-history" onClick={()=>setPage(name)}><Icon size={24}/><div><strong>{name}</strong></div><ArrowRight size={18}/></button>)}</div>:page==='Couvoir'?<HatchWorkspace token={session.csrfToken} user={user} onBack={()=>setPage('Plus')} onLots={()=>setPage('Lots')}/>:page==='Stocks'||page==='Vaccins'?<InventoryWorkspace key={page} page={page} token={session.csrfToken} onBack={()=>setPage('Plus')}/>:page==='Saisie'?<DailyWorkspace key={user.exploitation.id} token={session.csrfToken} onLots={()=>setPage('Lots')} onBack={()=>setPage('Accueil')} readOnly={user.exploitation.subscription?.can_write===false} activities={user.exploitation.activities}/>:page==='Accueil'||page==='Lots'?<FarmWorkspace key={user.exploitation.id} user={user} page={page} token={session.csrfToken} onLots={()=>setPage('Lots')} onDaily={()=>setPage('Saisie')} onHealth={()=>setPage('Vaccins')} onStock={()=>setPage('Stocks')}/>:<Workspace user={user} page={page} signOut={signOut} busy={busy} onSettings={()=>setPage('Paramètres')} onSubscription={()=>setPage('Abonnement')} onWorkers={()=>setPage('Équipe')} token={session.csrfToken} onPasswordSaved={setSession}/>):<>
      <form className="auth-form" onSubmit={e=>{e.preventDefault();void submit()}}>
        {register&&<><label>Nom et prénom<input required maxLength={150} name="fullName" autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>Nom de l’exploitation<input required name="organization" autoComplete="organization" maxLength={150} value={farm} onChange={e=>setFarm(e.target.value)}/></label><label>Localité (facultatif)<input name="locality" autoComplete="address-level2" maxLength={100} value={locality} onChange={e=>setLocality(e.target.value)}/></label></>}
        <label>Téléphone<div className="phone-input"><span className="dial-code"><span className="mali-flag" aria-hidden="true"/> +223</span><input required name="username" type="tel" inputMode="tel" autoComplete={register?"tel-national":"username"} placeholder="70 12 34 56" maxLength={24} value={phone} onChange={e=>setPhone(e.target.value)}/></div></label>
        <label>Mot de passe<div className="password-input"><LockKeyhole className="field-icon" size={19} aria-hidden="true"/><input required name="password" placeholder={register?"8 caractères minimum":"Votre mot de passe"} type={show?'text':'password'} autoComplete={register?'new-password':'current-password'} minLength={register?8:undefined} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" aria-label={show?'Masquer le mot de passe':'Afficher le mot de passe'} onClick={()=>setShow(!show)}>{show?<EyeOff/>:<Eye/>}</button></div></label>
        {register&&<fieldset><legend>Votre activité</legend>{activities.map(a=><label key={a.id} className={'activity '+(selected.includes(a.id)?'selected':'')}><input type="checkbox" checked={selected.includes(a.id)} onChange={()=>toggleActivity(a.id)}/><span>{a.label}</span>{selected.includes(a.id)&&<Check size={18}/>}</label>)}</fieldset>}
        <button className="primary" disabled={busy} type="submit">{busy?'Veuillez patienter…':register?'Démarrer mon essai':'Se connecter'}{!busy&&<ArrowRight size={20}/>}</button>
      </form>
      <div className="auth-switch"><span>{register?'Déjà un compte ?':'Nouveau sur Aviculture ?'}</span>{register?<a className="text-button" href="/app">Se connecter</a>:<a className="text-button" href="/#abonnement">Voir les formules</a>}</div>
      <a className="commercial-link" href="/">Découvrir Aviculture Mali</a>
      <InstallPanel compact/>
      </>}
    </Suspense></main>
    {user&&<nav aria-label="Navigation principale">{nav.map(({name,Icon})=><button key={name} className={page===name||(name==='Plus'&&['Stocks','Vaccins','Profil','Couvoir','Rapports','Statistiques','Notifications','Paramètres','Abonnement','Équipe'].includes(page))?'active':''} aria-current={page===name?'page':undefined} onClick={()=>{setPage(name);setError('')}}><Icon size={24}/><span>{name}</span></button>)}</nav>}
  </div>
}
function Workspace({user,page,signOut,busy,onSettings,onSubscription,onWorkers,token,onPasswordSaved}:{user:Account;page:Page;signOut:()=>Promise<void>;busy:boolean;onSettings:()=>void;onSubscription:()=>void;onWorkers:()=>void;token:string;onPasswordSaved:(s:Session)=>void}){
  if(page==='Profil')return <article className="metric profile-panel"><UserRound size={32}/><h2>{user.name}</h2><span>{user.phone}</span><p>{user.exploitation.name}{user.exploitation.locality?' · '+user.exploitation.locality:''}</p><p>{activities.filter(a=>user.exploitation.activities.includes(a.id)).map(a=>a.label).join(' · ')}</p><button className="secondary-action profile-settings-link" onClick={onSubscription}><ShieldCheck size={20}/> Mon abonnement <ArrowRight size={17}/></button><PasswordSettings token={token} onSaved={onPasswordSaved}/><InstallPanel/><button className="secondary-action profile-settings-link" onClick={onWorkers}><UserRound size={20}/> Mon équipe <ArrowRight size={17}/></button><button className="secondary-action profile-settings-link" onClick={onSettings}><Settings size={20}/> Paramètres de l’exploitation <ArrowRight size={17}/></button><button className="primary" disabled={busy} onClick={()=>void signOut()}><LogOut/> Se déconnecter</button></article>
  if(page==='Accueil')return <><h2 className="workspace-greeting">Bonjour, {user.name}</h2><div className="metrics">{[{label:'Volailles',Icon:Bird},{label:'Production',Icon:Layers},{label:'Vaccins',Icon:Syringe},{label:'Ventes',Icon:ShoppingCart}].map(({label,Icon})=><article key={label} className="metric"><Icon size={30}/><span>{label}</span><strong>—</strong></article>)}</div><article className="empty-state"><Plus size={32}/><h2>Votre exploitation est prête</h2><p>Votre compte est créé. La gestion de vos poulaillers et de vos lots sera activée dans la prochaine phase.</p></article></>
  return <article className="empty-state"><Layers size={34}/><h2>{page}</h2><p>Ce module métier n’est pas encore disponible. Aucune donnée fictive n’est ajoutée à votre exploitation.</p></article>
}

function FarmIllustration(){
  return <svg className="farm-art" viewBox="0 0 420 235" fill="none" aria-hidden="true">
    <circle cx="294" cy="76" r="64" fill="#e7b96b" opacity=".14"/>
    <path d="M0 184Q100 127 213 180T420 171V235H0Z" fill="#28664f"/>
    <path d="M0 213Q125 160 234 204T420 190V235H0Z" fill="#194f40"/>
    <path d="M35 127L116 65L197 127V204H35Z" fill="#37816a"/>
    <path d="M25 129L116 58L207 129" stroke="#91c4a7" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M90 204V153a26 26 0 0 1 52 0v51" fill="#164b3b"/>
    <path d="M60 141h19v23H60zM154 141h19v23h-19z" fill="#c6dec2" opacity=".7"/>
    <path d="M219 151l-20-43 39 14 17-23 8 40" fill="#f0d8a7"/>
    <path d="M213 151c0-30 34-54 71-42 12-12 13-36 33-44 29-11 48 14 37 36-7 14-23 24-23 44 0 34-26 57-65 57-31 0-53-18-53-51Z" fill="#fbedd2"/>
    <path d="M301 69c-8-15-1-27 7-19 2-15 14-13 16 0 12-8 21 3 10 15" fill="#d97b4d"/>
    <path d="M351 78l22 10-23 9" fill="#e8a34a"/>
    <circle cx="338" cy="81" r="4.5" fill="#163c31"/>
    <path d="M350 100c6 4 6 14-3 16-7-1-7-11-4-15" fill="#d97b4d"/>
    <path d="M243 152q21-21 48-7-5 34-32 33" fill="#e7d2a9"/>
    <path d="M267 201v16m27-20v20m-36 1h20m6 0h20" stroke="#dca85c" strokeWidth="5" strokeLinecap="round"/>
    <ellipse cx="362" cy="207" rx="13" ry="18" transform="rotate(18 362 207)" fill="#f4dfb7"/>
    <ellipse cx="385" cy="211" rx="12" ry="17" transform="rotate(-18 385 211)" fill="#dab17a"/>
    <path d="M10 224q6-35 19-37m-11 37q-2-20-16-25M404 222q-2-31 11-42m-9 44q-8-19-20-21" stroke="#6ca68a" strokeWidth="4" strokeLinecap="round"/>
  </svg>
}

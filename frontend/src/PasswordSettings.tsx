import {useState} from 'react'
import {LockKeyhole,Eye,EyeOff,ArrowRight} from 'lucide-react'
import {authRequest} from './auth'
import type {Session} from './auth'
import {notifySuccess} from './successAlert'
import './styles/password-settings.css'

export default function PasswordSettings({token,onSaved}:{token:string;onSaved:(s:Session)=>void}){
 const [open,setOpen]=useState(false),[show,setShow]=useState(false)
 const [current,setCurrent]=useState(''),[next,setNext]=useState(''),[confirm,setConfirm]=useState('')
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 function close(){setOpen(false);setCurrent('');setNext('');setConfirm('');setShow(false);setError('')}
 async function save(){
  if(busy)return
  if(next!==confirm){setError('Les nouveaux mots de passe ne correspondent pas.');return}
  setBusy(true);setError('')
  try{
   const session=await authRequest<Session>('change-password',{current_password:current,new_password:next},token)
   onSaved(session);close();notifySuccess('Mot de passe modifié.')
  }catch(e){setError(e instanceof Error?e.message:'Modification impossible.')}finally{setBusy(false)}
 }
 if(!open)return <button type="button" className="secondary-action profile-settings-link" onClick={()=>setOpen(true)}><LockKeyhole size={20}/> Modifier mon mot de passe <ArrowRight size={17}/></button>
 return <form className="auth-form password-settings" onSubmit={e=>{e.preventDefault();void save()}}>
  <h3>Modifier mon mot de passe</h3>
  <label>Mot de passe actuel<input required type={show?'text':'password'} autoComplete="current-password" maxLength={128} value={current} onChange={e=>setCurrent(e.target.value)}/></label>
  <label>Nouveau mot de passe<input required type={show?'text':'password'} autoComplete="new-password" minLength={8} maxLength={128} value={next} onChange={e=>setNext(e.target.value)}/></label>
  <small>8 caractères minimum. Évitez les mots de passe courants et uniquement numériques.</small>
  <label>Confirmer le nouveau mot de passe<input required type={show?'text':'password'} autoComplete="new-password" minLength={8} maxLength={128} value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
  <button type="button" className="secondary-action" onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>} {show?'Masquer':'Afficher'} les mots de passe</button>
  {error&&<p role="alert" className="error">{error}</p>}
  <button className="primary" disabled={busy}>{busy?'Enregistrement…':'Enregistrer'}</button>
  <button type="button" className="secondary-action" disabled={busy} onClick={close}>Annuler</button>
 </form>
}

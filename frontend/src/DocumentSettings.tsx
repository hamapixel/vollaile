import {useState} from 'react'
import {ArrowLeft,Save,ImagePlus,Trash2} from 'lucide-react'
import type {Account,Session} from './auth'
import {authRequest} from './auth'
import {DocumentHeader,identityFor} from './documents'
import type {DocumentIdentity} from './documents'
const fields=[{id:'name',label:'Nom commercial',limit:150},{id:'address',label:'Adresse complète',limit:250},{id:'phone',label:'Téléphone professionnel',limit:60},{id:'email',label:'E-mail professionnel',limit:150},{id:'nif',label:'NIF (facultatif)',limit:80},{id:'rccm',label:'RCCM (facultatif)',limit:80}] as const
export default function DocumentSettings({user,token,onSaved,onBack}:{user:Account;token:string;onSaved:(s:Session)=>void;onBack:()=>void}){
 const [value,setValue]=useState<DocumentIdentity>(()=>identityFor(user))
 const [busy,setBusy]=useState(false)
 const [reading,setReading]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 function change(key:keyof DocumentIdentity,v:string){setValue(old=>({...old,[key]:v}));setNotice('')}
 async function logo(file:File|undefined){
  if(!file)return
  setError('');setNotice('')
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>1000000){setError('Choisissez une image PNG, JPEG ou WebP de 1 Mo maximum.');return}
  setReading(true)
  try{const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error('Lecture impossible.'));reader.readAsDataURL(file)});change('logo',data)}catch(e){setError(e instanceof Error?e.message:'Logo invalide.')}finally{setReading(false)}
 }
 async function save(){
  if(busy||reading)return
  setBusy(true);setError('');setNotice('')
  try{const s=await authRequest<Session>('document-settings',value,token);if(!s.user)throw Error('Session expirée.');setValue(identityFor(s.user));onSaved(s);setNotice('Paramètres enregistrés.')}catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.')}finally{setBusy(false)}
 }
 return <section className="document-settings"><div className="daily-toolbar"><button className="small-action" disabled={busy||reading} onClick={onBack}><ArrowLeft size={18}/> Profil</button></div>
 {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success" role="status">{notice}</p>}
 <section className="farm-form-panel"><h2>Identité et documents</h2><p className="report-note">Personnalisez les reçus, rapports et l’identité visuelle de votre exploitation.</p>
 <form className="auth-form farm-form" onSubmit={e=>{e.preventDefault();void save()}}><fieldset className="daily-fields hatch-fields" disabled={busy||reading}>
 <div className="document-logo-edit">{value.logo?<img src={value.logo} alt="Logo sélectionné"/>:<ImagePlus size={32}/>}<div><label className="document-file">Logo de l’exploitation<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{void logo(e.target.files?.[0]);e.target.value=''}}/></label><small className="report-note">PNG, JPEG ou WebP · 1 Mo maximum</small>{value.logo&&<button className="small-action" type="button" onClick={()=>change('logo','')}><Trash2 size={16}/> Retirer le logo</button>}</div></div>
 {fields.map(f=><label key={f.id}>{f.label}<input type={f.id==='email'?'email':f.id==='phone'?'tel':'text'} maxLength={f.limit} value={value[f.id]} onChange={e=>change(f.id,e.target.value)}/></label>)}
 <label>Pied de page (facultatif)<textarea maxLength={300} rows={2} value={value.footer} onChange={e=>change('footer',e.target.value)} placeholder="Merci pour votre confiance"/></label>
 </fieldset><button className="primary" type="submit" disabled={busy||reading}><Save size={18}/> {busy?'Enregistrement…':reading?'Lecture du logo…':'Enregistrer les paramètres'}</button></form></section>
 <section className="document-example"><h2>Aperçu de l’en-tête</h2><DocumentHeader identity={value}/><div className="document-example-title">REÇU DE VENTE</div><div className="document-example-lines"><span>Client</span><span>Référence</span><span>Montant</span><span>— FCFA</span></div>{value.footer&&<div className="document-footer">{value.footer}</div>}</section>
 </section>
}

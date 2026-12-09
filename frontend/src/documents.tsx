import {createContext,useContext,useState,useRef,useEffect} from 'react'
import type {ReactNode} from 'react'
import {ArrowLeft,Printer,Bird} from 'lucide-react'
import type {Account} from './auth'
export type DocumentIdentity={name:string;address:string;phone:string;email:string;nif:string;rccm:string;footer:string;logo:string}
export type Orientation='portrait'|'landscape'|'a5'
export const paperSize=(o:Orientation)=>o==='a5'?'A5 portrait':'A4 '+o
export function identityFor(user:Account|null):DocumentIdentity{
 const stored=user?.exploitation.document_settings
 return {name:stored?.name||user?.exploitation.name||'Aviculture',address:stored?.address||user?.exploitation.locality||'',phone:stored?.phone||'',email:stored?.email||'',nif:stored?.nif||'',rccm:stored?.rccm||'',footer:stored?.footer||'',logo:stored?.logo||''}
}
const Context=createContext<{identity:DocumentIdentity;setIdentity:(u:Account|null)=>void;orientation:Orientation|null;open:(o?:Orientation)=>void;close:()=>void}|null>(null)
export function useDocumentPreview(){const value=useContext(Context);if(!value)throw Error('DocumentProvider absent');return value}
export function DocumentProvider({children}:{children:ReactNode}){
 const [user,setIdentity]=useState<Account|null>(null)
 const [orientation,setOrientation]=useState<Orientation|null>(null)
 const previous=useRef(0)
 const open=(o:Orientation='portrait')=>{if(!document.querySelector('.daily-report'))return;if(!orientation)previous.current=window.scrollY;setOrientation(o)}
 const close=()=>{setOrientation(null);requestAnimationFrame(()=>window.scrollTo(0,previous.current))}
 useEffect(()=>{if(orientation){window.scrollTo(0,0);const listener=(e:KeyboardEvent)=>{if(e.key==='Escape')close()};window.addEventListener('keydown',listener);return()=>window.removeEventListener('keydown',listener)}},[orientation])
 return <Context.Provider value={{identity:identityFor(user),setIdentity,orientation,open,close}}>{children}</Context.Provider>
}
export function DocumentHeader({identity:custom}:{identity?:DocumentIdentity}){
 const {identity}=useDocumentPreview();const i=custom??identity
 return <div className="document-letterhead"><div className="document-logo">{i.logo?<img src={i.logo} alt="Logo"/>:<Bird size={30}/>}</div><div className="document-company"><strong>{i.name}</strong>{i.address&&<span>{i.address}</span>}{(i.phone||i.email)&&<span>{[i.phone,i.email].filter(Boolean).join(' · ')}</span>}{(i.nif||i.rccm)&&<span>{[i.nif?'NIF : '+i.nif:'',i.rccm?'RCCM : '+i.rccm:''].filter(Boolean).join(' · ')}</span>}</div></div>
}
export function DocumentFooter(){const {identity}=useDocumentPreview();return identity.footer?<div className="document-footer">{identity.footer}</div>:null}
export function PreviewToolbar(){
 const {orientation,open,close}=useDocumentPreview()
 return <div className="document-preview-toolbar" data-paper={orientation??'portrait'}><button className="secondary-action" onClick={close}><ArrowLeft size={18}/> Retour</button><strong>Aperçu d’impression</strong><label className="preview-format"><span>Format</span><select value={orientation??'portrait'} onChange={e=>open(e.target.value as Orientation)}><option value="a5">A5 portrait (compact)</option><option value="portrait">A4 portrait</option><option value="landscape">A4 paysage</option></select></label><button className="primary" onClick={()=>window.print()}><Printer size={18}/> Imprimer</button><style>{'@media print{@page{size:'+paperSize(orientation??'portrait')+';margin:'+(orientation==='a5'?'8mm':'12mm')+'}}'}</style></div>
}

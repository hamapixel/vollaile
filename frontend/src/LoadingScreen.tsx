export default function LoadingScreen({full=false,dark=false,label='Chargement…'}:{full?:boolean;dark?:boolean;label?:string}){
 return <div role="status" className={'av-loading'+(full?' av-loading-full':'')+(dark?' av-loading-dark':'')}><div className="av-loading-ring" aria-hidden="true"><img src="/loading-hen.svg" alt="" width={82} height={82}/></div><strong>Aviculture Mali</strong><span>{label}</span></div>
}

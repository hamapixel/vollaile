export type Device='android'|'ios'|'desktop'
export function detectDevice(ua:string,platform:string,touchPoints:number):Device{
 if(/iPhone|iPad|iPod/i.test(ua)||(platform==='MacIntel'&&touchPoints>1))return 'ios'
 if(/Android/i.test(ua))return 'android'
 return 'desktop'
}
export function canRegisterWorker(production:boolean,secure:boolean,host:string){
 return secure&&(production||['localhost','127.0.0.1','[::1]'].includes(host))
}

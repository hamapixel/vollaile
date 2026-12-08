export function isApplicationPath(path:string,search:string){
 return path==='/app'||path==='/app/'||new URLSearchParams(search).get('inscription')==='1'
}

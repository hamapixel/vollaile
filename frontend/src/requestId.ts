/**
 * UUID v4 for idempotent mutations. getRandomValues is available on HTTP LAN
 * as well as HTTPS; randomUUID is restricted to secure contexts.
 */
export function createRequestId():string{
 const source=globalThis.crypto
 if(!source||typeof source.getRandomValues!=='function'){
  throw Error('Ce navigateur ne peut pas sécuriser cette opération. Ouvrez l’application dans un navigateur récent.')
 }
 const bytes=source.getRandomValues(new Uint8Array(16))
 bytes[6]=(bytes[6]&0x0f)|0x40
 bytes[8]=(bytes[8]&0x3f)|0x80
 const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
}

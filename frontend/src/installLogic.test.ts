import {describe,it,expect} from 'vitest'
import {detectDevice,canRegisterWorker} from './installLogic'
describe('Installation PWA',()=>{
 it('détecte Android',()=>expect(detectDevice('Mozilla Android','Linux',5)).toBe('android'))
 it('détecte iPhone',()=>expect(detectDevice('Mozilla iPhone','iPhone',5)).toBe('ios'))
 it('détecte iPad en mode bureau',()=>expect(detectDevice('Mozilla Macintosh','MacIntel',5)).toBe('ios'))
 it('détecte un ordinateur',()=>expect(detectDevice('Windows NT','Win32',0)).toBe('desktop'))
 it('autorise le service worker seulement en production sécurisée ou localhost',()=>{expect(canRegisterWorker(false,true,'localhost')).toBe(true);expect(canRegisterWorker(true,true,'example.com')).toBe(true);expect(canRegisterWorker(true,false,'example.com')).toBe(false);expect(canRegisterWorker(false,true,'example.com')).toBe(false)})
})

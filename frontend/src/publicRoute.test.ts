import {describe,it,expect} from 'vitest'
import {isApplicationPath} from './publicRoute'
describe('Entrée publique',()=>{it('affiche la vitrine à la racine',()=>expect(isApplicationPath('/','')).toBe(false));it('ouvre la connexion et l’ancienne inscription',()=>{expect(isApplicationPath('/app','')).toBe(true);expect(isApplicationPath('/','?inscription=1')).toBe(true)})})

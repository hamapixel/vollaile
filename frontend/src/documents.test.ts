import {describe,it,expect} from 'vitest'
import {identityFor,paperSize} from './documents'
import type {Account} from './auth'
const account:Account={name:'A',phone:'+22370000000',exploitation:{id:1,name:'Ferme A',locality:'Bamako',activities:['chair']}}
describe('Identité documentaire',()=>{
 it('utilise le nom de l’exploitation en absence de personnalisation',()=>expect(identityFor(account).name).toBe('Ferme A'))
 it('utilise les coordonnées personnalisées',()=>expect(identityFor({...account,exploitation:{...account.exploitation,document_settings:{name:'Ferme commerciale',nif:'123'}}})).toMatchObject({name:'Ferme commerciale',nif:'123'}))
})

it('utilise A5 pour un reçu compact et conserve les formats A4',()=>{expect(paperSize('a5')).toBe('A5 portrait');expect(paperSize('landscape')).toBe('A4 landscape')})

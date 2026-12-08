import {describe,it,expect} from 'vitest'
import {displayQuantity,lowStock} from './inventory'
describe('Stocks',()=>{
 it('exprime les aliments en kg',()=>expect(displayQuantity(12000,'feed')).toBe('12 kg'))
 it('conserve les unités sanitaires',()=>expect(displayQuantity(10,'vaccine')).toBe('10 unités'))
 it('détecte le seuil',()=>expect(lowStock({id:1,name:'A',category:'feed',balance:500,threshold:500})).toBe(true))
})

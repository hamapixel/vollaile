import {describe,it,expect} from 'vitest'
import {saleTotal,money} from './finance'
describe('Ventes',()=>{
 it('calcule une vente à l’unité',()=>expect(saleTotal('unit',10,2500,0)).toBe(25000))
 it('calcule les plateaux',()=>expect(saleTotal('plateau',3,2000,0)).toBe(6000))
 it('calcule et arrondit le poids réel',()=>expect(saleTotal('kg',2,2501,2100)).toBe(5252))
 it('affiche la devise',()=>expect(money(500).endsWith('FCFA')).toBe(true))
})

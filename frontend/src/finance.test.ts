import {describe,it,expect} from 'vitest'
import {saleTotal,money} from './finance'
describe('Ventes',()=>{
 it('calcule une vente à l’unité',()=>expect(saleTotal('unit',10,2500,0)).toBe(25000))
 it('calcule les plateaux',()=>expect(saleTotal('plateau',3,2000,0)).toBe(6000))
 it('calcule et arrondit le poids réel',()=>expect(saleTotal('kg',2,2501,2100)).toBe(5252))
 it('affiche la devise',()=>expect(money(500).endsWith('FCFA')).toBe(true))
})

import {paymentStatus,periodDates} from './finance'
describe('Bilan et paiements',()=>{
 it('distingue les trois états',()=>{expect(paymentStatus({paid:0,due:1000})).toBe('credit');expect(paymentStatus({paid:250,due:750})).toBe('partial');expect(paymentStatus({paid:1000,due:0})).toBe('paid')})
 it('commence la semaine le lundi',()=>expect(periodDates('week','2026-12-08')).toEqual({start:'2026-12-07',end:'2026-12-08'}))
 it('commence le mois au premier',()=>expect(periodDates('month','2026-12-08').start).toBe('2026-12-01'))
})

import {groupChicks} from './finance'
it('regroupe les poussins par souche sans doubler le stock',()=>{const l={id:1,reference:'L1',kind:'poussins',strain:'Sasso',initial_count:100,purchase_cost:1000,sold_count:30,losses:5,living_count:65,eggs_available:0,revenue:5000,recorded_expenses:0};const groups=groupChicks([l,{...l,id:2,strain:'sasso'},{...l,id:3,kind:'chair'}]);expect(groups).toHaveLength(1);expect(groups[0].available).toBe(130);expect(groups[0].sold).toBe(60)})

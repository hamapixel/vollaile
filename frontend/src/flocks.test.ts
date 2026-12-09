import {describe,it,expect} from 'vitest'
import {occupation,today,cycleStatus} from './flocks'
describe('Poulaillers',()=>{
  it('calcule l’occupation',()=>expect(occupation({id:1,farm_id:1,name:'P1',capacity:100,occupied:60})).toBe(60))
  it('gère une capacité nulle',()=>expect(occupation({id:1,farm_id:1,name:'P1',capacity:0,occupied:0})).toBe(0))
  it('formatte la date locale',()=>expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/))
})

 describe('Cycle chair',()=>{it('calcule le délai indicatif',()=>expect(cycleStatus({kind:'chair',age_days:20,sale_age:45,living_count:100})).toContain('25 j'));it('ne déclenche pas une vente à échéance',()=>expect(cycleStatus({kind:'chair',age_days:46,sale_age:45,living_count:100})).toContain('vérifier le poids'))})

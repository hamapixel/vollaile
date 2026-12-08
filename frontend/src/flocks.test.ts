import {describe,it,expect} from 'vitest'
import {occupation,today} from './flocks'
describe('Poulaillers',()=>{
  it('calcule l’occupation',()=>expect(occupation({id:1,farm_id:1,name:'P1',capacity:100,occupied:60})).toBe(60))
  it('gère une capacité nulle',()=>expect(occupation({id:1,farm_id:1,name:'P1',capacity:0,occupied:0})).toBe(0))
  it('formatte la date locale',()=>expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/))
})

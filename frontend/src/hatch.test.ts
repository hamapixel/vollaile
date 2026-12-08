import {describe,it,expect} from 'vitest'
import {whole,tenths,availableEggs,remainingEggs} from './hatch'
describe('Couvoir',()=>{
 it('calcule les œufs conformes',()=>expect(availableEggs({received:100,rejected:10})).toBe(90))
 it('convertit une mesure décimale',()=>expect(tenths('37,5')).toBe(375))
 it('refuse une quantité fractionnaire',()=>expect(()=>whole('2.5')).toThrow())
 it('calcule les œufs non éclos ou non classés',()=>expect(remainingEggs(100,80,10)).toBe(10))
})

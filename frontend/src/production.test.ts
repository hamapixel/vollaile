import {describe,it,expect} from 'vitest'
import {kgToGrams,gramsToKg,eggCount} from './production'
describe('Production',()=>{
 it('convertit précisément les kilogrammes',()=>expect(kgToGrams('12,345')).toBe(12345))
 it('refuse les valeurs invalides',()=>{expect(kgToGrams('-1')).toBeNull();expect(kgToGrams('1.0001')).toBeNull();expect(kgToGrams('')).toBeNull()})
 it('convertit les grammes en kg',()=>expect(gramsToKg(1250)).toBe('1.25'))
 it('calcule les œufs commercialisables',()=>expect(eggCount(85,5)).toBe(80))
})

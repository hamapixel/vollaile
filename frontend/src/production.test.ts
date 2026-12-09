import {describe,it,expect} from 'vitest'
import {kgToGrams,gramsToKg,eggCount,addDailyAmounts} from './production'
describe('Production',()=>{
 it('convertit précisément les kilogrammes',()=>expect(kgToGrams('12,345')).toBe(12345))
 it('refuse les valeurs invalides',()=>{expect(kgToGrams('-1')).toBeNull();expect(kgToGrams('1.0001')).toBeNull();expect(kgToGrams('')).toBeNull()})
 it('convertit les grammes en kg',()=>expect(gramsToKg(1250)).toBe('1.25'))
 it('calcule les œufs commercialisables',()=>expect(eggCount(85,5)).toBe(80))
})

it('cumule une récolte sans écraser la précédente',()=>expect(addDailyAmounts({eggs:350,broken:2,losses:1,feed_grams:12000},{eggs:120,broken:3,losses:2,feed_grams:2500})).toEqual({eggs:470,broken:5,losses:3,feed_grams:14500}))
it('refuse un complément incohérent',()=>expect(()=>addDailyAmounts({eggs:350,broken:2,losses:0,feed_grams:0},{eggs:1,broken:2,losses:0,feed_grams:0})).toThrow())

import {describe,it,expect} from 'vitest'
import {shortReference,lotLabel,formatRate} from './displayFormat'
describe('Affichage compact',()=>{
 it('retire uniquement les zéros de remplissage des références',()=>{
  expect(shortReference('LOT-2026-00001')).toBe('LOT-2026-1')
  expect(shortReference('VTE-2026-000012')).toBe('VTE-2026-12')
  expect(shortReference('LOT-2026-00100')).toBe('LOT-2026-100')
  expect(shortReference('LOT-2026-00000')).toBe('LOT-2026-0')
  expect(shortReference('Cobb 500')).toBe('Cobb 500')
 })
 it('privilégie le nom et distingue deux lots homonymes',()=>{
  const a={id:1,name:'Pondeuses',reference:'LOT-2026-00001'}
  const b={id:2,name:'Pondeuses',reference:'LOT-2026-00002'}
  expect(lotLabel(a,[a])).toBe('Pondeuses')
  expect(lotLabel(a,[a,b])).toBe('Pondeuses · LOT-2026-1')
  expect(lotLabel({...a,name:''},[])).toBe('LOT-2026-1')
 })
 it('arrondit les taux sans masquer les petites valeurs positives',()=>{
  expect(formatRate(10/498*100)).toBe('2,01 %')
  expect(formatRate(301.2)).toBe('301,2 %')
  expect(formatRate(0.001)).toBe('< 0,01 %')
  expect(formatRate(0)).toBe('0 %')
 })
})

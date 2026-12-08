import {describe,it,expect} from 'vitest'
import {normalizePhone} from './auth'
describe('Téléphone malien',()=>{
  it('normalise huit chiffres',()=>expect(normalizePhone('70 12 34 56')).toBe('+22370123456'))
  it('accepte +223',()=>expect(normalizePhone('+223 70123456')).toBe('+22370123456'))
  it('accepte 00223',()=>expect(normalizePhone('0022370123456')).toBe('+22370123456'))
  it('refuse un numéro incomplet ou étranger',()=>{
    expect(normalizePhone('123')).toBeNull()
    expect(normalizePhone('+22570123456')).toBeNull()
  })
})

import {afterEach,describe,expect,it,vi} from 'vitest'
import {createRequestId} from './requestId'
afterEach(()=>vi.unstubAllGlobals())
describe('Identifiants des opérations',()=>{
 it('fonctionne sur HTTP local sans randomUUID',()=>{
  vi.stubGlobal('crypto',{getRandomValues:(bytes:Uint8Array)=>bytes.fill(255)})
  expect(createRequestId()).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff')
 })
 it('produit des UUID v4 valides et distincts',()=>{
  let count=0
  vi.stubGlobal('crypto',{getRandomValues:(bytes:Uint8Array)=>bytes.fill(++count)})
  const first=createRequestId(),second=createRequestId()
  expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  expect(first).not.toBe(second)
 })
 it('refuse proprement un navigateur sans source aléatoire sûre',()=>{
  vi.stubGlobal('crypto',undefined)
  expect(()=>createRequestId()).toThrow('Ce navigateur')
 })
})

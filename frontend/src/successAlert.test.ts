// @vitest-environment node
import {afterEach,describe,expect,it,vi} from 'vitest'
import Swal from 'sweetalert2'
import {notifySuccess} from './successAlert'
vi.mock('sweetalert2',()=>({default:{fire:vi.fn().mockResolvedValue({isConfirmed:true})}}))
afterEach(()=>{vi.unstubAllGlobals();vi.clearAllMocks()})
describe('Confirmation Aviculture',()=>{
 it('affiche une seule confirmation avec la poule et fermeture automatique',()=>{
  vi.stubGlobal('document',{querySelector:()=>null})
  notifySuccess('Lot ajouté.')
  expect(Swal.fire).toHaveBeenCalledTimes(1)
  expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({titleText:'Lot ajouté.',imageUrl:'/loading-hen.svg',timer:2500,confirmButtonText:'OK'}))
 })
 it('respecte le mode sombre',()=>{
  vi.stubGlobal('document',{querySelector:()=>({})})
  notifySuccess('Modification enregistrée.')
  expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({background:'#152820'}))
 })
})

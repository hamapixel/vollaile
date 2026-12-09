import {describe,it,expect} from 'vitest'
import {filterCompanies,filterDeposits} from './adminFilters'
import type {Company,Deposit} from './platform'
const a:Company={id:1,name:'Ferme Traoré',owner:'Awa',phone:'+22374980744',locality:'Bamako',activities:['chair'],plan:'monthly',status:'active',until:'2027-01-01',suspended:false}
const b:Company={...a,id:2,name:'Ferme B',phone:'+22370000000',plan:'annual',status:'expired'}
const d:Deposit={id:1,company:a.name,plan:'monthly',amount:5000,method:'orange',reference:'REF-ABC',until:a.until,day:'2026-12-09'}
describe('Recherche Superadmin',()=>{
 it('cherche sans accents et avec téléphone espacé',()=>{expect(filterCompanies([a,b],'traore','all','all')).toEqual([a]);expect(filterCompanies([a,b],'74 98 07 44','all','all')).toEqual([a])})
 it('combine état et formule',()=>{expect(filterCompanies([a,b],'','active','monthly')).toEqual([a]);expect(filterCompanies([a,b],'','expired','monthly')).toEqual([])})
 it('cherche les références et filtre les modes',()=>{expect(filterDeposits([d],'ref-abc','orange')).toEqual([d]);expect(filterDeposits([d],'ref-abc','cash')).toEqual([])})
})

import {describe,it,expect} from 'vitest'
import {csvCell,productionCsv} from './reporting'
import type {ProductionReport} from './reporting'
describe('Rapports',()=>{
 it('protège les cellules texte contre les formules',()=>expect(csvCell('=1+1')).toBe('"\'=1+1"'))
 it('échappe les guillemets',()=>expect(csvCell('a"b')).toBe('"a""b"'))
 it('exporte les totaux et les kilogrammes',()=>{
 const r:ProductionReport={start:'2026-12-08',end:'2026-12-08',lot_id:0,lots:[],days:[{day:'2026-12-08',eggs:30,broken:2,feed_grams:2500,losses:1,sold:2}],totals:{opening:100,arrivals:0,closing:97,losses:1,sold:2,eggs:30,broken:2,feed_grams:2500,recorded_days:1,saleable_eggs:28}}
 expect(productionCsv(r)).toContain('"Total";"30";"2";"28";"2,5";"1";"2"')
 })
})

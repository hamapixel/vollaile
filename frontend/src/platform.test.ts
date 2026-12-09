import {describe,it,expect} from 'vitest'
import {endDate,contact} from './platform'
describe('Renouvellement',()=>{it('préserve les jours restants',()=>expect(endDate('2026-12-31','monthly','2026-12-09')).toBe('2027-01-31'));it('démarre un accès expiré aujourd’hui',()=>expect(endDate('2026-12-01','annual','2026-12-09')).toBe('2027-12-08'));it('ouvre le support malien',()=>expect(contact()).toContain('https://wa.me/22374980744?'))})

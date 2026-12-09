import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import ReportDayTable from './ReportDayTable'

describe('Rapports adaptatifs',()=>{
 it('conserve les dates, toutes les valeurs et les totaux dans les deux présentations',()=>{
  const html=renderToStaticMarkup(<ReportDayTable label="Production" columns={['Œufs récoltés','Œufs cassés','Aliment (kg)','Pertes','Volailles vendues']} rows={[{key:'2026-12-09',date:'09/12/2026',values:['1500','20','277','17','50']}]} totals={['1500','20','277','17','50']}/>)
  expect(html).toContain('report-day-desktop')
  expect(html).toContain('report-day-mobile')
  expect(html.match(/09\/12\/2026/g)).toHaveLength(2)
  expect(html.match(/Volailles vendues/g)).toHaveLength(3)
  expect(html).toContain('Total de la période')
  expect(html.match(/>50</g)).toHaveLength(4)
 })
 it('affiche des montants financiers longs sans supprimer les unités',()=>{
  const html=renderToStaticMarkup(<ReportDayTable label="Finance" columns={['Ventes','Encaissé','Dépenses']} rows={[{key:'2026-12-09',date:'09/12/2026',values:['12 000 000 FCFA','8 000 000 FCFA','0 FCFA']}]} totals={['12 000 000 FCFA','8 000 000 FCFA','0 FCFA']}/>)
  expect(html.match(/12 000 000 FCFA/g)).toHaveLength(4)
 })
})

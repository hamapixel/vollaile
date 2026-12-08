import { describe, expect, it } from 'vitest'
import { initialDaily, saleableEggs, validateDaily } from './daily'
describe('Saisie quotidienne', () => {
  it('calcule les œufs commercialisables', () => expect(saleableEggs(initialDaily)).toBe(80))
  it('accepte une journée cohérente', () => expect(validateDaily(initialDaily, 100)).toBeNull())
  it('refuse trop de casse', () => expect(validateDaily({...initialDaily, broken: 86}, 100)).not.toBeNull())
  it('refuse trop de pertes', () => expect(validateDaily({...initialDaily, losses: 101}, 100)).not.toBeNull())
  it('refuse les négatifs et fractions de volailles', () => {
    expect(validateDaily({...initialDaily, feed: -1}, 100)).not.toBeNull()
    expect(validateDaily({...initialDaily, losses: .5}, 100)).not.toBeNull()
  })
})

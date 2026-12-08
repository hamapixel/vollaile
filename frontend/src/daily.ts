export type Daily = { eggs: number; broken: number; feed: number; losses: number }
export const initialDaily: Daily = { eggs: 85, broken: 5, feed: 12, losses: 0 }
export function validateDaily(d: Daily, population: number): string | null {
  if (!Object.values(d).every(v => Number.isFinite(v) && v >= 0)) return 'Les quantités doivent être positives ou nulles.'
  if (![d.eggs,d.broken,d.losses].every(Number.isSafeInteger)) return 'Les œufs et pertes doivent être des nombres entiers.'
  if (d.broken > d.eggs) return 'Les œufs cassés ne peuvent pas dépasser la récolte.'
  if (d.losses > population) return 'Les pertes dépassent le nombre de poules.'
  return null
}
export const saleableEggs = (d: Daily) => d.eggs - d.broken

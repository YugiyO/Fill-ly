import { expect, it } from 'vitest'
import { regionReferences } from '../src/core/references'

it('regions take their folder reference, the rest the fallback', () => {
  const out = regionReferences([{ name: 'a', ids: [1, 2], reference: 5 }, { name: 'b', ids: [3] }, { name: 'c', ids: [9, 4], reference: 6 }], 4, 1)
  expect([...out]).toEqual([1, 5, 5, 1, 6])
})

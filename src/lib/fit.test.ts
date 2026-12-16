import { describe, expect, it } from 'vitest'
import { fitScale, isLoose, MIN_FIT } from './fit'

describe('fitScale', () => {
  it('não reduz o que já cabe', () => {
    expect(fitScale(() => true)).toBe(1)
  })
  it('acha a maior escala que cabe', () => {
    // O conteúdo tem 1,3 vez a altura da folha: cabe a partir de 1/1,3.
    const s = fitScale((scale) => 1.3 * scale <= 1)
    expect(s).toBeLessThanOrEqual(1 / 1.3)
    expect(s).toBeGreaterThan(1 / 1.3 - 0.01)
  })
  it('para no mínimo quando nem assim cabe', () => {
    expect(fitScale(() => false)).toBe(MIN_FIT)
  })
})

describe('isLoose', () => {
  it('marca d\'água, carimbos e furos (absolutos) ficam fora da medida', () => {
    expect(isLoose('absolute')).toBe(true)
    expect(isLoose('fixed')).toBe(true)
  })
  it('corpo e faixas (em fluxo) contam', () => {
    expect(isLoose('static')).toBe(false)
    expect(isLoose('relative')).toBe(false)
    expect(isLoose('sticky')).toBe(false)
  })
})

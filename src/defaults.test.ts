import { describe, expect, it } from 'vitest'
import { TYPE_DEFAULT_PAGES } from './lib/classification'
import { blankDossier, defaultDossier, migrateDossier, newDossier } from './defaults'

describe('blankDossier', () => {
  it('starts with the cover only', () => {
    const on = Object.entries(blankDossier().document.pages)
      .filter(([, enabled]) => enabled)
      .map(([id]) => id)
    expect(on).toEqual(['cover'])
  })
})

describe('migrateDossier', () => {
  it('gives the default cover stamps their landscape position in older dossiers', () => {
    const raw = structuredClone(defaultDossier()) as unknown as Record<string, unknown>
    const marks = raw.marks as { stamps: { id: string; landscape?: unknown }[] }
    for (const stamp of marks.stamps) delete stamp.landscape
    marks.stamps.push({ id: 'custom', landscape: undefined } as never)
    const next = migrateDossier(raw)
    expect(next?.marks.stamps.find((s) => s.id === 'eyes')?.landscape).toEqual({ x: 6, y: 9 })
    expect(next?.marks.stamps.find((s) => s.id === 'confidential')?.landscape).toEqual({ x: 74, y: 7 })
    expect(next?.marks.stamps.find((s) => s.id === 'custom')?.landscape).toBeUndefined()
  })
  it('turns the old dual watermark into diagonal text only', () => {
    const raw = structuredClone(defaultDossier()) as unknown as Record<string, unknown>
    const marks = raw.marks as { watermarkMode: string; stamps: { id: string; enabled: boolean }[] }
    marks.watermarkMode = 'both'
    const oval = marks.stamps.find((s) => s.id === 'confidential')
    if (oval) oval.enabled = true
    const next = migrateDossier(raw)
    expect(next?.marks.watermarkMode).toBe('diagonal')
    expect(next?.marks.stamps.find((s) => s.id === 'confidential')?.enabled).toBe(false)
    expect(next?.notice.number).toBeDefined()
    expect(next?.document.pages.notice).toBe(true)
    expect(next?.aar).toBeDefined()
    expect(next?.casevac.line1).toBeDefined()
    expect(next?.hvts.length).toBeGreaterThan(0)
    expect(next?.orbat.length).toBeGreaterThan(0)
    const legacy = structuredClone(defaultDossier())
    delete (legacy.marks as { watermarkFigure?: string }).watermarkFigure
    delete (legacy.marks as { watermarkTextOnTop?: boolean }).watermarkTextOnTop
    const kept = migrateDossier(legacy)
    expect(kept?.marks.watermarkFigure).toBe('none')
    expect(kept?.marks.watermarkTextOnTop).toBe(true)
  })

  it('gives an old dossier a stack and drops the old sheet titles', () => {
    const raw = structuredClone(defaultDossier())
    const legacy = { ...raw, titles: undefined, blanks: undefined, stack: undefined }
    const next = migrateDossier(legacy)
    expect(next?.stack.some((item) => item.kind === 'opord')).toBe(true)
    expect(next?.stack.at(-1)?.kind === 'blank' || next?.stack.some((item) => item.kind === 'intel')).toBe(
      true,
    )
    const renamed = migrateDossier({ ...raw, titles: { cover: 'OUTRO NOME' }, stack: raw.stack, blanks: raw.blanks })
    expect(renamed && 'titles' in renamed).toBe(false)
    expect(renamed?.mission.name).toBe(raw.mission.name)
    const ids = renamed?.stack.map((item) => (item.kind === 'blank' ? item.id : item.kind)) ?? []
    expect(ids.indexOf('opord')).toBeLessThan(ids.indexOf('blank-croqui'))
    expect(ids.indexOf('blank-croqui')).toBeLessThan(ids.indexOf('intel'))
  })

  it('turns REL TO UNIDADE into a REL TO that follows the sigla', () => {
    const raw = structuredClone(defaultDossier())
    raw.document.caveats = ['EYES ONLY', 'REL TO UNIDADE']
    delete (raw.document as { relToOn?: boolean }).relToOn
    delete (raw.document as { relTo?: string }).relTo
    const next = migrateDossier(raw)
    expect(next?.document.caveats).toEqual(['EYES ONLY'])
    expect(next?.document.relToOn).toBe(true)
    expect(next?.document.relTo).toBe('')
  })

  it('lets a REL TO equal to the sigla follow the sigla from now on', () => {
    const raw = structuredClone(defaultDossier())
    raw.document.relTo = 'FALCÃO'
    expect(migrateDossier(raw)?.document.relTo).toBe('')
  })

  it('keeps a custom REL TO name and a hidden intel stamp', () => {
    const raw = structuredClone(defaultDossier())
    raw.document.relToOn = true
    raw.document.relTo = 'BRAVO'
    raw.document.caveats = ['NOFORN', 'REL TO UNIDADE']
    raw.intelStamp = { enabled: false, text: 'IMAGERY' }
    const next = migrateDossier(raw)
    expect(next?.document.caveats).toEqual(['NOFORN'])
    expect(next?.document.relTo).toBe('BRAVO')
    expect(next?.intelStamp).toEqual({ enabled: false, text: 'IMAGERY' })
    delete (raw as { intelStamp?: unknown }).intelStamp
    expect(migrateDossier(raw)?.intelStamp).toEqual({ enabled: true, text: 'FOTO INTEL' })
  })

  it('puts each old azimuth on the line that matches the map', () => {
    const raw = structuredClone(defaultDossier())
    raw.maps = [
      {
        id: 'map-ao',
        title: 'MAPA — AO SUL',
        azimuth: 'A leste, a partir de LZ HAWK',
        observations: 'Urbano litorâneo.',
      },
      { id: 'map-lz', title: 'LZ HAWK', azimuth: '090 — leste', location: '166127' },
      { id: 'map-pz', title: 'PZ RAVEN', azimuth: '270 — proa de decolagem' },
      { id: 'map-obj', title: 'OBJETIVO — BLOCO C2', azimuth: 'Face noroeste' },
    ] as unknown as typeof raw.maps
    const next = migrateDossier(raw)
    const ao = next?.maps.find((item) => item.id === 'map-ao')
    const lz = next?.maps.find((item) => item.id === 'map-lz')
    const pz = next?.maps.find((item) => item.id === 'map-pz')
    const objective = next?.maps.find((item) => item.id === 'map-obj')
    expect(ao?.kind).toBe('area')
    expect(ao?.observations).toContain('A leste, a partir de LZ HAWK')
    expect(lz?.kind).toBe('lz')
    expect(lz?.azimuth).toBe('090 — leste')
    expect(pz?.kind).toBe('pz')
    expect(pz?.heading).toBe('270 — proa de decolagem')
    expect(objective?.kind).toBe('objective')
    expect(objective?.entry).toBe('Face noroeste')
    expect(next?.maps.every((item) => item.images === 'pair')).toBe(true)
  })

  it('rejects payloads without version 1', () => {
    expect(migrateDossier({})).toBeNull()
    expect(migrateDossier({ version: 2 })).toBeNull()
  })
})

describe('newDossier', () => {
  const on = (d: ReturnType<typeof newDossier>) =>
    Object.entries(d.document.pages)
      .filter(([, enabled]) => enabled)
      .map(([id]) => id)
      .sort()

  it('turns on exactly the chosen sheets and nothing left over', () => {
    const d = newDossier('sitrep', TYPE_DEFAULT_PAGES.sitrep)
    expect(d.document.type).toBe('sitrep')
    expect(on(d)).toEqual(['cover', 'map', 'sitrep'])
    expect(d.maps).toHaveLength(1)
  })

  it('always keeps the sheet of the type', () => {
    const d = newDossier('comunicado', [])
    expect(on(d)).toEqual(['notice'])
  })

  it('starts empty, without the example operation', () => {
    const d = newDossier('opord', TYPE_DEFAULT_PAGES.opord)
    expect(d.mission.name).toBe('')
    expect(d.clan.name).toBe('')
    expect(on(d)).toEqual([...TYPE_DEFAULT_PAGES.opord].sort())
  })
})

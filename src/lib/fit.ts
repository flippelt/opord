/**
 * O conteúdo de uma folha cabe nela: quando o corpo passa da altura (o que
 * acontece na paisagem, que tem 210 mm em vez de 297), ele é reduzido só o
 * necessário, até um mínimo. `fits(escala)` aplica a escala e diz se coube.
 */
export const MIN_FIT = 0.55

export function fitScale(fits: (scale: number) => boolean, min = MIN_FIT, steps = 9): number {
  if (fits(1)) return 1
  if (!fits(min)) return min
  let lo = min
  let hi = 1
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2
    if (fits(mid)) lo = mid
    else hi = mid
  }
  return lo
}

/** O corpo de uma folha: o filho direto que ocupa o espaço entre as faixas. */
export function sheetBody(sheet: HTMLElement): HTMLElement | null {
  for (const child of Array.from(sheet.children)) {
    if (child instanceof HTMLElement && /(^|\s)[a-z-]*-body(\s|$)/.test(child.className)) return child
  }
  return null
}

/**
 * Camada solta: fora do fluxo, por cima ou por baixo do papel (marca d'água,
 * carimbos, furos, grão). Não ocupa espaço na folha, então não conta na medida.
 */
export function isLoose(position: string): boolean {
  return position === 'absolute' || position === 'fixed'
}

/** Reduz o corpo da folha até caber; marca a folha com `data-fit` quando reduz. */
export function fitSheet(sheet: HTMLElement | null) {
  if (!sheet) return
  const body = sheetBody(sheet)
  if (!body) return
  // As camadas soltas saem da medida enquanto ela dura. O mosaico da marca
  // d'água passa da borda de propósito (a folha esconde o excesso), e o
  // scrollHeight o contava: o conteúdo encolhia até o mínimo sem precisar.
  const loose = Array.from(sheet.children)
    .filter((el): el is HTMLElement => el instanceof HTMLElement && isLoose(getComputedStyle(el).position))
    .map((el) => [el, el.style.display] as const)
  for (const [el] of loose) el.style.display = 'none'
  try {
    const fits = (scale: number) => {
      body.style.zoom = scale === 1 ? '' : String(scale)
      return sheet.scrollHeight <= sheet.clientHeight + 1
    }
    const scale = fitScale(fits)
    fits(scale)
    if (scale < 1) sheet.dataset.fit = scale.toFixed(2)
    else delete sheet.dataset.fit
  } finally {
    for (const [el, display] of loose) el.style.display = display
  }
}

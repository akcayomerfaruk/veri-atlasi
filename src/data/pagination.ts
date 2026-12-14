// Page indices are zero-based, matching the preview state.
export function pageItems(current: number, count: number) {
  const pages = new Set([0, current - 1, current, current + 1, count - 1])
  const items: (number | 'gap')[] = []
  let last = -1
  for (const page of [...pages].sort((a, b) => a - b)) {
    if (page < 0 || page >= count) continue
    if (page > last + 1) items.push('gap')
    items.push(page)
    last = page
  }
  return items
}

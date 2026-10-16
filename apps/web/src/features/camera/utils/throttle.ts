/** Limita llamadas a `fn` a una cada `intervalMs`, garantizando la última (trailing). */
export const createThrottle = <A extends unknown[]>(fn: (...args: A) => void, intervalMs: number) => {
  let last = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: A | null = null
  const call = (...args: A) => {
    const now = performance.now()
    clearTimeout(timer)
    if (now - last >= intervalMs) {
      last = now
      pending = null
      fn(...args)
      return
    }
    pending = args
    timer = setTimeout(() => {
      last = performance.now()
      if (pending) fn(...pending)
      pending = null
    }, intervalMs)
  }
  const cancel = () => {
    clearTimeout(timer)
    pending = null
  }
  return { call, cancel }
}

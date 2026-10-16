/** Une nombres de clase descartando valores falsos. */
export const cx = (...parts: readonly (string | false | null | undefined)[]): string => parts.filter(Boolean).join(" ")

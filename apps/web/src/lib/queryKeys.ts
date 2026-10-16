/** Fábrica de claves de React Query: un único lugar para invalidar/consultar. */
export const queryKeys = {
  all: ["senas"] as const,
  health: () => [...queryKeys.all, "health"] as const,
  signs: () => [...queryKeys.all, "signs"] as const,
  lexicon: () => [...queryKeys.signs(), "lexicon"] as const,
  alphabet: () => [...queryKeys.signs(), "alphabet"] as const,
  samples: () => [...queryKeys.signs(), "samples"] as const,
} as const

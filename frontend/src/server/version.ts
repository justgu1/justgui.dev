/** Commit que gerou a imagem; igual em todos os ambientes que a rodam. */
export function imageVersion(env: Record<string, string | undefined>): string {
  return env.GIT_SHA?.trim() || "dev";
}

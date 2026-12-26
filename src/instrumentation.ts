/**
 * Next.js calls register() once when a server starts and onRequestError() for every
 * error thrown while rendering or in a route handler.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { assertEnv } = await import('./lib/env')
    assertEnv()
  }
}

export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: { routerKind: string; routePath: string; routeType: string },
) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { reportError } = await import('./lib/monitoring')
  await reportError(error, { method: request.method, path: request.path.split('?')[0], route: context.routePath, kind: context.routeType })
}

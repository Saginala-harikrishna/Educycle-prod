import type { QueryClient } from '@tanstack/react-query'

const sessionChangeStorageKey = 'educycle:session-change'
const sessionChangeChannelName = 'educycle:session-change'
let sessionGeneration = 0

export function getSessionGeneration(): number {
  return sessionGeneration
}

export function isCurrentSession(generation: number): boolean {
  return generation === sessionGeneration
}

export function advanceSessionGeneration(): void {
  sessionGeneration += 1
}

export async function resetSessionQueryCache(queryClient: QueryClient): Promise<void> {
  advanceSessionGeneration()
  const cancellation = queryClient.cancelQueries()
  for (const query of queryClient.getQueryCache().getAll()) {
    query.reset()
  }
  queryClient.removeQueries({
    predicate: (query) => query.getObserversCount() === 0,
  })
  queryClient.getMutationCache().clear()
  await cancellation
}

export async function clearSessionCache(queryClient: QueryClient): Promise<void> {
  await resetSessionQueryCache(queryClient)

  if (typeof window !== 'undefined') {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(sessionChangeChannelName)
        channel.postMessage('session-changed')
        channel.close()
      } else {
        window.localStorage.setItem(
          sessionChangeStorageKey,
          `${Date.now()}-${Math.random()}`,
        )
      }
    } catch {
      try {
        window.localStorage.setItem(
          sessionChangeStorageKey,
          `${Date.now()}-${Math.random()}`,
        )
      } catch {
        // Same-tab cache isolation still applies when cross-tab APIs are blocked.
      }
    }
  }

}

export function isSessionChangeStorageKey(key: string | null): boolean {
  return key === sessionChangeStorageKey
}

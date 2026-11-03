import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  isSessionChangeStorageKey,
  resetSessionQueryCache,
} from './sessionCache'

export default function SessionCacheSync({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [sessionVersion, setSessionVersion] = useState(0)

  useEffect(() => {
    let channel: BroadcastChannel | undefined

    function clearForSessionChange() {
      void resetSessionQueryCache(queryClient)
      setSessionVersion((current) => current + 1)
    }

    function handleStorage(event: StorageEvent) {
      if (!isSessionChangeStorageKey(event.key)) return
      clearForSessionChange()
    }

    function handleChannelMessage(event: MessageEvent) {
      if (event.data === 'session-changed') clearForSessionChange()
    }

    try {
      channel = new BroadcastChannel('educycle:session-change')
      channel.addEventListener('message', handleChannelMessage)
    } catch {
      channel = undefined
    }

    window.addEventListener('storage', handleStorage)

    return () => {
      channel?.removeEventListener('message', handleChannelMessage)
      channel?.close()
      window.removeEventListener('storage', handleStorage)
    }
  }, [queryClient])

  return <Fragment key={sessionVersion}>{children}</Fragment>
}
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { queryKeys } from '../src/lib/queryKeys.ts'
import {
  clearSessionCache,
  getSessionGeneration,
  isCurrentSession,
  resetSessionQueryCache,
} from '../src/lib/sessionCache.ts'

test('listing query keys preserve pagination parameters', () => {
  const firstPage = { limit: 25, offset: 0 }
  const secondPage = { limit: 25, offset: 25 }

  assert.deepEqual(queryKeys.listings.marketplace(firstPage), [
    'listings',
    'marketplace',
    firstPage,
  ])
  assert.notDeepEqual(
    queryKeys.listings.marketplace(firstPage),
    queryKeys.listings.marketplace(secondPage),
  )
  assert.notDeepEqual(
    queryKeys.listings.mine(firstPage),
    queryKeys.listings.mine(secondPage),
  )
})

test('reference and session query keys are stable shared identities', () => {
  assert.deepEqual(queryKeys.reference.colleges, ['colleges'])
  assert.deepEqual(queryKeys.reference.categories, ['categories'])
  assert.deepEqual(queryKeys.currentUser, ['currentUser'])
  assert.deepEqual(queryKeys.cart, ['cart'])
})

test('identical resource keys deduplicate concurrent fetches', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  let requestCount = 0
  const queryFn = async () => {
    requestCount += 1
    return ['listing']
  }

  await Promise.all([
    client.fetchQuery({ queryKey: queryKeys.listings.marketplace(), queryFn }),
    client.fetchQuery({ queryKey: queryKeys.listings.marketplace(), queryFn }),
  ])

  assert.equal(requestCount, 1)
  client.clear()
})

test('session reset clears private data and updates mounted observers', async () => {
  const client = new QueryClient()
  const observer = new QueryObserver(client, {
    queryKey: queryKeys.currentUser,
    queryFn: async () => null,
    enabled: false,
  })
  const unsubscribe = observer.subscribe(() => undefined)
  client.setQueryData(queryKeys.currentUser, { id: 'user-one' })
  client.setQueryData(queryKeys.support.mine, [{ id: 'private-ticket' }])

  await resetSessionQueryCache(client)

  assert.equal(observer.getCurrentResult().data, undefined)
  assert.equal(client.getQueryData(queryKeys.support.mine), undefined)
  client.setQueryData(queryKeys.currentUser, { id: 'user-two' })
  assert.deepEqual(observer.getCurrentResult().data, { id: 'user-two' })
  unsubscribe()
  observer.destroy()
  client.clear()
})

test('a session boundary advances the mutation generation', async () => {
  const client = new QueryClient()
  const mutationSession = getSessionGeneration()
  assert.equal(isCurrentSession(mutationSession), true)

  await clearSessionCache(client)

  assert.equal(isCurrentSession(mutationSession), false)
  client.clear()
})

test('session cache reset removes unobserved private data', async () => {
  const client = new QueryClient()
  client.setQueryData(queryKeys.support.mine, [{ id: 'private-ticket' }])

  await resetSessionQueryCache(client)

  assert.equal(client.getQueryData(queryKeys.support.mine), undefined)
  client.clear()
})
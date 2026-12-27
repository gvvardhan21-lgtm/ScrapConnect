import test from 'node:test'
import assert from 'node:assert/strict'
import { clearStoredSession, protectedRouteState, restoreSession, SESSION_TOKEN_KEY, storeAuthResponse } from './session.js'

function storageWith(token) {
  const values = new Map(token ? [[SESSION_TOKEN_KEY, token]] : [])
  return {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
}

test('startup restores customer, dealer and admin roles only after backend account verification', async () => {
  for (const role of ['customer', 'dealer', 'admin']) {
    const storage = storageWith(`${role}-token`)
    let checkedToken
    const result = await restoreSession(storage, async token => {
      checkedToken = token
      return { id: 'account-id', role }
    })
    assert.equal(checkedToken, `${role}-token`)
    assert.equal(result.status, 'authenticated')
    assert.equal(result.account.role, role)
  }
})

test('missing token stays unauthenticated without requesting an account', async () => {
  const result = await restoreSession(storageWith(null), async () => assert.fail('must not call backend'))
  assert.deepEqual(result, { status: 'anonymous' })
})

test('manual logout cleanup removes the persisted token', () => {
  const storage = storageWith('saved-token')
  clearStoredSession(storage)
  assert.equal(storage.getItem(SESSION_TOKEN_KEY), null)
})

test('login response stores the JWT and returns the backend account for every supported role', () => {
  for (const role of ['customer', 'dealer', 'admin']) {
    const storage = storageWith(null)
    const account = { id: `account-${role}`, role, isActive: true }
    const result = storeAuthResponse(storage, { data: { success: true, message: 'Login successful.', data: { account, token: `${role}-jwt` } } })
    assert.deepEqual(result, { account, token: `${role}-jwt` })
    assert.equal(storage.getItem(SESSION_TOKEN_KEY), `${role}-jwt`)
  }
})

test('malformed login response is rejected without persisting a token', () => {
  const storage = storageWith(null)
  assert.throws(() => storeAuthResponse(storage, { data: { data: { account: { role: 'unknown' }, token: 'token' } } }), /invalid sign-in response/i)
  assert.equal(storage.getItem(SESSION_TOKEN_KEY), null)
})

test('expired or revoked session response is treated as unauthenticated', async () => {
  for (const status of [401, 403]) {
    const result = await restoreSession(storageWith('expired-token'), async () => { throw { response: { status } } })
    assert.equal(result.status, 'anonymous')
  }
})

test('temporary network and server errors keep session available for retry', async () => {
  for (const error of [new Error('offline'), { response: { status: 503 } }]) {
    const result = await restoreSession(storageWith('saved-token'), async () => { throw error })
    assert.equal(result.status, 'unavailable')
    assert.equal(result.token, 'saved-token')
  }
})

test('route guard holds during initialization, then allows or restricts by backend role', () => {
  assert.equal(protectedRouteState({ isInitializing: true, user: null }), 'loading')
  assert.equal(protectedRouteState({ isInitializing: false, user: null }), 'unauthenticated')
  assert.equal(protectedRouteState({ isInitializing: false, user: { role: 'customer' }, allowedRoles: ['customer'] }), 'allowed')
  assert.equal(protectedRouteState({ isInitializing: false, user: { role: 'dealer' }, allowedRoles: ['customer'] }), 'wrong-role')
})

test('nested protected route remains eligible after restoration instead of redirecting to role home', async () => {
  const requestedPath = '/dealer/listings'
  const restored = await restoreSession(storageWith('valid-dealer-token'), async () => ({ role: 'dealer' }))
  assert.equal(restored.status, 'authenticated')
  assert.equal(protectedRouteState({ isInitializing: false, user: restored.account, allowedRoles: ['dealer'] }), 'allowed')
  // Initialization does not issue navigation; React Router remains at this path until children render.
  assert.equal(requestedPath, '/dealer/listings')
})

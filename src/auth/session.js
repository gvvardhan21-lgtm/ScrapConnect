export const SESSION_TOKEN_KEY = 'scrapconnect.accessToken'
const validRoles = new Set(['customer', 'dealer', 'admin'])

export function clearStoredSession(storage) {
  storage.removeItem(SESSION_TOKEN_KEY)
}

export function storeAuthResponse(storage, response) {
  const account = response?.data?.data?.account
  const token = response?.data?.data?.token
  if (!account || !validRoles.has(account.role) || typeof token !== 'string' || !token) {
    throw new Error('ScrapConnect returned an invalid sign-in response.')
  }
  storage.setItem(SESSION_TOKEN_KEY, token)
  return { account, token }
}

export async function restoreSession(storage, verifyAccount) {
  const token = storage.getItem(SESSION_TOKEN_KEY)
  if (!token) return { status: 'anonymous' }

  try {
    const account = await verifyAccount(token)
    if (!account || !validRoles.has(account.role)) return { status: 'anonymous' }
    return { status: 'authenticated', token, account }
  } catch (error) {
    const statusCode = error.response?.status
    if (statusCode === 401 || statusCode === 403) return { status: 'anonymous' }
    return { status: 'unavailable', token }
  }
}

export function protectedRouteState({ isInitializing, user, allowedRoles }) {
  if (isInitializing) return 'loading'
  if (!user) return 'unauthenticated'
  if (allowedRoles && !allowedRoles.includes(user.role)) return 'wrong-role'
  return 'allowed'
}

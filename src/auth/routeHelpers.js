export function dashboardPath(role) {
  if (role === 'customer' || role === 'dealer' || role === 'admin') return `/${role}`
  return '/login'
}

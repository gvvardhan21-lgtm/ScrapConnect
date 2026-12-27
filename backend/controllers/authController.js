import { changePassword, login, logout, registerCustomer, registerDealer } from '../services/authService.js'

export async function customerRegistration(req, res) {
  const result = await registerCustomer(req.body)
  res.status(201).json({ success: true, message: 'Customer account created.', data: result })
}

export async function dealerRegistration(req, res) {
  const result = await registerDealer(req.body)
  res.status(201).json({ success: true, message: 'Dealer account created. Verification is pending.', data: result })
}

export async function loginAccount(req, res) {
  const result = await login(req.body)
  res.status(200).json({ success: true, message: 'Login successful.', data: result })
}

export function currentAccount(req, res) {
  res.status(200).json({ success: true, data: { account: req.auth.account } })
}

export async function logoutAccount(req, res) {
  await logout(req.auth.id)
  res.status(200).json({ success: true, message: 'Logged out. This access token has been revoked.' })
}

export async function changePasswordAccount(req, res) {
  await changePassword(req.auth.id, req.body)
  res.status(200).json({ success: true, message: 'Password changed. All existing sessions have been signed out.' })
}

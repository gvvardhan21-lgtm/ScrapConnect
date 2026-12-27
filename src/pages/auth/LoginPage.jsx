import { useState } from 'react'
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import { dashboardPath } from '../../auth/routeHelpers.js'
import { getApiErrorMessage } from '../../api/apiClient.js'
import AuthFrame from './AuthFrame.jsx'

const inputClass='w-full rounded-xl border border-border bg-white px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-deep-forest focus:ring-2 focus:ring-deep-forest/15'

export default function LoginPage() {
  const { login }=useAuth();const navigate=useNavigate();const location=useLocation()
  const [form,setForm]=useState({email:'',password:''});const [showPassword,setShowPassword]=useState(false);const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [success,setSuccess]=useState('')
  function update(event){setForm(current=>({...current,[event.target.name]:event.target.value}));setError('');setSuccess('')}
  async function submit(event){event.preventDefault();setError('');setSuccess('');if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())){setError('Enter a valid email address.');return}if(!form.password){setError('Enter your password.');return}setLoading(true);try{const account=await login({email:form.email.trim(),password:form.password});setSuccess('Signed in successfully.');const target=location.state?.from?.pathname;const home=dashboardPath(account.role);if(target&&(target===home||target.startsWith(`${home}/`)))navigate(target,{replace:true});else navigate(home,{replace:true})}catch(requestError){setError(getApiErrorMessage(requestError,'Unable to sign in. Check your details and try again.'))}finally{setLoading(false)}}
  return <AuthFrame eyebrow="Welcome back" title="Sign in to ScrapConnect" description="Use your account email and password. Your account type is verified by ScrapConnect." footer={<>New to ScrapConnect? <Link className="font-semibold text-forest hover:text-deep-forest" to="/register/customer">Create an account</Link></>}>
    {location.state?.message&&<p className="mb-4 rounded-xl bg-cream px-3.5 py-3 text-sm text-forest">{location.state.message}</p>}
    <form onSubmit={submit} className="space-y-5" noValidate>
      <label className="block text-sm font-semibold text-ink">Email address<span className="relative mt-2 block"><Mail size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input className={`${inputClass} pl-10`} type="email" name="email" autoComplete="email" value={form.email} onChange={update} placeholder="you@example.com" required/></span></label>
      <label className="block text-sm font-semibold text-ink">Password<span className="relative mt-2 block"><LockKeyhole size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input className={`${inputClass} pl-10 pr-11`} type={showPassword?'text':'password'} name="password" autoComplete="current-password" value={form.password} onChange={update} placeholder="Enter your password" required/><button type="button" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword?'Hide password':'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-forest">{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
      {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">{error}</p>}{success&&<p role="status" className="rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-700">{success}</p>}
      <Button type="submit" disabled={loading} className="w-full !py-3.5">{loading?<><LoaderCircle size={17} className="animate-spin"/> Signing in…</>:'Sign in'}</Button>
    </form>
  </AuthFrame>
}

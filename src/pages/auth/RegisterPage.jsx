import { useState } from 'react'
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import { dashboardPath } from '../../auth/routeHelpers.js'
import { getApiErrorMessage } from '../../api/apiClient.js'
import AuthFrame from './AuthFrame.jsx'

const inputClass='w-full rounded-xl border border-border bg-white px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-deep-forest focus:ring-2 focus:ring-deep-forest/15'

export default function RegisterPage({ role='customer' }) {
  const dealer=role==='dealer';const {registerCustomer,registerDealer}=useAuth();const navigate=useNavigate()
  const [form,setForm]=useState({name:'',businessName:'',email:'',phone:'',password:'',confirmPassword:''});const [showPassword,setShowPassword]=useState(false);const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [success,setSuccess]=useState('')
  function update(event){setForm(current=>({...current,[event.target.name]:event.target.value}));setError('');setSuccess('')}
  async function submit(event){event.preventDefault();setError('');setSuccess('');if(form.name.trim().length<2){setError('Enter your full name.');return}if(dealer&&form.businessName.trim().length<2){setError('Enter your business name.');return}if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())){setError('Enter a valid email address.');return}if(dealer&&form.phone.trim().length<7){setError('Enter a valid phone number.');return}if(form.password.length<8){setError('Password must be at least 8 characters.');return}if(new TextEncoder().encode(form.password).length>72){setError('Password must be 72 bytes or fewer.');return}if(form.password!==form.confirmPassword){setError('The passwords do not match.');return}setLoading(true);try{const account=dealer?await registerDealer({businessName:form.businessName.trim(),contactName:form.name.trim(),email:form.email.trim(),phone:form.phone.trim(),password:form.password}):await registerCustomer({name:form.name.trim(),email:form.email.trim(),password:form.password});setSuccess('Account created. Redirecting to your dashboard…');navigate(dashboardPath(account.role),{replace:true})}catch(requestError){setError(getApiErrorMessage(requestError,'Unable to create the account. Please check your details.'))}finally{setLoading(false)}}
  const field=(label,name,type='text',placeholder='',autoComplete='')=><label key={name} className="block text-sm font-semibold text-ink">{label}<span className="relative mt-2 block">{name==='email'?<Mail size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/>:name==='name'||name==='businessName'?<UserRound size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/>:null}<input className={`${inputClass} ${name==='email'||name==='name'||name==='businessName'?'pl-10':''}`} type={type} name={name} autoComplete={autoComplete} value={form[name]} onChange={update} placeholder={placeholder} required/></span></label>
  return <AuthFrame eyebrow={dealer?'Dealer account':'Customer account'} title={dealer?'Join as a dealer':'Create your account'} description={dealer?'Connect your recycling business with customers nearby.':'List recyclable materials and compare offers from local dealers.'} footer={<>Already have an account? <Link className="font-semibold text-forest hover:text-deep-forest" to="/login">Sign in</Link></>}>
    <div className="mb-5 grid grid-cols-2 rounded-xl bg-paper p-1 text-xs font-semibold"><Link to="/register/customer" className={`rounded-lg px-3 py-2.5 text-center ${!dealer?'bg-white text-forest shadow-sm':'text-muted hover:text-forest'}`}>Customer</Link><Link to="/register/dealer" className={`rounded-lg px-3 py-2.5 text-center ${dealer?'bg-white text-forest shadow-sm':'text-muted hover:text-forest'}`}>Dealer</Link></div>
    <form onSubmit={submit} className="space-y-4" noValidate>
      {dealer&&field('Business name','businessName','text','Your recycling business','organization')}
      {field(dealer?'Contact full name':'Full name','name','text','Your name','name')}
      {field('Email address','email','email','you@example.com','email')}
      {dealer&&field('Phone number','phone','tel','+91 98765 43210','tel')}
      <label className="block text-sm font-semibold text-ink">Password<span className="relative mt-2 block"><LockKeyhole size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input className={`${inputClass} pl-10 pr-11`} type={showPassword?'text':'password'} name="password" autoComplete="new-password" value={form.password} onChange={update} placeholder="At least 8 characters" required/><button type="button" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword?'Hide password':'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-forest">{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
      <label className="block text-sm font-semibold text-ink">Confirm password<input className={`${inputClass} mt-2`} type="password" name="confirmPassword" autoComplete="new-password" value={form.confirmPassword} onChange={update} placeholder="Re-enter your password" required/></label>
      {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">{error}</p>}{success&&<p role="status" className="rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-700">{success}</p>}
      <Button type="submit" disabled={loading} className="w-full !py-3.5">{loading?<><LoaderCircle size={17} className="animate-spin"/> Creating account…</>:'Create account'}</Button>
      <p className="text-center text-[11px] leading-5 text-muted">By creating an account, you agree to use ScrapConnect responsibly.</p>
    </form>
  </AuthFrame>
}

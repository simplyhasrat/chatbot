import { useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ArrowRight, Leaf, LoaderCircle, X } from 'lucide-react';
import { BrandMark } from './Artwork';
import { SageWordmark } from './Landing';

interface AuthScreenProps {
  client: SupabaseClient;
  initialError?: string;
  onClose: () => void;
}

export function AuthScreen({ client, initialError = '', onClose }: AuthScreenProps) {
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      if (creatingAccount) {
        const { data, error: authError } = await client.auth.signUp({ email, password });
        if (authError) throw authError;
        if (!data.session) setMessage('Check your email for a confirmation link to finish creating your account.');
      } else {
        const { error: authError } = await client.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return <section className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title"
    onMouseDown={event => event.stopPropagation()}>
      <button className="auth-close" onClick={onClose} aria-label="Close sign-in"><X size={18}/></button>
      <div className="landing-brand auth-brand"><BrandMark/><SageWordmark/></div>
      <p className="auth-eyebrow">Your private workspace</p>
      <h1 id="auth-title">{creatingAccount ? 'Create your account' : 'Welcome back'}</h1>
      <p className="auth-description">Sign in to continue to your document workspace.</p>
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="auth-email">Email address</label>
        <input id="auth-email" type="email" autoComplete="email" required value={email}
          onChange={event => setEmail(event.target.value)} />
        <label htmlFor="auth-password">Password</label>
        <input id="auth-password" type="password" autoComplete={creatingAccount ? 'new-password' : 'current-password'}
          minLength={creatingAccount ? 8 : undefined} required value={password}
          onChange={event => setPassword(event.target.value)} />
        {(error || initialError) && <p className="auth-feedback error" role="alert">{error || initialError}</p>}
        {message && <p className="auth-feedback success" role="status">{message}</p>}
        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? <LoaderCircle size={17} className="auth-spinner"/> : <>{creatingAccount ? 'Create account' : 'Sign in'} <ArrowRight size={17}/></>}
        </button>
      </form>
      <p className="auth-switch">
        {creatingAccount ? 'Already have an account?' : 'New to Sage?'}
        <button type="button" onClick={() => {
          setCreatingAccount(value => !value);
          setError('');
          setMessage('');
        }}>{creatingAccount ? 'Sign in' : 'Create an account'}</button>
      </p>
      <p className="auth-security"><Leaf size={14}/> Secure sign-in powered by Supabase</p>
    </section>;
}

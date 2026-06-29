import { useState, type FormEvent } from 'react';
import { ArrowRight, Bot, Cloud, Database, ShieldCheck } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/logo';
import { Button, Field, Input } from '@/components/ui';
import { useAuth } from '@/lib/auth';

export function AuthPage() {
  const { authenticated, setup, login, bootstrap } = useAuth();
  const navigate = useNavigate();
  const firstRun = setup?.initialized === false;
  const [form, setForm] = useState({ name: '', email: '', password: '', bootstrapToken: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  if (authenticated) return <Navigate to="/" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true); setError('');
    try {
      if (firstRun) await bootstrap(form);
      else await login(form.email, form.password);
      navigate(firstRun ? '/onboarding' : '/');
    } catch (nextError) { setError(nextError instanceof Error ? nextError.message : 'Authentication failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="auth-layout">
      <section className="auth-showcase">
        <Logo />
        <div className="auth-message"><span>Autonomous SEO Intelligence</span><h1>See the market.<br />Improve the site.<br />Prove the result.</h1><p>One calm control plane for competitor intelligence, content, infrastructure, local AI, and measurable SEO execution.</p></div>
        <div className="auth-features">
          <div><Bot size={18} /><span><strong>Built-in AI agent</strong><small>Ask, analyze and execute safely</small></span></div>
          <div><Database size={18} /><span><strong>Your data stays yours</strong><small>PostgreSQL, local models and self-hosting</small></span></div>
          <div><Cloud size={18} /><span><strong>Multi-server control</strong><small>Deploy and monitor remote sites</small></span></div>
          <div><ShieldCheck size={18} /><span><strong>Approval-aware automation</strong><small>Autonomous without losing control</small></span></div>
        </div>
        <footer>Created by Mohamed Yazeed Faumy</footer>
      </section>
      <section className="auth-form-wrap">
        <form className="auth-form" onSubmit={submit}>
          <div className="auth-form-head"><span>{firstRun ? 'First installation' : 'Welcome back'}</span><h2>{firstRun ? 'Create the owner account' : 'Sign in to SearchWeave OS'}</h2><p>{firstRun ? 'This account controls the first workspace and system onboarding.' : 'Continue managing your SEO intelligence workspace.'}</p></div>
          {firstRun ? <Field label="Your name" required><Input autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Mohamed Yazeed Faumy" required /></Field> : null}
          <Field label="Email address" required><Input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" required /></Field>
          <Field label="Password" required hint={firstRun ? 'Use at least 12 characters.' : undefined}><Input type="password" autoComplete={firstRun ? 'new-password' : 'current-password'} minLength={firstRun ? 12 : undefined} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></Field>
          {firstRun ? <Field label="Bootstrap token" hint="Printed by the Docker installer"><Input value={form.bootstrapToken} onChange={(event) => setForm({ ...form, bootstrapToken: event.target.value })} placeholder="Optional when disabled in server settings" /></Field> : null}
          {error ? <p className="form-banner form-banner-error">{error}</p> : null}
          <Button size="lg" loading={loading} type="submit">{firstRun ? 'Create workspace' : 'Sign in'} <ArrowRight size={17} /></Button>
          <p className="auth-legal">By continuing, you confirm that you are authorized to manage the connected websites and infrastructure.</p>
        </form>
      </section>
    </div>
  );
}

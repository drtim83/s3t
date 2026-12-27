import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Zap, Mail, Lock, Eye, EyeOff, ArrowRight, FlaskConical } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { isFirebaseConfigured } from '../../lib/firebase';
import { isDemoCredentials } from '../../lib/demoSandbox';
import { useToast } from '../../store';
import { Spinner } from '../../components/ui/Spinner';

export function LoginPage() {
  const { signIn, enterDemoMode } = useAuth();
  const { success, error: toastError } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const isDemo = isDemoCredentials(email, password);
    if (!email.trim()) errs.email = 'Email or username is required';
    else if (!isDemo && !email.includes('@')) errs.email = 'Enter a valid email address (or Demo / demo)';
    if (!password) errs.password = 'Password is required';
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setErrors({});
    setLoading(true);
    try {
      await signIn(email, password);
      if (isDemo) {
        success('Demo Sandbox ready', 'Signed in as Demo (local browser sandbox).');
      } else {
        success('Welcome back!', 'Signed in successfully.');
      }
      navigate('/dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      toastError('Sign in failed', msg);
    } finally {
      setLoading(false);
    }
  }

  function handleLaunchDemo() {
    enterDemoMode();
    success('Demo Sandbox ready', 'Signed in as Demo (local browser sandbox).');
    navigate('/dashboard');
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel */}
      <div className="hidden lg:flex w-1/2 bg-muted relative overflow-hidden flex-col justify-between p-12">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            background: 'radial-gradient(ellipse at 30% 50%, var(--primary) 0%, transparent 60%)',
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-sm shrink-0">
            <Zap className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <div className="text-foreground font-bold text-lg leading-tight">S3T</div>
            <div className="text-muted-foreground text-xs leading-tight">Solutioning, Sizing and Scoping Tool</div>
          </div>
        </div>
        <div className="relative z-10 space-y-6">
          <h1 className="text-4xl font-bold text-foreground leading-tight">
            Enterprise project<br />management,{' '}
            <span className="text-primary">redefined.</span>
          </h1>
          <p className="text-muted-foreground text-lg leading-relaxed">
            From WBS to Gantt charts, AI-powered scope parsing to real-time collaboration —
            everything your team needs in one platform.
          </p>
          <div className="flex flex-wrap gap-3">
            {['WBS Editor', 'Gantt Charts', 'AI SOW Parser', 'Real-time Comments', 'Role-based Access'].map((f) => (
              <span key={f} className="badge-brand text-xs px-3 py-1">{f}</span>
            ))}
          </div>
        </div>
        <div className="relative z-10 text-gray-600 text-sm">© 2026 S3T · Dr Ming Chan Tok</div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md space-y-8 animate-slide-up">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-sm shrink-0">
              <Zap className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <div className="text-foreground font-bold text-lg leading-tight">S3T</div>
              <div className="text-muted-foreground text-xs leading-tight">Solutioning, Sizing and Scoping Tool</div>
            </div>
          </div>

          <div>
            <h2 className="text-3xl font-bold text-foreground">Sign in</h2>
            <p className="text-muted-foreground mt-2">Access your project workspace</p>
          </div>

          {/* Interactive Demo Sandbox */}
          <div className="card p-4 border-amber-500/30 bg-amber-500/5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0 mt-0.5">
                <FlaskConical className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground uppercase tracking-widest">Interactive Demo Account</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Sign in with <span className="font-mono font-semibold text-foreground">demo</span> / <span className="font-mono font-semibold text-foreground">demo</span> or enter in one click. Pre-loaded with 5 simulation projects: 3-Yr Data Migration, 12-Mo ML, 3-Mo Gen AI Pilot, 18-Mo Data Governance, and 9-Mo Agentic AI.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleLaunchDemo}
                className="btn-primary flex-1 justify-center text-xs py-2.5 font-semibold"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                Enter Demo Account (1-Click)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('demo');
                  setPassword('demo');
                  setErrors({});
                }}
                className="btn-secondary text-xs py-2.5 px-3 whitespace-nowrap"
              >
                Fill demo / demo
              </button>
            </div>
          </div>

          {/* Firebase Test Accounts Quick Login */}
          {isFirebaseConfigured && (
            <div className="card p-4 border-brand-500/20 bg-brand-500/5 space-y-3">
              <p className="text-xs font-semibold text-foreground uppercase tracking-widest">Firebase Test Accounts</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { role: 'Admin', email: 'admin@s3t-demo.com' },
                  { role: 'Pre Sales Solution Architect', email: 'user@s3t-demo.com' },
                  { role: 'Approver', email: 'approver@s3t-demo.com' },
                  { role: 'Auditor', email: 'auditor@s3t-demo.com' }
                ].map(acc => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword('Test1234!');
                      setErrors({});
                    }}
                    className="text-left p-2 rounded-lg border border-border hover:border-brand-500/50 hover:bg-brand-500/10 transition-colors"
                  >
                    <p className="text-xs font-bold text-foreground">{acc.role}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{acc.email}</p>
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground mt-1 text-right">Password: Test1234!</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="label">Email or Username</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/80" />
                <input
                  id="email"
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com or Demo"
                  className={`input pl-10 ${errors.email ? 'input-error' : ''}`}
                  autoComplete="username"
                />
              </div>
              {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="label mb-0">Password</label>
                <Link to="/auth/forgot-password" className="text-xs text-primary hover:text-primary/80 transition-colors">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/80" />
                <input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`input pl-10 pr-10 ${errors.password ? 'input-error' : ''}`}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/80 hover:text-foreground transition-colors"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password}</p>}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full justify-center btn-lg"
            >
              {loading ? <Spinner size="sm" /> : (
                <>Sign in <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>

          <p className="text-center text-muted-foreground/80 text-sm">
            Don&apos;t have an account?{' '}
            <Link to="/auth/signup" className="text-primary hover:text-primary/80 font-medium transition-colors">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

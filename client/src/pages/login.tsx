import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { ApiRequestError } from '@/api/client';
import { AuthLayout, DemoNote } from '@/components/auth-layout';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { useAuth, useLogin } from '@/hooks/use-auth';

/** Only same-site paths, so ?next= can't send people to another website. */
export function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export function LoginPage() {
  const { user } = useAuth();
  const login = useLogin();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;

  const error = login.error instanceof ApiRequestError ? login.error.message : undefined;

  return (
    <AuthLayout
      title="Log in"
      intro="Use your XYZ College email."
      aside={
        <DemoNote>
          <p>
            70 students have demo accounts. Log in as{' '}
            <span className="font-semibold whitespace-nowrap text-foreground">
              22cs001@xyzcollege.edu.in
            </span>{' '}
            or change the number, e.g. 22ec014 or 22me003.
          </p>
          <p>
            The password is <span className="font-semibold text-foreground">student123</span>.
          </p>
        </DemoNote>
      }
    >
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          login.mutate({ email, password });
        }}
      >
        <FormField
          label="College email"
          type="email"
          autoComplete="username"
          inputMode="email"
          placeholder="22cs001@xyzcollege.edu.in"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            login.reset();
          }}
          required
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            login.reset();
          }}
          error={error}
          required
        />
        <Button type="submit" disabled={login.isPending} className="h-12 text-base">
          {login.isPending ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
      <p className="mt-6 text-center text-muted-foreground">
        New here?{' '}
        <Link
          to="/signup"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}

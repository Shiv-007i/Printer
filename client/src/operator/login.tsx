import { useState } from 'react';
import { Navigate } from 'react-router';
import { ApiRequestError } from '@/api/client';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { useOperator, useOperatorLogin } from './api';

export function OperatorLoginPage() {
  const { user } = useOperator();
  const login = useOperatorLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  if (user) return <Navigate to="/" replace />;
  const error = login.error instanceof ApiRequestError ? login.error.message : undefined;

  return (
    <div className="grid min-h-dvh bg-foreground lg:grid-cols-[1fr_minmax(26rem,32rem)]">
      <section className="flex flex-col justify-between gap-10 p-8 text-background sm:p-12">
        <span className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
          <img src="/favicon.svg" alt="" className="size-8" />
          CampusPrint
          <span className="rounded-md bg-background/10 px-2 py-0.5 text-sm font-semibold">
            Shop counter
          </span>
        </span>
        <div className="max-w-lg">
          <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">
            Keep the printers running.
          </h1>
          <p className="mt-4 text-lg text-background/75">
            See every printer, its paper and the queue as it happens. Refill trays when they run
            out, and open or close printers.
          </p>
        </div>
        <p className="text-sm text-background/60">
          For XYZ College print shop staff only. Students order on the student site.
        </p>
      </section>
      <main className="flex items-center bg-background px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <h2 className="text-3xl font-extrabold tracking-[-0.02em]">Staff sign-in</h2>
          <form
            noValidate
            className="mt-8 grid gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              login.mutate({ email, password });
            }}
          >
            <FormField
              label="Staff email"
              type="email"
              autoComplete="username"
              placeholder="operator1@xyzcollege.edu.in"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                login.reset();
              }}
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
            />
            <Button type="submit" disabled={login.isPending} className="h-12 text-base">
              {login.isPending ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
          <div className="mt-8 rounded-xl bg-secondary p-4 text-sm text-muted-foreground">
            Demo: sign in as{' '}
            <span className="font-semibold text-foreground">operator1@xyzcollege.edu.in</span> with
            password <span className="font-semibold text-foreground">operator123</span>.
          </div>
        </div>
      </main>
    </div>
  );
}

import { PASSWORD_MIN } from '@campusprint/shared';
import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { ApiRequestError } from '@/api/client';
import { AuthLayout, DemoNote } from '@/components/auth-layout';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { useAuth, useSignup } from '@/hooks/use-auth';

/** Server error codes that belong to one field, so the message shows under it. */
const FIELD_FOR_CODE: Record<string, 'rollNumber' | 'email' | 'password'> = {
  ROLL_NOT_FOUND: 'rollNumber',
  ACCOUNT_EXISTS: 'rollNumber',
  EMAIL_MISMATCH: 'email',
};

export function SignupPage() {
  const { user } = useAuth();
  const signup = useSignup();
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (user) return <Navigate to="/" replace />;

  const err = signup.error instanceof ApiRequestError ? signup.error : undefined;
  const field = err ? (FIELD_FOR_CODE[err.code] ?? 'password') : undefined;
  const errorFor = (name: string) => (field === name ? err?.message : undefined);

  return (
    <AuthLayout
      title="Create your account"
      intro="We check your roll number against the college records."
      aside={
        <DemoNote>
          <p>These students are in the records but haven't signed up yet:</p>
          <p className="font-semibold text-foreground">
            22CS008, 22CS016, 22EC004, 22EC012, 22EC020, 22ME008, 22ME016, 22CE004, 22CE012, 22CE020
          </p>
          <p>Their college email is the roll number at xyzcollege.edu.in.</p>
        </DemoNote>
      }
    >
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          signup.mutate({ rollNumber, email, password });
        }}
      >
        <FormField
          label="Roll number"
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="22CS008"
          value={rollNumber}
          onChange={(e) => {
            setRollNumber(e.target.value);
            signup.reset();
          }}
          error={errorFor('rollNumber')}
          required
        />
        <FormField
          label="College email"
          type="email"
          autoComplete="username"
          inputMode="email"
          placeholder="22cs008@xyzcollege.edu.in"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            signup.reset();
          }}
          error={errorFor('email')}
          required
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN} characters.`}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            signup.reset();
          }}
          error={errorFor('password')}
          required
        />
        <Button type="submit" disabled={signup.isPending} className="h-12 text-base">
          {signup.isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <p className="mt-6 text-center text-muted-foreground">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}

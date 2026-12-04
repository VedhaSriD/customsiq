'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import { api, ApiClientError } from '@/lib/api';

export default function RegisterPage() {
  const { user, loading: authLoading, register } = useAuth();
  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteRequired, setInviteRequired] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    inviteCode?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .authConfig()
      .then((cfg) => {
        if (active) setInviteRequired(cfg.inviteRequired);
      })
      .catch(() => {
        // Default to false if config endpoint is unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace('/dashboard');
    }
  }, [authLoading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors: {
      name?: string;
      email?: string;
      password?: string;
      inviteCode?: string;
    } = {};

    if (!name.trim()) {
      errors.name = 'Full name is required.';
    }
    if (!email.trim() || !email.includes('@')) {
      errors.email = 'Please enter a valid email address.';
    }
    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }
    if (inviteRequired && !inviteCode.trim()) {
      errors.inviteCode = 'Invite code is required.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await register(
        name.trim(),
        email.trim(),
        password,
        inviteRequired ? inviteCode.trim() : undefined
      );
      router.replace('/dashboard');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError('Unable to create account. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-sand px-4 py-12">
      <Card className="w-full max-w-md p-7">
        <div className="mb-6 flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-flare font-serif text-xl font-bold text-sand-50"
            aria-hidden="true"
          >
            C
          </span>
          <div>
            <h1 className="text-2xl font-bold text-espresso">
              Create CustomsIQ Account
            </h1>
            <p className="text-xs text-espresso-700">
              For importers, exporters, and CHA staff
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Full Name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
            placeholder="Aarav Mehta"
          />
          {inviteRequired && (
            <Input
              label="Invite code"
              type="text"
              autoComplete="off"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              error={fieldErrors.inviteCode}
              placeholder="Enter your invite code"
            />
          )}

          <Input
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            placeholder="you@company.com"
          />

          <Input
            label="Password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            hint="Minimum 8 characters"
            placeholder="Choose a strong password"
          />

          {formError && (
            <div
              className="rounded-lg bg-flare px-3 py-2 text-xs font-semibold text-sand-50"
              role="alert"
            >
              {formError}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            className="w-full"
          >
            Create account
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-espresso-700">
          Already registered?{' '}
          <Link
            href="/login"
            className="font-semibold text-espresso underline hover:text-flare focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
          >
            Sign in
          </Link>
        </p>
      </Card>
    </main>
  );
}

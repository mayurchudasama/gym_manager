import {zodResolver} from '@hookform/resolvers/zod';
import {useState} from 'react';
import {useForm} from 'react-hook-form';

import {ApiError} from '../api/api-error';
import {useSessionStore} from '../store/session.store';
import {loginSchema, type LoginValues} from '../validation/login';

const SERVER_ERRORS: Record<string, string> = {
  wrongCredentials: 'auth.errors.wrong',
  accountDisabled: 'auth.errors.accountDisabled',
  gymDisabled: 'auth.errors.gymDisabled',
  tooManyAttempts: 'auth.errors.tooMany',
};

/** Translation key for a failed sign-in. */
export function loginErrorKey(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.isNetworkError) return 'auth.errors.offline';
    if (error.code && SERVER_ERRORS[error.code]) return SERVER_ERRORS[error.code];
  }
  return 'auth.errors.failed';
}

/** Sign-in screen: the gym owner's username and password, created by the administrator in the CMS. */
export function useLoginForm() {
  const signIn = useSessionStore(state => state.signIn);
  const notice = useSessionStore(state => state.notice);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<LoginValues>({resolver: zodResolver(loginSchema), defaultValues: {username: '', password: ''}, mode: 'onSubmit'});

  const submit = form.handleSubmit(async values => {
    setError(null);
    try {
      await signIn(values.username, values.password);
    } catch (e) {
      setError(loginErrorKey(e));
    }
  });

  return {control: form.control, errors: form.formState.errors, busy: form.formState.isSubmitting, error, notice, submit};
}


'use client';

import { useRef, useState, type FormEvent } from 'react';

type Result = { error?: { message?: string | null } | null };

export function useAuthSubmission() {
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const submitting = useRef(false);

  async function submit(
    event: FormEvent<HTMLFormElement>,
    request: (form: FormData) => Promise<Result>,
    success: string,
    onSuccess?: () => void,
  ) {
    event.preventDefault();
    if (submitting.current || !event.currentTarget.reportValidity()) return;
    const form = new FormData(event.currentTarget);
    setMessage('');
    setFailed(false);
    submitting.current = true;
    setIsSubmitting(true);
    try {
      const result = await request(form);
      if (result.error) {
        setFailed(true);
        setMessage(result.error.message || 'We could not complete that request. Please try again.');
        return;
      }
      setMessage(success);
      onSuccess?.();
    } catch {
      setFailed(true);
      setMessage(
        'We could not connect. Check your connection and try again. Your entries are still here.',
      );
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  return { message, isSubmitting, failed, submit };
}

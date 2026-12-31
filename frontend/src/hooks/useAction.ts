import { useState } from 'react';
import { useToast } from '../context/ToastContext';

/** Runs an async action with a busy flag and success / error messages. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const notify = useToast();

  async function run(action: () => Promise<unknown>, success?: string) {
    setBusy(true);
    setError('');
    try {
      await action();
      if (success) notify(success);
      return true;
    } catch (e) {
      setError((e as Error).message);
      notify((e as Error).message, 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run };
}

import { useCallback, useEffect, useState } from 'react';
import { fetchPendingProviderApprovalsCount } from '@/features/admin/admin-registrations-api';

const listeners = new Set<() => void>();

export function notifyPendingApprovalsChanged() {
  listeners.forEach((listener) => listener());
}

export function usePendingProviderApprovalsCount() {
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    try {
      setCount(await fetchPendingProviderApprovalsCount());
    } catch {
      setCount(0);
    }
  }, []);

  useEffect(() => {
    refresh();
    listeners.add(refresh);
    return () => {
      listeners.delete(refresh);
    };
  }, [refresh]);

  return { count, refresh };
}

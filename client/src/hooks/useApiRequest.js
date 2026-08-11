import { useCallback, useEffect, useRef, useState } from 'react';

function isAbortError(error) {
  return error?.name === 'AbortError';
}

export default function useApiRequest(request, options = {}) {
  const { enabled = true, initialData = null, pollMs = 0, onError, requestKey = '' } = options;
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState(null);
  const requestRef = useRef(request);
  const onErrorRef = useRef(onError);
  const controllerRef = useRef(null);
  const timerRef = useRef(null);
  const mountedRef = useRef(true);
  const sequenceRef = useRef(0);

  useEffect(() => {
    requestRef.current = request;
    onErrorRef.current = onError;
  }, [request, onError]);

  const execute = useCallback(async ({ silent = false } = {}) => {
    const sequence = ++sequenceRef.current;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    if (!silent && mountedRef.current) setLoading(true);
    try {
      const result = await requestRef.current({ signal: controller.signal });
      if (mountedRef.current && sequence === sequenceRef.current) {
        setData(result);
        setError(null);
      }
      return result;
    } catch (requestError) {
      if (!isAbortError(requestError) && mountedRef.current && sequence === sequenceRef.current) {
        setError(requestError);
        onErrorRef.current?.(requestError);
      }
      return undefined;
    } finally {
      if (mountedRef.current && sequence === sequenceRef.current && !silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (enabled) execute();
    return () => {
      mountedRef.current = false;
      controllerRef.current?.abort();
      clearTimeout(timerRef.current);
    };
  }, [enabled, execute, requestKey]);

  useEffect(() => {
    if (!enabled || !pollMs) return undefined;
    let cancelled = false;
    const schedule = () => {
      timerRef.current = setTimeout(async () => {
        if (cancelled) return;
        await execute({ silent: true });
        if (!cancelled) schedule();
      }, pollMs);
    };
    schedule();
    return () => {
      cancelled = true;
      clearTimeout(timerRef.current);
    };
  }, [enabled, execute, pollMs]);

  return { data, setData, loading, error, enabled, refresh: execute };
}

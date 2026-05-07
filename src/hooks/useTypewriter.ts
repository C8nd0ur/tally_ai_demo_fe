import { useRef, useCallback } from 'react';

export function useTypewriter(onTick: (text: string) => void) {
  const queueRef    = useRef('');
  const runningRef  = useRef(false);
  const endedRef    = useRef(false);
  const resolveRef  = useRef<(() => void) | null>(null);
  const textRef     = useRef('');

  const tick = useCallback(() => {
    if (!queueRef.current.length) {
      runningRef.current = false;
      if (endedRef.current && resolveRef.current) {
        resolveRef.current();
        resolveRef.current = null;
      }
      return;
    }
    const step = queueRef.current.length > 20 ? 2 : 1;
    textRef.current += queueRef.current.slice(0, step);
    queueRef.current = queueRef.current.slice(step);
    onTick(textRef.current);
    const delay = queueRef.current.length > 50 ? 6 : 12;
    setTimeout(tick, delay);
  }, [onTick]);

  const push = useCallback((chunk: string) => {
    queueRef.current += chunk;
    if (!runningRef.current) {
      runningRef.current = true;
      setTimeout(tick, 12);
    }
  }, [tick]);

  const finish = useCallback((): Promise<void> => {
    endedRef.current = true;
    return new Promise(resolve => {
      if (!runningRef.current && !queueRef.current.length) resolve();
      else resolveRef.current = resolve;
    });
  }, []);

  const reset = useCallback(() => {
    queueRef.current   = '';
    runningRef.current = false;
    endedRef.current   = false;
    resolveRef.current = null;
    textRef.current    = '';
  }, []);

  return { push, finish, reset };
}

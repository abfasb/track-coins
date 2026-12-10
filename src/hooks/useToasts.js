import { useCallback, useRef, useState } from 'react';

export function useToasts() {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((toast) => {
    counter.current += 1;
    const id = counter.current;
    setToasts((list) => [...list, { id, ...toast }]);
    const ttl = toast.duration ?? 4200;
    window.setTimeout(() => {
      setToasts((list) => list.filter((t) => t.id !== id));
    }, ttl);
  }, []);

  return { toasts, push, dismiss };
}
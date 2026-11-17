import { useEffect, useState } from 'react';

/**
 * Retrasa la aparición de indicadores de carga/skeletons para evitar
 * parpadeos molestos cuando el servidor responde rápido o la vista está vacía.
 */
export function useDelayedLoading(isLoading: boolean, delayMs = 180): boolean {
  const [showLoading, setShowLoading] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      const resetTimer = setTimeout(() => setShowLoading(false), 0);
      return () => clearTimeout(resetTimer);
    }

    const timer = setTimeout(() => {
      setShowLoading(true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [isLoading, delayMs]);

  return isLoading && showLoading;
}

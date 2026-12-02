import { useCallback, useEffect, useRef, useState } from "react";

export default function useToast(duration = 5000) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const showToast = useCallback(
    (message, undo) => {
      window.clearTimeout(timer.current);
      setToast({ message, undo });
      timer.current = window.setTimeout(() => setToast(null), duration);
    },
    [duration]
  );

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { toast, showToast, dismissToast };
}
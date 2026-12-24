import { useEffect, useRef, useState } from "react";
import { errorText } from "./messages.js";

/**
 * Loads data for a page. `key` names what is loaded (e.g. the URL); the data
 * loads again when it changes or when `reload` is called.
 */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let active = true;
    loadRef
      .current()
      .then((value) => {
        if (!active) return;
        setData(value);
        setError("");
      })
      .catch((e: unknown) => {
        if (active) setError(errorText(e));
      });
    return () => {
      active = false;
    };
  }, [key, version]);

  return { data, error, reload: () => setVersion((v) => v + 1), setData };
}

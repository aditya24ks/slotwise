// src/useFetch.js
// Topic: Unit IV & V - Custom Hook + Side Effects + Client vs Server State (CO5)
// Reusable hook for fetching server data with loading, error, and manual reload.
//
// Viva note on useEffect vs React Query:
// - Raw useEffect does not cache across mounts or sync in the background.
// - Libraries like React Query / TanStack Query automate caching and background refetch.
// - In Next.js App Router, initial SSR loads from PostgreSQL on the server and
//   this hook handles interactive client-side reloads with AbortController cleanup.

import { useCallback, useEffect, useState } from "react";

export function useFetch(loader, enabled = true) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const reload = useCallback(
    async (signal) => {
      if (!enabled) return;
      setLoading(true);
      setError("");
      try {
        const result = await loader(signal);
        if (result && result.ok === false) {
          setError(result.data?.message || "Failed to load data.");
          return;
        }
        setData(result?.data ?? result);
      } catch (err) {
        if (err?.name !== "AbortError") {
          setError(err?.message || "Network error while fetching data.");
        }
      } finally {
        setLoading(false);
      }
    },
    [loader, enabled]
  );

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const controller = new AbortController();

    Promise.resolve(loader(controller.signal))
      .then((result) => {
        if (cancelled) return;
        if (result && result.ok === false) {
          setError(result.data?.message || "Failed to load data.");
        } else {
          setError("");
          setData(result?.data ?? result);
        }
      })
      .catch((err) => {
        if (!cancelled && err?.name !== "AbortError") {
          setError(err?.message || "Network error while fetching data.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [loader, enabled]);

  return { data, loading, error, reload };
}

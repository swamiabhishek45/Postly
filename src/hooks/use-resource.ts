"use client";

import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "@/lib/api/client";

interface ResourceState<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
}

/** Minimal async loader with loading / error / reload, without pulling in a data library. */
export function useResource<T>(load: () => Promise<T>, deps: React.DependencyList) {
  const [state, setState] = useState<ResourceState<T>>({ data: undefined, error: null, loading: true });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let active = true;
    load().then(
      (data) => active && setState({ data, error: null, loading: false }),
      (error) => active && setState((s) => ({ ...s, error: errorMessage(error), loading: false })),
    );
    return () => {
      active = false;
    };
    // `load` is recreated every render; callers list its real inputs in `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    setNonce((n) => n + 1);
  }, []);

  const setData = useCallback((update: T | undefined | ((current: T | undefined) => T | undefined)) => {
    setState((s) => ({
      ...s,
      data: typeof update === "function" ? (update as (current: T | undefined) => T | undefined)(s.data) : update,
    }));
  }, []);

  return { ...state, setData, reload };
}

import { useEffect, useState, useCallback } from 'react';
import api, { errMsg } from '../services/api';

export default function useFetch(url) {
  const [state, setState] = useState({ data: null, loading: !!url, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) return undefined;
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    api.get(url)
      .then((r) => live && setState({ data: r.data, loading: false, error: null }))
      .catch((e) => live && setState({ data: null, loading: false, error: errMsg(e) }));
    return () => { live = false; };
  }, [url, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

import { useEffect, useState } from 'react';
import { loadAllOptions, loadOptions, type Option } from '../api/options';
import type { OptionsKey } from '../modules/catalog';

export function useOptions(keys: OptionsKey[]) {
  const [options, setOptions] = useState<Partial<Record<OptionsKey, Option[]>>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void loadAllOptions(keys).then((data) => {
      if (!cancelled) {
        setOptions(data);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys.join('|')]);

  return { options, loading };
}

export function useOptionList(key: OptionsKey) {
  const [options, setOptions] = useState<Option[]>([]);
  useEffect(() => {
    void loadOptions(key).then(setOptions);
  }, [key]);
  return options;
}

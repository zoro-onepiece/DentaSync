import { useEffect, useState } from 'react';
import api from './api.js';

/**
 * Reads the clinic's feature flags (tenant-scoped) and reports whether a given
 * module is enabled. Used to gate optional UI like the AI assistant.
 */
export function useFeature(feature) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let alive = true;
    api.get('/clinics/current/features')
      .then((r) => {
        if (!alive) return;
        const flag = r.data.data.features.find((f) => f.feature === feature);
        setEnabled(!!flag?.enabled);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [feature]);

  return enabled;
}

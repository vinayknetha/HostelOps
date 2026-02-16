import { useState, useEffect } from 'react';

interface TenantBranding {
  logoUrl: string | null;
  institutionName: string;
  tagline: string;
}

const cache: { data: TenantBranding | null; fetched: boolean } = { data: null, fetched: false };

export function useTenantBranding(): TenantBranding {
  const [branding, setBranding] = useState<TenantBranding>(
    cache.data || { logoUrl: null, institutionName: 'NITC Hostels', tagline: 'Guest Management System' }
  );

  useEffect(() => {
    if (cache.fetched) {
      if (cache.data) setBranding(cache.data);
      return;
    }
    fetch('/api/v1/config/landing-page')
      .then(r => r.json())
      .then(data => {
        if (data.success && data.data) {
          const config = data.data.config;
          const images = data.data.images || {};
          const result: TenantBranding = {
            logoUrl: images['branding/logo'] || null,
            institutionName: config?.branding?.institutionName || 'NITC Hostels',
            tagline: config?.branding?.tagline || 'Guest Management System',
          };
          cache.data = result;
          cache.fetched = true;
          setBranding(result);
        } else {
          cache.fetched = true;
        }
      })
      .catch(() => { cache.fetched = true; });
  }, []);

  return branding;
}

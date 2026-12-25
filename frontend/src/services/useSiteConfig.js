import { useEffect, useState } from 'react';
import api from './api';

export const DEFAULT_CONFIG = {
  hero: {
    line1: 'Salvage Vehicles.',
    line2: 'Trusted Deals.',
    line3: 'Maximum Value.',
    subtitle: "India's trusted platform for Salvage Vehicle Auctions.",
    tagline: 'Transparent • Secure • Reliable',
  },
  stats: [
    { value: '50+', label: 'Vehicles Monthly' },
    { value: '100+', label: 'Trusted Members' },
    { value: '500+', label: 'Auctions Completed' },
    { value: '100%', label: 'Transparent Process' },
  ],
  bank: { bankName: 'ICICI Bank', accountName: 'Planet Salvages', accountNumber: '1234 5678 9012', ifsc: 'ICIC0001234', accountType: 'Current Account' },
  contact: { phone: '73971 55099', email: 'info@planetsalvages.com', address: 'Coimbatore, Tamil Nadu, India' },
  buyerFeePercent: 2,
};

export function useSiteConfig() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  useEffect(() => {
    api
      .get('/public/site-config')
      .then((r) => setConfig({ ...DEFAULT_CONFIG, ...r.data.config }))
      .catch(() => {});
  }, []);
  return config;
}

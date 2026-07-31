import React, { createContext, useContext, useEffect, useState } from 'react';
import { getSectors } from '../services/api';

interface SectorsContextValue {
  sectors: string[];
  loading: boolean;
  error: string | null;
  refreshSectors: () => Promise<void>;
}

const SectorsContext = createContext<SectorsContextValue | null>(null);

export const SectorsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sectors, setSectors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSectors = async () => {
    try {
      setError(null);
      const data = await getSectors();
      setSectors(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch sectors', err);
      setError('Failed to load sectors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshSectors();
  }, []);

  return (
    <SectorsContext.Provider value={{ sectors, loading, error, refreshSectors }}>
      {children}
    </SectorsContext.Provider>
  );
};

export const useSectors = (): SectorsContextValue => {
  const ctx = useContext(SectorsContext);
  if (!ctx) {
    throw new Error('useSectors must be used within SectorsProvider');
  }
  return ctx;
};

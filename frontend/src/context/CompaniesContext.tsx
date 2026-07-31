import React, { createContext, useContext, useEffect, useState } from 'react';
import { getCompanies } from '../services/api';
import type { Company } from '../models/types';

interface CompaniesContextValue {
  companies: Company[];
  loading: boolean;
  error: string | null;
  refreshCompanies: () => Promise<void>;
  setCompanies: React.Dispatch<React.SetStateAction<Company[]>>;
}

const CompaniesContext = createContext<CompaniesContextValue | null>(null);

export const CompaniesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshCompanies = async () => {
    try {
      setError(null);
      const data = await getCompanies();
      setCompanies(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch companies', err);
      setError('Failed to load companies');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshCompanies();
  }, []);

  return (
    <CompaniesContext.Provider
      value={{ companies, loading, error, refreshCompanies, setCompanies }}
    >
      {children}
    </CompaniesContext.Provider>
  );
};

export const useCompanies = (): CompaniesContextValue => {
  const ctx = useContext(CompaniesContext);
  if (!ctx) {
    throw new Error('useCompanies must be used within CompaniesProvider');
  }
  return ctx;
};

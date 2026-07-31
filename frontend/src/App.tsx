import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import StockList from './pages/StockList';
import TransactionPage from './pages/TransactionPage';
import CompanyDetail from './pages/CompanyDetail';
import CompaniesPage from './pages/CompaniesPage';
import AnalysisPage from './pages/AnalysisPage';
import { SectorsProvider } from './context/SectorsContext';
import { CompaniesProvider } from './context/CompaniesContext';

function App() {
  return (
    <Router>
      <SectorsProvider>
        <CompaniesProvider>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="portfolio" element={<StockList />} />
              <Route path="transactions" element={<TransactionPage />} />
              <Route path="companies" element={<CompaniesPage />} />
              <Route path="analysis" element={<AnalysisPage />} />
              <Route path="company/*" element={<CompanyDetail />} />
            </Route>
          </Routes>
        </CompaniesProvider>
      </SectorsProvider>
    </Router>
  );
}

export default App;

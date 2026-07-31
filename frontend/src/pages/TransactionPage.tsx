import React, { useEffect, useState } from 'react';
import { getBills, deleteBill } from '../services/api';
import type { Bill } from '../models/types';
import { Plus, Trash2, Eye, FileText } from 'lucide-react';
import BillModal from '../components/BillModal';

const TransactionPage: React.FC = () => {
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBillId, setSelectedBillId] = useState<number | undefined>(undefined);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    fetchBills();
  }, []);

  const fetchBills = async () => {
    try {
      const data = await getBills();
      setBills(data);
    } catch (error) {
      console.error("Failed to fetch bills", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBill = async (e: React.MouseEvent, billid: number, billNumber: string) => {
    e.stopPropagation(); // prevent modal opening
    if (!window.confirm(`Are you sure you want to delete Bill "${billNumber}"? This will delete all its transaction records.`)) {
      return;
    }
    
    try {
      await deleteBill(billid);
      await fetchBills();
    } catch (error) {
      console.error("Failed to delete bill", error);
      alert("Failed to delete bill");
    }
  };

  const openCreateModal = () => {
    setSelectedBillId(undefined);
    setIsModalOpen(true);
  };

  const openEditModal = (billid: number) => {
    setSelectedBillId(billid);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stock Bills Ledger</h1>
          <p className="text-sm text-gray-600 mt-1">
            Import PDFs or record purchases and sales bills to manage your portfolio transactions.
          </p>
        </div>
        
        <button
          onClick={openCreateModal}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 px-4 rounded-lg flex items-center shadow-sm transition-colors text-sm"
        >
          <Plus className="w-4 h-4 mr-2" />
          Import / Add Bill
        </button>
      </div>

      {/* Bills List Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading bills...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Bill Number</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Clearance Date</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Shares</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Comm.</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Net Bill Total</th>
                  <th className="px-6 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {bills.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-gray-400 text-sm">
                      No stock bills registered yet. Click "Import / Add Bill" to record your first bill.
                    </td>
                  </tr>
                ) : (
                  bills.map((b) => {
                    const netAmt = b.type === 'BUY'
                      ? b.net_receivable_amount
                      : (Number(b.net_payable_amount || 0) - Number(b.bank_charge || 0));
                    return (
                      <tr
                        key={b.billid}
                        onClick={() => b.billid && openEditModal(b.billid)}
                        className="hover:bg-gray-50/70 transition-colors cursor-pointer"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <FileText className={`w-4 h-4 mr-2.5 ${b.type === 'BUY' ? 'text-blue-500' : 'text-purple-500'}`} />
                            <span className="font-bold text-gray-900">{b.bill_number}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${b.type === 'BUY' ? 'bg-blue-50 text-blue-700 border border-blue-100' : 'bg-purple-50 text-purple-700 border border-purple-100'}`}>
                            {b.type === 'BUY' ? 'BUY (Purchase)' : 'SELL (Sales)'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{b.bill_date}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{b.clearance_date || '-'}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-gray-900 font-medium">
                          {b.share_quantity.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-gray-500">
                          Rs. {(b.total_commission || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold text-gray-900">
                          Rs. {(netAmt || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-medium">
                          <div className="flex justify-center items-center space-x-2">
                            <button
                              onClick={(e) => { e.stopPropagation(); b.billid && openEditModal(b.billid); }}
                              className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                              title="View / Edit Bill"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => b.billid && handleDeleteBill(e, b.billid, b.bill_number)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                              title="Delete Bill"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Interactive Bill Modal */}
      {isModalOpen && (
        <BillModal
          billId={selectedBillId}
          onClose={() => setIsModalOpen(false)}
          onSaveSuccess={fetchBills}
        />
      )}
    </div>
  );
};

export default TransactionPage;

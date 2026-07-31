import React, { useEffect, useState } from 'react';
import { getBillDetails, addBill, updateBill, addCompany, parsePdfBill } from '../services/api';
import type { Bill, Transaction } from '../models/types';
import { X, Upload, Plus, Trash2, Save, Info } from 'lucide-react';
import { useSectors } from '../context/SectorsContext';
import { useCompanies } from '../context/CompaniesContext';
import SymbolCombobox from './SymbolCombobox';

interface BillModalProps {
  billId?: number; // If provided, load and display/edit this bill
  onClose: () => void;
  onSaveSuccess: () => void;
}

const BillModal: React.FC<BillModalProps> = ({ billId, onClose, onSaveSuccess }) => {
  const { sectors } = useSectors();
  const { companies, refreshCompanies } = useCompanies();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Bill State
  const [type, setType] = useState<'BUY' | 'SELL'>('BUY');
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0]);
  const [clearanceDate, setClearanceDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Summary Fields
  const [shareAmount, setShareAmount] = useState('0');
  const [shareQuantity, setShareQuantity] = useState('0');
  const [seboCommission, setSeboCommission] = useState('0');
  const [nepseCommission, setNepseCommission] = useState('0');
  const [sebonRegulatoryFee, setSebonRegulatoryFee] = useState('0');
  const [brokerCommission, setBrokerCommission] = useState('0');
  const [dpAmount, setDpAmount] = useState('0');
  const [totalCommission, setTotalCommission] = useState('0');
  const [closeoutAmount, setCloseoutAmount] = useState('0');

  // SELL bank transfer charge (deducted from net payable)
  const [bankCharge, setBankCharge] = useState('10');

  // Buy Specific
  const [nameTransferAmount, setNameTransferAmount] = useState('0');
  const [netReceivableAmount, setNetReceivableAmount] = useState('0');
  const [netReceivableLessCloseout, setNetReceivableLessCloseout] = useState('0');

  // Sell Specific
  const [capitalGainTax, setCapitalGainTax] = useState('0');
  const [netPayableAmount, setNetPayableAmount] = useState('0');
  const [netPayableLessCloseout, setNetPayableLessCloseout] = useState('0');

  // IPO flag (BUY only)
  const [isIpo, setIsIpo] = useState(false);

  // Transactions State
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Quick Add Company State
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickSymbol, setQuickSymbol] = useState('');
  const [quickName, setQuickName] = useState('');
  const [quickSector, setQuickSector] = useState('');

  // Load companies & details if editing
  useEffect(() => {
    loadInitialData();
  }, [billId]);

  useEffect(() => {
    if (sectors.length > 0) {
      setQuickSector((prev) => prev || sectors[0]);
    }
  }, [sectors]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      if (billId) {
        const bill = await getBillDetails(billId);
        setType(bill.type);
        setBillNumber(bill.bill_number);
        setBillDate(bill.bill_date);
        setClearanceDate(bill.clearance_date || bill.bill_date);
        setIsIpo(bill.type === 'BUY' && Boolean(bill.is_ipo));

        setShareAmount(String(bill.share_amount));
        setShareQuantity(String(bill.share_quantity));
        setSeboCommission(String(bill.sebo_commission || 0));
        setNepseCommission(String(bill.nepse_commission || 0));
        setSebonRegulatoryFee(String(bill.sebon_regulatory_fee || 0));
        setBrokerCommission(String(bill.broker_commission || 0));
        setDpAmount(String(bill.dp_amount || 0));
        setBankCharge(String(bill.bank_charge ?? 10));
        setTotalCommission(String(bill.total_commission || 0));
        setCloseoutAmount(String(bill.closeout_amount || 0));

        if (bill.type === 'BUY') {
          setNameTransferAmount(String(bill.name_transfer_amount || 0));
          setNetReceivableAmount(String(bill.net_receivable_amount || 0));
          setNetReceivableLessCloseout(String(bill.net_receivable_less_closeout || 0));
        } else {
          setCapitalGainTax(String(bill.capital_gain_tax || 0));
          setNetPayableAmount(String(bill.net_payable_amount || 0));
          setNetPayableLessCloseout(String(bill.net_payable_less_closeout || 0));
        }

        if (bill.transactions) {
          setTransactions(bill.transactions);
        }
      }
    } catch (err) {
      console.error("Failed to load bill modal data", err);
      alert("Error loading data");
    } finally {
      setLoading(false);
    }
  };

  // PDF Parser Import Handler
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      const parsed = await parsePdfBill(file);
      
      setType(parsed.type);
      setIsIpo(false);
      setBillNumber(parsed.billNumber);
      setBillDate(parsed.billDate);
      setClearanceDate(parsed.clearanceDate);
      
      setShareAmount(String(parsed.shareAmount));
      setShareQuantity(String(parsed.shareQuantity));
      setSeboCommission(String(parsed.seboCommission));
      setNepseCommission(String(parsed.nepseCommission));
      setSebonRegulatoryFee(String(parsed.sebonRegulatoryFee));
      setBrokerCommission(String(parsed.brokerCommission));
      setDpAmount(String(parsed.dpAmount));
      setBankCharge('10');
      setTotalCommission(String(parsed.totalCommission));
      setCloseoutAmount(String(parsed.closeoutAmount));

      if (parsed.type === 'BUY') {
        setNameTransferAmount(String(parsed.nameTransferAmount || 0));
        setNetReceivableAmount(String(parsed.netReceivableAmount || 0));
        setNetReceivableLessCloseout(String(parsed.netReceivableLessCloseout || 0));
      } else {
        setCapitalGainTax(String(parsed.capitalGainTax || 0));
        setNetPayableAmount(String(parsed.netPayableAmount || 0));
        setNetPayableLessCloseout(String(parsed.netPayableLessCloseout || 0));
      }

      // Convert ParsedTransactionPreview to Transaction model
      const txRows: Transaction[] = parsed.transactions.map((t) => ({
        symbol: t.symbol,
        companyName: t.companyName,
        transactionNo: t.transactionNo,
        quantity: t.quantity,
        rate: t.rate,
        amount: t.amount,
        commRate: t.commRate,
        commAmt: t.commAmt,
        seboComm: t.seboComm,
        effRate: t.effRate,
        total: t.total,
        coQty: t.coQty,
        coAmt: t.coAmt,
        ntAmt: t.ntAmt,
        basePrice: t.basePrice,
        cgt: t.cgt,
        payout: t.payout
      }));

      setTransactions(txRows);
    } catch (err: any) {
      console.error("PDF Parsing Error", err);
      alert(err.response?.data?.error || "Failed to read PDF bill.");
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  // Add empty transaction row
  const addTransactionRow = () => {
    const newRow: Transaction = {
      symbol: '',
      quantity: 0,
      rate: 0,
      amount: 0,
      effRate: 0,
      total: 0,
      commRate: 0.36,
      commAmt: 0,
      seboComm: 0,
      coQty: 0,
      coAmt: 0,
      ntAmt: 0,
      basePrice: 0,
      cgt: 0,
      payout: 'Yes'
    };
    setTransactions([...transactions, newRow]);
  };

  // Edit nested transaction fields
  const handleTxChange = (index: number, key: keyof Transaction, value: any) => {
    const updated = [...transactions];
    const row = { ...updated[index], [key]: value };

    // Auto-calculate row amount when qty or rate changes
    if (key === 'quantity' || key === 'rate') {
      const q = key === 'quantity' ? Number(value) : Number(row.quantity);
      const r = key === 'rate' ? Number(value) : Number(row.rate);
      row.amount = q * r;

      // recalculate commission and total (IPO bills have no commission or SEBO fee)
      const commRate = isIpo ? 0 : (Number(row.commRate) || 0.36);
      row.commAmt = isIpo ? 0 : Math.round((row.amount * (commRate / 100)) * 100) / 100;
      
      // Calculate SEBO (typically 0.015% of amount); IPO bills have none
      row.seboComm = isIpo ? 0 : Math.round((row.amount * 0.00015) * 100) / 100;
      
      if (type === 'BUY') {
        row.effRate = q ? Math.round((r + (row.commAmt + row.seboComm) / q) * 100) / 100 : r;
        row.total = row.amount + row.commAmt + row.seboComm;
      } else {
        const cgt = Number(row.cgt) || 0;
        row.effRate = q ? Math.round((r - (row.commAmt + row.seboComm + cgt) / q) * 100) / 100 : r;
        row.total = row.amount - row.commAmt - row.seboComm - cgt;
      }
    }

    updated[index] = row;
    setTransactions(updated);
  };

  // Number of distinct company symbols across the rows
  const uniqueCompanyCount = new Set(
    transactions.map((t) => (t.symbol || '').toUpperCase()).filter(Boolean)
  ).size;

  // Default per-row bank transfer charge = bill-level charge split evenly across rows.
  // Editable per row; the bill-level charge stays the source of truth for bill nets.
  const perRowBankChargeDefault = transactions.length > 0
    ? Math.round((Number(bankCharge) / transactions.length) * 100) / 100
    : 0;
  const effectiveRowBankCharge = (tx: Transaction) =>
    tx.bankCharge != null && String(tx.bankCharge) !== '' ? Number(tx.bankCharge) : perRowBankChargeDefault;

  // Per-row DP (first row per company only). The single DP Amount total is divided
  // across the unique companies; only the first row of each company carries its
  // share. Display-only: this does NOT change the row Total or Eff Rate.
  const computeRowCharges = (): { dpAmt: number }[] => {
    const perCompany = uniqueCompanyCount > 0 ? (Number(dpAmount) || 0) / uniqueCompanyCount : 0;
    const seen = new Set<string>();
    return transactions.map((t) => {
      if (isIpo) return { dpAmt: 0 };
      const sym = (t.symbol || '').toUpperCase();
      let dpAmt = 0;
      if (sym && !seen.has(sym)) {
        dpAmt = Math.round(perCompany * 100) / 100;
        seen.add(sym);
      }
      return { dpAmt };
    });
  };

  // Delete transaction row
  const deleteTransactionRow = (index: number) => {
    setTransactions(transactions.filter((_, i) => i !== index));
  };

  // Quick register company
  const handleQuickAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSymbol || !quickName) return;
    try {
      const symbolUpper = quickSymbol.toUpperCase().trim();
      await addCompany({
        symbol: symbolUpper,
        name: quickName.trim(),
        sector: quickSector
      });
      await refreshCompanies();
      setShowQuickAdd(false);
      setQuickSymbol('');
      setQuickName('');
      setQuickSector(sectors[0] || '');
    } catch (err: any) {
      alert(err.response?.data?.error || "Failed to add company");
    }
  };

  // Submit/Save the Bill
  const handleSaveBill = async (e: React.FormEvent) => {
    e.preventDefault();
    const ipoBill = type === 'BUY' && isIpo;
    if (!ipoBill && !billNumber) return alert('Bill number is required');
    if (transactions.length === 0) return alert('At least one transaction row is required');
    if (transactions.some(tx => !tx.symbol)) return alert('Please assign a stock symbol to all transaction rows');

    // IPO bills have no bill number / dates; generate safe defaults for storage
    const today = new Date().toISOString().slice(0, 10);
    const effectiveBillNumber = ipoBill ? (billNumber.trim() || `IPO-${Date.now()}`) : billNumber.trim();
    const effectiveBillDate = ipoBill ? (billDate || today) : billDate;
    const effectiveClearanceDate = ipoBill ? null : clearanceDate;

    // IPO bills hide the summary fields, so derive bill-level totals from the rows
    const ipoShareAmount = transactions.reduce((acc, tx) => acc + (Number(tx.amount) || 0), 0);
    const ipoShareQuantity = transactions.reduce((acc, tx) => acc + (Number(tx.quantity) || 0), 0);
    const ipoBillTotal = transactions.reduce((acc, tx) => acc + (Number(tx.total) || 0), 0);

    // Per-row DP + split commission (BUY, display columns persisted on line items)
    const rowCharges = computeRowCharges();

    setSaving(true);
    try {
      const payload: Bill = {
        billid: billId,
        type,
        bill_number: effectiveBillNumber,
        bill_date: effectiveBillDate,
        clearance_date: effectiveClearanceDate ?? undefined,
        share_amount: ipoBill ? ipoShareAmount : Number(shareAmount),
        share_quantity: ipoBill ? ipoShareQuantity : Number(shareQuantity),
        sebo_commission: Number(seboCommission),
        nepse_commission: Number(nepseCommission),
        sebon_regulatory_fee: Number(sebonRegulatoryFee),
        broker_commission: Number(brokerCommission),
        dp_amount: Number(dpAmount),
        total_commission: Number(totalCommission),
        closeout_amount: Number(closeoutAmount),
        bank_charge: type === 'SELL' ? Number(bankCharge) : 0,
        is_ipo: type === 'BUY' ? isIpo : false,
        transactions: transactions.map((tx, idx) => ({
          ...tx,
          symbol: tx.symbol.toUpperCase(),
          dpAmt: rowCharges[idx]?.dpAmt || 0,
          ...(type === 'SELL' ? { bankCharge: effectiveRowBankCharge(tx) } : {}),
          ...(type === 'BUY' && isIpo ? { transactionNo: '', commRate: 0, commAmt: 0, seboComm: 0, dpAmt: 0 } : {})
        }))
      };

      if (type === 'BUY') {
        payload.name_transfer_amount = ipoBill ? 0 : Number(nameTransferAmount);
        payload.net_receivable_amount = ipoBill ? ipoBillTotal : Number(netReceivableAmount);
        payload.net_receivable_less_closeout = ipoBill ? ipoBillTotal : Number(netReceivableLessCloseout);
      } else {
        payload.capital_gain_tax = Number(capitalGainTax);
        payload.net_payable_amount = Number(netPayableAmount);
        payload.net_payable_less_closeout = Number(netPayableLessCloseout);
      }

      if (billId) {
        await updateBill(billId, payload);
      } else {
        await addBill(payload);
      }
      onSaveSuccess();
      onClose();
    } catch (err: any) {
      console.error("Failed to save bill", err);
      alert(err.response?.data?.error || "Failed to save bill details.");
    } finally {
      setSaving(false);
    }
  };

  // Dynamically calculate summary totals from transaction rows
  const autoCalculateTotalsFromRows = () => {
    let totalQty = 0;
    let totalAmt = 0;
    let totalBrokerComm = 0;
    let totalCgtRow = 0;

    transactions.forEach((tx) => {
      totalQty += Number(tx.quantity) || 0;
      totalAmt += (Number(tx.quantity) || 0) * (Number(tx.rate) || 0);
      totalBrokerComm += Number(tx.commAmt) || 0;
      if (type === 'SELL') {
        totalCgtRow += Number(tx.cgt) || 0;
      }
    });

    // Row-derived total commission (broker portion); regulatory fees are added on
    // real bills. SEBO is a separate charge (share amount * 0.00015).
    const seboVal = Number((totalAmt * 0.00015).toFixed(2));
    const totalCommVal = Number(totalBrokerComm.toFixed(2));

    setShareQuantity(String(totalQty));
    setShareAmount(String(totalAmt.toFixed(2)));
    setBrokerCommission(String(totalBrokerComm.toFixed(2)));
    setSeboCommission(String(seboVal.toFixed(2)));
    setTotalCommission(String(totalCommVal.toFixed(2)));

    // approximate Net totals
    if (type === 'BUY') {
      // Total Cost = Share Amount + Total Comm + SEBO Comm + DP
      const calculatedNet = totalAmt + totalCommVal + seboVal + Number(dpAmount);
      setNetReceivableAmount(String(calculatedNet.toFixed(2)));
      setNetReceivableLessCloseout(String((calculatedNet - Number(closeoutAmount)).toFixed(2)));
    } else {
      // Total Revenue = Share Amount - Total Comm - SEBO Comm - CGT - DP Amount - Bank Charge
      const calculatedNet = totalAmt - totalCommVal - seboVal - totalCgtRow - Number(dpAmount) - (Number(bankCharge) || 0);
      setNetPayableAmount(String(calculatedNet.toFixed(2)));
      setNetPayableLessCloseout(String((calculatedNet - Number(closeoutAmount)).toFixed(2)));
    }
  };

  // Per-row DP + split commission for live display in the table
  const rowCharges = computeRowCharges();

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-gray-900/60 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col border border-gray-100 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <header className={`px-6 py-4 border-b text-white flex justify-between items-center ${type === 'BUY' ? 'bg-blue-600' : 'bg-purple-600'}`}>
          <div className="flex items-center space-x-3">
            <h2 className="text-xl font-bold">
              {billId ? `Edit Bill: ${billNumber}` : 'Create / Import Stock Bill'}
            </h2>
            <span className="bg-white/20 px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider">
              {type} Bill
            </span>
          </div>

          <div className="flex items-center space-x-4">
            {/* Import PDF trigger */}
            {!billId && (
              <label className="flex items-center bg-white/20 hover:bg-white/30 text-white border border-white/30 px-3 py-1.5 rounded-lg cursor-pointer transition-colors text-xs font-semibold">
                <Upload className="w-3.5 h-3.5 mr-1.5" />
                Read Bill PDF
                <input
                  type="file"
                  accept=".pdf"
                  onChange={handlePdfUpload}
                  className="hidden"
                />
              </label>
            )}

            <button onClick={onClose} className="p-1 rounded-full hover:bg-white/20 transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>
        </header>

        {/* Loading Indicator */}
        {loading && (
          <div className="bg-emerald-50 text-emerald-800 text-sm font-semibold py-2 px-6 flex items-center justify-center border-b border-emerald-100">
            <Info className="w-4 h-4 mr-2 animate-spin" /> Loading data & parsing files...
          </div>
        )}

        {/* Quick Add Company Panel */}
        {showQuickAdd && (
          <div className="bg-emerald-50 border-b border-emerald-100 p-4">
            <form onSubmit={handleQuickAddCompany} className="max-w-4xl mx-auto flex flex-col md:flex-row md:items-end gap-3">
              <div className="flex-1">
                <label className="block text-xs font-bold text-emerald-800 uppercase mb-1">Company Symbol</label>
                <input
                  type="text"
                  placeholder="e.g. NABIL"
                  value={quickSymbol}
                  onChange={(e) => setQuickSymbol(e.target.value)}
                  className="w-full bg-white border border-emerald-200 rounded-lg py-1.5 px-3 text-sm font-bold uppercase"
                  required
                />
              </div>
              <div className="flex-1 md:flex-[2]">
                <label className="block text-xs font-bold text-emerald-800 uppercase mb-1">Company Name</label>
                <input
                  type="text"
                  placeholder="Nabil Bank Limited"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  className="w-full bg-white border border-emerald-200 rounded-lg py-1.5 px-3 text-sm"
                  required
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-bold text-emerald-800 uppercase mb-1">Sector</label>
                <select
                  value={quickSector}
                  onChange={(e) => setQuickSector(e.target.value)}
                  className="w-full bg-white border border-emerald-200 rounded-lg py-1.5 px-3 text-sm"
                  required
                >
                  {sectors.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="flex space-x-2">
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-1.5 px-4 rounded-lg text-sm transition-colors"
                >
                  Add Company
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(false)}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold py-1.5 px-3 rounded-lg text-sm transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Modal Form Scroll Content */}
        <form onSubmit={handleSaveBill} className="flex-1 overflow-auto p-6 space-y-6">
          
          {/* Section A: Bill Meta & Summary Fields (full-width header band) */}
          <div className="space-y-5">
            <h3 className="font-bold text-gray-800 border-b border-gray-100 pb-2 text-sm uppercase tracking-wider flex justify-between items-center">
              <span>{isIpo ? 'IPO Bill' : 'Bill Info & Fees'}</span>
              {!isIpo && (
                <button
                  type="button"
                  onClick={autoCalculateTotalsFromRows}
                  className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold"
                  title="Calculate totals from transactions rows"
                >
                  Auto-Calc Sums
                </button>
              )}
            </h3>
            
            {/* Meta */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Bill Type</label>
                <select
                  value={type}
                  onChange={(e) => {
                    const newType = e.target.value as 'BUY' | 'SELL';
                    setType(newType);
                    if (newType === 'SELL') setIsIpo(false);
                  }}
                  className="w-full border-gray-300 rounded-lg py-1.5 px-2.5 border text-sm font-semibold"
                  disabled={!!billId}
                >
                  <option value="BUY">BUY (Purchase)</option>
                  <option value="SELL">SELL (Sales)</option>
                </select>
              </div>
              {!isIpo && (
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Bill Number</label>
                  <input
                    type="text"
                    placeholder="e.g. B/0013679"
                    value={billNumber}
                    onChange={(e) => setBillNumber(e.target.value)}
                    className="w-full border-gray-300 rounded-lg py-1.5 px-2.5 border text-sm font-bold"
                    required
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">{isIpo ? 'Buying Date' : 'Bill Date'}</label>
                <input
                  type="date"
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                  className="w-full border-gray-300 rounded-lg py-1.5 px-2.5 border text-sm"
                  required
                />
              </div>
              {!isIpo && (
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Clearance Date</label>
                  <input
                    type="date"
                    value={clearanceDate}
                    onChange={(e) => setClearanceDate(e.target.value)}
                    className="w-full border-gray-300 rounded-lg py-1.5 px-2.5 border text-sm"
                  />
                </div>
              )}
              {type === 'BUY' && (
                <div className="flex items-end">
                  <label className="flex items-center gap-2 cursor-pointer select-none py-1.5">
                    <input
                      type="checkbox"
                      checked={isIpo}
                      onChange={(e) => setIsIpo(e.target.checked)}
                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm font-semibold text-gray-700">IPO bill</span>
                    <span className="text-[10px] text-gray-400">(no Tx No / commission)</span>
                  </label>
                </div>
              )}
            </div>

            {/* Summaries */}
            {!isIpo && (
            <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-100/50 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 text-sm">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase">Share Amount</label>
                <input
                  type="number"
                  step="0.01"
                  value={shareAmount}
                  onChange={(e) => setShareAmount(e.target.value)}
                  className="w-full border-gray-300 rounded py-1 px-1.5 border text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase">Share Quantity</label>
                <input
                  type="number"
                  value={shareQuantity}
                  onChange={(e) => setShareQuantity(e.target.value)}
                  className="w-full border-gray-300 rounded py-1 px-1.5 border text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase">Broker Commission</label>
                <input
                  type="number"
                  step="0.01"
                  value={brokerCommission}
                  onChange={(e) => setBrokerCommission(e.target.value)}
                  className="w-full border-gray-300 rounded py-1 px-1.5 border text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase">NEPSE Commission</label>
                <input
                  type="number"
                  step="0.01"
                  value={nepseCommission}
                  onChange={(e) => setNepseCommission(e.target.value)}
                  className="w-full border-gray-300 rounded py-1 px-1.5 border text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase">SEBO Commission</label>
                <input
                  type="number"
                  step="0.01"
                  value={seboCommission}
                  onChange={(e) => setSeboCommission(e.target.value)}
                  className="w-full border-gray-300 rounded py-1 px-1.5 border text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase">SEBON Regulatory Fee</label>
                <input
                  type="number"
                  step="0.01"
                  value={sebonRegulatoryFee}
                  onChange={(e) => setSebonRegulatoryFee(e.target.value)}
                  className="w-full border-gray-300 rounded py-1 px-1.5 border text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase">DP Amount</label>
                <input
                  type="number"
                  step="0.01"
                  value={dpAmount}
                  onChange={(e) => setDpAmount(e.target.value)}
                  className="w-full border-gray-300 rounded py-1 px-1.5 border text-xs"
                />
              </div>
              {type === 'SELL' && (
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase">Bank Transfer Charge</label>
                  <input
                    type="number"
                    step="0.01"
                    value={bankCharge}
                    onChange={(e) => setBankCharge(e.target.value)}
                    className="w-full border-gray-300 rounded py-1 px-1.5 border text-xs"
                  />
                </div>
              )}
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase">Total Commission</label>
                <input
                  type="number"
                  step="0.01"
                  value={totalCommission}
                  onChange={(e) => setTotalCommission(e.target.value)}
                  className="w-full border-gray-300 rounded py-1 px-1.5 border text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase">Closeout Amount</label>
                <input
                  type="number"
                  step="0.01"
                  value={closeoutAmount}
                  onChange={(e) => setCloseoutAmount(e.target.value)}
                  className="w-full border-gray-300 rounded py-1 px-1.5 border text-xs"
                />
              </div>
            </div>
            )}

            {/* Type Specific Fields */}
            {!isIpo && (type === 'BUY' ? (
              <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100/50 space-y-3">
                <h4 className="font-bold text-blue-800 text-xs uppercase tracking-wide">Purchase Specifics</h4>
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Name Transfer Amount</label>
                    <input
                      type="number"
                      step="0.01"
                      value={nameTransferAmount}
                      onChange={(e) => setNameTransferAmount(e.target.value)}
                      className="w-full border-gray-300 rounded-lg py-1 px-2 border text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Net Receivable Amount</label>
                    <input
                      type="number"
                      step="0.01"
                      value={netReceivableAmount}
                      onChange={(e) => setNetReceivableAmount(e.target.value)}
                      className="w-full border-blue-300 rounded-lg py-1 px-2 border text-sm font-bold text-blue-900 bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Net Receivable Less Closeout</label>
                    <input
                      type="number"
                      step="0.01"
                      value={netReceivableLessCloseout}
                      onChange={(e) => setNetReceivableLessCloseout(e.target.value)}
                      className="w-full border-blue-300 rounded-lg py-1 px-2 border text-sm font-bold text-blue-900 bg-white"
                      required
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-purple-50/50 p-4 rounded-xl border border-purple-100/50 space-y-3">
                <h4 className="font-bold text-purple-800 text-xs uppercase tracking-wide">Sales Specifics</h4>
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Capital Gain Tax (CGT)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={capitalGainTax}
                      onChange={(e) => setCapitalGainTax(e.target.value)}
                      className="w-full border-gray-300 rounded-lg py-1 px-2 border text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Net Payable Amount</label>
                    <input
                      type="number"
                      step="0.01"
                      value={netPayableAmount}
                      onChange={(e) => setNetPayableAmount(e.target.value)}
                      className="w-full border-purple-300 rounded-lg py-1 px-2 border text-sm font-bold text-purple-900 bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Net Payable Less Closeout</label>
                    <input
                      type="number"
                      step="0.01"
                      value={netPayableLessCloseout}
                      onChange={(e) => setNetPayableLessCloseout(e.target.value)}
                      className="w-full border-purple-300 rounded-lg py-1 px-2 border text-sm font-bold text-purple-900 bg-white"
                      required
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Section B: Full-width Transaction Table */}
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-2">
              <h3 className="font-bold text-gray-800 text-sm uppercase tracking-wider">
                Transactions ({transactions.length})
              </h3>
              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(true)}
                  className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold border border-emerald-200 px-2.5 py-1 rounded hover:bg-emerald-50 transition-colors"
                >
                  + Add Stock Company
                </button>
                <button
                  type="button"
                  onClick={addTransactionRow}
                  className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 px-3 py-1 rounded text-xs font-bold flex items-center transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Row
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-gray-100 rounded-xl">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50 text-gray-600 text-[10px] font-bold uppercase tracking-wider">
                  <tr>
                    {!isIpo && <th className="px-3 py-2 text-left">Transaction No</th>}
                    <th className="px-3 py-2 text-left">Stock Symbol</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                    {type === 'SELL' && <th className="px-3 py-2 text-right">Base Price</th>}
                    <th className="px-3 py-2 text-right">Amount</th>
                    {!isIpo && <th className="px-3 py-2 text-right">Comm Rate</th>}
                    {!isIpo && <th className="px-3 py-2 text-right">Comm Amt</th>}
                    {!isIpo && <th className="px-3 py-2 text-right">DP Amt</th>}
                    {type === 'SELL' && <th className="px-3 py-2 text-right">CGT</th>}
                    {type === 'SELL' && <th className="px-3 py-2 text-right">Bank Charge</th>}
                    {!isIpo && <th className="px-3 py-2 text-right">SEBO Comm</th>}
                    {type === 'BUY' && <th className="px-3 py-2 text-right">NT Amt</th>}
                    <th className="px-3 py-2 text-right">Eff Rate</th>
                    <th className="px-3 py-2 text-right">Total</th>
                    {type === 'SELL' && <th className="px-3 py-2 text-right">Payout</th>}
                    <th className="px-3 py-2 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm bg-white">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={isIpo ? 8 : (type === 'SELL' ? 16 : 13)} className="px-4 py-8 text-center text-gray-400 text-xs">
                        No transactions registered yet. Click "Add Row" or "Read Bill PDF" to get started.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((tx, idx) => (
                      <tr key={idx} className="hover:bg-gray-50/50">
                        {!isIpo && (
                          <td className="px-2 py-1.5">
                            <input
                              type="text"
                              placeholder="Tx ID"
                              value={tx.transactionNo || ''}
                              onChange={(e) => handleTxChange(idx, 'transactionNo', e.target.value)}
                              className="w-24 border-gray-300 rounded px-1.5 py-0.5 border text-xs"
                            />
                          </td>
                        )}
                        <td className="px-2 py-1.5">
                          <SymbolCombobox
                            value={tx.symbol}
                            options={companies}
                            onChange={(symbol) => handleTxChange(idx, 'symbol', symbol)}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            value={tx.quantity || ''}
                            onChange={(e) => handleTxChange(idx, 'quantity', e.target.value)}
                            className="w-14 text-right border-gray-300 rounded px-1.5 py-0.5 border text-xs"
                            required
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="0.01"
                            value={tx.rate || ''}
                            onChange={(e) => handleTxChange(idx, 'rate', e.target.value)}
                            className="w-16 text-right border-gray-300 rounded px-1.5 py-0.5 border text-xs"
                            required
                          />
                        </td>
                        {type === 'SELL' && (
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              step="0.01"
                              value={tx.basePrice || ''}
                              onChange={(e) => handleTxChange(idx, 'basePrice', e.target.value)}
                              className="w-16 text-right border-gray-300 rounded px-1.5 py-0.5 border text-xs"
                            />
                          </td>
                        )}
                        <td className="px-2 py-1.5 text-right text-xs text-gray-500 font-medium">
                          {(tx.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        {!isIpo && (
                          <td className="px-2 py-1.5">
                            <div className="flex items-center space-x-1 justify-end">
                              <input
                                type="number"
                                step="0.01"
                                value={tx.commRate || '0.36'}
                                onChange={(e) => handleTxChange(idx, 'commRate', e.target.value)}
                                className="w-10 text-right border-gray-300 rounded px-1 py-0.5 border text-[10px]"
                              />
                              <span className="text-[10px] text-gray-400">%</span>
                            </div>
                          </td>
                        )}
                        {!isIpo && (
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              step="0.01"
                              value={tx.commAmt || ''}
                              onChange={(e) => handleTxChange(idx, 'commAmt', e.target.value)}
                              className="w-16 text-right border-gray-300 rounded px-1.5 py-0.5 border text-xs"
                            />
                          </td>
                        )}
                        {!isIpo && (
                          <td className="px-2 py-1.5 text-right text-xs text-gray-500 font-medium">
                            {(rowCharges[idx]?.dpAmt || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </td>
                        )}
                        {type === 'SELL' && (
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              step="0.01"
                              value={tx.cgt || ''}
                              onChange={(e) => handleTxChange(idx, 'cgt', e.target.value)}
                              className="w-16 text-right border-gray-300 rounded px-1.5 py-0.5 border text-xs"
                            />
                          </td>
                        )}
                        {type === 'SELL' && (
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              step="0.01"
                              value={tx.bankCharge ?? perRowBankChargeDefault}
                              onChange={(e) => handleTxChange(idx, 'bankCharge', e.target.value)}
                              className="w-16 text-right border-gray-300 rounded px-1.5 py-0.5 border text-xs"
                            />
                          </td>
                        )}
                        {!isIpo && (
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              step="0.01"
                              value={tx.seboComm || ''}
                              onChange={(e) => handleTxChange(idx, 'seboComm', e.target.value)}
                              className="w-16 text-right border-gray-300 rounded px-1.5 py-0.5 border text-xs"
                            />
                          </td>
                        )}
                        {type === 'BUY' && (
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              step="0.01"
                              value={tx.ntAmt || ''}
                              onChange={(e) => handleTxChange(idx, 'ntAmt', e.target.value)}
                              className="w-16 text-right border-gray-300 rounded px-1.5 py-0.5 border text-xs"
                            />
                          </td>
                        )}
                        <td className="px-2 py-1.5 text-right text-xs text-gray-500 font-medium">
                          {(tx.effRate || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="0.01"
                            value={tx.total ?? ''}
                            onChange={(e) => handleTxChange(idx, 'total', e.target.value)}
                            className="w-20 text-right border-gray-300 rounded px-1.5 py-0.5 border text-xs font-semibold text-gray-800"
                            required
                          />
                        </td>
                        {type === 'SELL' && (
                          <td className="px-2 py-1.5">
                            <input
                              type="text"
                              value={tx.payout || ''}
                              onChange={(e) => handleTxChange(idx, 'payout', e.target.value)}
                              className="w-20 text-right border-gray-300 rounded px-1.5 py-0.5 border text-xs"
                            />
                          </td>
                        )}
                        <td className="px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => deleteTransactionRow(idx)}
                            className="p-1 text-gray-400 hover:text-red-600 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Bill-level consistency check (full width, below table) */}
            {!isIpo && transactions.length > 0 && (
              <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-100 text-xs">
                <div>
                  <h4 className="font-bold text-gray-700 uppercase mb-2">Mathematical Consistency Check</h4>
                  <div className="bg-white p-3 rounded-lg border border-gray-100 text-[11px] text-gray-600 space-y-1 font-medium">
                    <p>Bill Total (Quantity): <span className="font-bold text-gray-900">{shareQuantity} shares</span></p>
                    <p>Bill Total (Share Amount): <span className="font-bold text-gray-900">Rs. {shareAmount}</span></p>
                    {type === 'BUY' ? (
                      <>
                        <p>Total Cost Formula: <span className="font-mono bg-gray-50 px-1 rounded">Share Amount + Total Comm + SEBO Comm + DP</span></p>
                        <p>Expected Cost: <span className="font-bold text-blue-700">Rs. {(Number(shareAmount) + Number(totalCommission) + Number(seboCommission) + Number(dpAmount)).toFixed(2)}</span></p>
                      </>
                    ) : (
                      <>
                        <p>Total Revenue Formula: <span className="font-mono bg-gray-50 px-1 rounded">Share Amount - Total Comm - SEBO Comm - CGT - DP Amount - Bank Charge</span></p>
                        <p>Expected Earnings: <span className="font-bold text-purple-700">Rs. {(Number(shareAmount) - Number(totalCommission) - Number(seboCommission) - Number(capitalGainTax) - Number(dpAmount) - (Number(bankCharge) || 0)).toFixed(2)}</span></p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

        </form>

        {/* Footer */}
        <footer className="px-6 py-4 border-t border-gray-100 flex justify-end space-x-3 bg-gray-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 text-gray-700 font-semibold text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSaveBill}
            disabled={saving}
            className={`px-5 py-2 text-white font-semibold rounded-lg shadow-sm text-sm transition-colors flex items-center justify-center ${type === 'BUY' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-purple-600 hover:bg-purple-700'}`}
          >
            <Save className="w-4 h-4 mr-2" />
            {saving ? 'Saving...' : 'Save Bill'}
          </button>
        </footer>

      </div>
    </div>
  );
};

export default BillModal;

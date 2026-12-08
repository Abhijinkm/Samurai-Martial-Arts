import { useEffect, useState } from 'react';
import { Plus, Trash2, Save, FileSpreadsheet } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { formatAED, getTodayDateKey } from '../utils/formatters';
import { exportFullAccountsWorkbook } from '../utils/exportReports';

const SHEET_TABS = [
  { id: 'summary', label: 'Summary Dashboard' },
  { id: 'income', label: 'Daily Income' },
  { id: 'expenses', label: 'Daily Expenses' },
  { id: 'cleaning-maintenance', label: 'Cleaning & Maintenance' },
  { id: 'petty-cash', label: 'Petty Cash Account' },
];

const EXPENSE_CATEGORIES = [
  'Rent & Facility',
  'Utilities (ADDC / Internet)',
  'Equipment & Gear',
  'Cleaning',
  'Maintenance',
  'Marketing',
  'Other',
];

const PETTY_CATEGORIES = [
  'Cleaning Supplies',
  'Minor Maintenance',
  'Drinking Water',
  'First Aid',
  'Stationery',
  'Transport / Courier',
  'Petty Cash Top-Up',
  'Misc',
];

const INCOME_CATEGORIES = [
  '1 Month Package',
  '3 Month Package',
  '6 Month Package',
  '1 Year Package',
  'Uniform & Gear Sale',
  'Private Session',
  'Registration / Other',
];

export default function ExpensePettyCashSheet({
  subSheet,
  onChangeSubSheet,
  month,
  workbookData,
  loading,
  onReload,
}) {
  const summary = workbookData?.summary || {};
  const dailyIncome = workbookData?.dailyIncome || [];
  const dailyExpenses = workbookData?.dailyExpenses || [];
  const cleaningMaintenance = workbookData?.cleaningMaintenance || [];
  const pettyCash = workbookData?.pettyCash || [];

  const [openingInput, setOpeningInput] = useState(String(summary.pettyOpeningBalance || 0));
  const [savingOpening, setSavingOpening] = useState(false);

  useEffect(() => {
    setOpeningInput(String(summary.pettyOpeningBalance ?? 0));
  }, [summary.pettyOpeningBalance, month]);

  const [incomeDraft, setIncomeDraft] = useState({
    dateKey: getTodayDateKey(),
    voucherNo: '',
    partyName: '',
    category: INCOME_CATEGORIES[4],
    paymentSource: 'Cash',
    description: '',
    amount: '',
  });

  const [expenseDraft, setExpenseDraft] = useState({
    dateKey: getTodayDateKey(),
    voucherNo: '',
    partyName: '',
    category: EXPENSE_CATEGORIES[0],
    paymentSource: 'Bank Transfer',
    description: '',
    amount: '',
  });

  const [cmDraft, setCmDraft] = useState({
    dateKey: getTodayDateKey(),
    subType: 'Cleaning',
    description: '',
    partyName: '',
    voucherNo: '',
    status: 'Completed',
    nextDueDate: getTodayDateKey(),
    amount: '',
  });

  const [pettyDraft, setPettyDraft] = useState({
    dateKey: getTodayDateKey(),
    voucherNo: '',
    category: PETTY_CATEGORIES[0],
    partyName: '',
    description: '',
    cashIn: '0',
    amount: '',
  });

  const [adding, setAdding] = useState(false);

  const saveOpeningBalance = async () => {
    setSavingOpening(true);
    try {
      const { data } = await api.post('/reports/ledger/petty-opening', {
        month,
        openingBalance: Number(openingInput || 0),
      });
      toast.success(data.message);
      onReload();
    } catch {
      toast.error('Failed to save Petty Cash opening balance.');
    } finally {
      setSavingOpening(false);
    }
  };

  const addLedgerRow = async (payload, resetFn) => {
    setAdding(true);
    try {
      await api.post('/reports/ledger', payload);
      toast.success('Row saved to sheet.');
      resetFn();
      onReload();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save row.');
    } finally {
      setAdding(false);
    }
  };

  const deleteLedgerRow = async (id) => {
    try {
      await api.delete(`/reports/ledger/${id}`);
      toast.success('Row deleted.');
      onReload();
    } catch {
      toast.error('Delete failed.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Official Samurai Excel Banner */}
      <div className="overflow-hidden rounded-2xl border border-zinc-700/80 bg-obsidian-950 shadow-xl">
        <div className="border-b border-zinc-800 bg-obsidian-950 px-5 py-3.5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-wider text-red-500">
                SAMURAI MARTIAL ARTS ACADEMY
              </h2>
              <p className="text-xs font-semibold text-gold-400">
                FINANCIAL ACCOUNTS, COACH SALARIES & PETTY CASH SUMMARY | Abu Dhabi, United Arab Emirates
              </p>
              <p className="mt-0.5 text-[11px] italic text-zinc-400">
                Month: {month} • Currency: AED • Separate Petty Cash Account Included
              </p>
            </div>
            <button
              onClick={() => {
                exportFullAccountsWorkbook(workbookData, month);
                toast.success('Full 6-sheet Excel workbook downloaded.');
              }}
              className="samurai-btn-secondary py-2 text-xs"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
              Download Full 6-Sheet Workbook (.xlsx)
            </button>
          </div>
        </div>

        {/* Excel Workbook Bottom-Style Sheet Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-obsidian-900/90 px-4 py-2.5">
          {SHEET_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => onChangeSubSheet(t.id)}
              className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${
                subSheet === t.id
                  ? 'border-gold-500/50 bg-gold-500 text-obsidian-950 shadow-sm'
                  : 'border-zinc-800 bg-obsidian-950 text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SHEET 1: SUMMARY DASHBOARD */}
      {subSheet === 'summary' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Main Academy Operating Account */}
            <div className="samurai-card overflow-hidden border-zinc-700/80">
              <div className="border-b border-zinc-700 bg-obsidian-800 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-gold-300">
                MAIN ACADEMY OPERATING ACCOUNT
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-zinc-800">
                  <tr>
                    <td className="px-4 py-2.5 text-zinc-300">Total Daily Income</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-400">
                      {formatAED(summary.totalDailyIncome)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-zinc-300">
                      Total Coach Salaries (Net Paid / Payable)
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-zinc-200">
                      {formatAED(summary.totalCoachSalaries)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-zinc-300">General Daily Expenses</td>
                    <td className="px-4 py-2.5 text-right font-mono text-zinc-200">
                      {formatAED(summary.generalDailyExpenses)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-zinc-300">
                      Cleaning Expenses (Dedicated Sheet + Daily)
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-zinc-200">
                      {formatAED(summary.totalCleaning)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-zinc-300">
                      Maintenance Expenses (Dedicated Sheet + Daily)
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-zinc-200">
                      {formatAED(summary.totalMaintenance)}
                    </td>
                  </tr>
                  <tr className="bg-gold-500/10 font-bold">
                    <td className="px-4 py-2.5 text-gold-300">
                      Total All Operating Outflows (Salaries + Expenses + C&M)
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-rose-400">
                      {formatAED(summary.totalOperatingOutflows)}
                    </td>
                  </tr>
                  <tr className="bg-emerald-500/10 font-bold">
                    <td className="px-4 py-3 text-emerald-300">Net Operating Profit / (Loss)</td>
                    <td className="px-4 py-3 text-right font-mono text-sm text-emerald-400">
                      {formatAED(summary.netProfit)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Petty Cash Account (Separate Account) */}
            <div className="samurai-card overflow-hidden border-zinc-700/80">
              <div className="border-b border-zinc-700 bg-obsidian-800 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-gold-300">
                PETTY CASH ACCOUNT (SEPARATE ACCOUNT)
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-zinc-800">
                  <tr>
                    <td className="px-4 py-2.5 text-zinc-300">Petty Cash Opening Balance</td>
                    <td className="px-4 py-2.5 text-right font-mono text-zinc-200">
                      {formatAED(summary.pettyOpeningBalance)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-zinc-300">Total Cash In / Replenishments</td>
                    <td className="px-4 py-2.5 text-right font-mono text-emerald-400">
                      {formatAED(summary.pettyCashIn)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-zinc-300">Total Petty Cash Spent (Cash Out)</td>
                    <td className="px-4 py-2.5 text-right font-mono text-rose-400">
                      {formatAED(summary.pettyCashOut)}
                    </td>
                  </tr>
                  <tr className="bg-amber-500/10 font-bold">
                    <td className="px-4 py-2.5 text-amber-300">
                      Current Petty Cash Closing Balance
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-amber-300">
                      {formatAED(summary.pettyClosingBalance)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-zinc-300">Coach Salaries Paid + Advances</td>
                    <td className="px-4 py-2.5 text-right font-mono text-emerald-400">
                      {formatAED(summary.coachSalariesPaid)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-zinc-300">Coach Salaries Pending</td>
                    <td className="px-4 py-2.5 text-right font-mono text-amber-400">
                      {formatAED(summary.coachSalariesPending)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Income by Payment Method & Expense Breakdown */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="samurai-card overflow-hidden border-zinc-700/80">
              <div className="border-b border-zinc-700 bg-obsidian-800 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-gold-300">
                INCOME BY PAYMENT METHOD
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-zinc-800">
                  {(summary.incomeByMethod || []).map((row) => (
                    <tr key={row.method}>
                      <td className="px-4 py-2 text-zinc-300">{row.method}</td>
                      <td className="px-4 py-2 text-right font-mono font-semibold text-zinc-100">
                        {formatAED(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="samurai-card overflow-hidden border-zinc-700/80">
              <div className="border-b border-zinc-700 bg-obsidian-800 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-gold-300">
                EXPENSE BREAKDOWN BY CATEGORY
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-zinc-800">
                  {(summary.expenseByCategory || []).map((row) => (
                    <tr key={row.category}>
                      <td className="px-4 py-2 text-zinc-300">{row.category}</td>
                      <td className="px-4 py-2 text-right font-mono font-semibold text-zinc-100">
                        {formatAED(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SHEET 2: DAILY INCOME */}
      {subSheet === 'income' && (
        <div className="samurai-card overflow-hidden border-zinc-700/80">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-700 bg-obsidian-950 font-mono text-[11px] font-bold text-zinc-500">
                  <th className="w-10 border-r border-zinc-800 px-2 py-1.5 text-center">#</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">A</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">B</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">C</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">D</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">E</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">F</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">G</th>
                  <th className="px-3 py-1.5 text-center">H</th>
                </tr>
                <tr className="border-b border-zinc-700 bg-obsidian-800 text-[11px] font-bold uppercase tracking-wider text-gold-300">
                  <th className="border-r border-zinc-700 px-2 py-3 text-center text-zinc-400">Row</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Date</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Receipt / Ref #</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Student / Payer Name</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Income Category / Style</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Payment Method</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Description / Notes</th>
                  <th className="border-r border-zinc-700 px-3 py-3 text-right">Amount (AED)</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {loading ? (
                  <tr>
                    <td colSpan="9" className="px-4 py-8 text-center text-zinc-500">
                      Loading daily income...
                    </td>
                  </tr>
                ) : (
                  dailyIncome.map((r, idx) => (
                    <tr key={r._id} className="hover:bg-obsidian-800/40">
                      <td className="border-r border-zinc-800 bg-obsidian-950/60 px-2 py-2.5 text-center font-mono text-zinc-500">
                        {idx + 1}
                      </td>
                      <td className="border-r border-zinc-800 px-3 py-2.5 font-mono text-zinc-300">
                        {r.dateKey}
                      </td>
                      <td className="border-r border-zinc-800 px-3 py-2.5 font-mono text-gold-400">
                        {r.voucherNo || '—'}
                      </td>
                      <td className="border-r border-zinc-800 px-3 py-2.5 font-semibold text-zinc-100">
                        {r.partyName || '—'}
                      </td>
                      <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-300">
                        {r.category}
                      </td>
                      <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-300">
                        {r.paymentSource}
                      </td>
                      <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-400">
                        {r.description || '—'}
                      </td>
                      <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono font-bold text-emerald-400">
                        {formatAED(r.amount)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {r.source === 'fee-payment' ? (
                          <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-400">
                            Fee Receipt
                          </span>
                        ) : (
                          <button
                            onClick={() => deleteLedgerRow(r._id)}
                            className="rounded-lg border border-zinc-800 bg-obsidian-950 p-1 text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
                <tr className="bg-obsidian-950/80">
                  <td className="border-r border-zinc-800 px-2 py-2 text-center font-mono text-gold-400">+</td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="date"
                      value={incomeDraft.dateKey}
                      onClick={(e) => e.currentTarget.showPicker?.()}
                      onChange={(e) => setIncomeDraft({ ...incomeDraft, dateKey: e.target.value })}
                      className="samurai-input cursor-pointer py-1.5 text-xs [color-scheme:dark]"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="Ref #"
                      value={incomeDraft.voucherNo}
                      onChange={(e) => setIncomeDraft({ ...incomeDraft, voucherNo: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="Student / Payer"
                      value={incomeDraft.partyName}
                      onChange={(e) => setIncomeDraft({ ...incomeDraft, partyName: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <select
                      value={incomeDraft.category}
                      onChange={(e) => setIncomeDraft({ ...incomeDraft, category: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    >
                      {INCOME_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <select
                      value={incomeDraft.paymentSource}
                      onChange={(e) => setIncomeDraft({ ...incomeDraft, paymentSource: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    >
                      <option value="Cash">Cash</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Online Transfer">Online Transfer</option>
                    </select>
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="Description"
                      value={incomeDraft.description}
                      onChange={(e) => setIncomeDraft({ ...incomeDraft, description: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Amount"
                      value={incomeDraft.amount}
                      onChange={(e) => setIncomeDraft({ ...incomeDraft, amount: e.target.value })}
                      className="samurai-input py-1.5 text-right text-xs"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      disabled={adding}
                      onClick={() =>
                        addLedgerRow(
                          { ...incomeDraft, entryType: 'Income' },
                          () =>
                            setIncomeDraft((p) => ({
                              ...p,
                              voucherNo: '',
                              partyName: '',
                              description: '',
                              amount: '',
                            }))
                        )
                      }
                      className="samurai-btn-primary w-full py-1.5 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-emerald-500/40 bg-emerald-500/10 font-mono text-xs font-bold">
                  <td className="border-r border-zinc-800 px-2 py-3 text-center text-emerald-400">Σ</td>
                  <td colSpan="6" className="border-r border-zinc-800 px-3 py-3 text-emerald-300">
                    TOTAL DAILY INCOME (AED) — COUNT: {dailyIncome.length}
                  </td>
                  <td className="border-r border-zinc-800 px-3 py-3 text-right text-emerald-300">
                    {formatAED(summary.totalDailyIncome)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* SHEET 3: DAILY EXPENSES */}
      {subSheet === 'expenses' && (
        <div className="samurai-card overflow-hidden border-zinc-700/80">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-700 bg-obsidian-950 font-mono text-[11px] font-bold text-zinc-500">
                  <th className="w-10 border-r border-zinc-800 px-2 py-1.5 text-center">#</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">A</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">B</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">C</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">D</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">E</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">F</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">G</th>
                  <th className="px-3 py-1.5 text-center">H</th>
                </tr>
                <tr className="border-b border-zinc-700 bg-obsidian-800 text-[11px] font-bold uppercase tracking-wider text-gold-300">
                  <th className="border-r border-zinc-700 px-2 py-3 text-center text-zinc-400">Row</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Date</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Voucher / Inv #</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Vendor / Payee</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Expense Category</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Payment Source</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Description / Notes</th>
                  <th className="border-r border-zinc-700 px-3 py-3 text-right">Amount (AED)</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {dailyExpenses.map((r, idx) => (
                  <tr key={r._id} className="hover:bg-obsidian-800/40">
                    <td className="border-r border-zinc-800 bg-obsidian-950/60 px-2 py-2.5 text-center font-mono text-zinc-500">
                      {idx + 1}
                    </td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 font-mono text-zinc-300">{r.dateKey}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 font-mono text-gold-400">{r.voucherNo || '—'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-200">{r.partyName || '—'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-300">{r.category}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-300">{r.paymentSource}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-400">{r.description || '—'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono font-bold text-rose-400">
                      {formatAED(r.amount)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        onClick={() => deleteLedgerRow(r._id)}
                        className="rounded-lg border border-zinc-800 bg-obsidian-950 p-1 text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="bg-obsidian-950/80">
                  <td className="border-r border-zinc-800 px-2 py-2 text-center font-mono text-gold-400">+</td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="date"
                      value={expenseDraft.dateKey}
                      onClick={(e) => e.currentTarget.showPicker?.()}
                      onChange={(e) => setExpenseDraft({ ...expenseDraft, dateKey: e.target.value })}
                      className="samurai-input cursor-pointer py-1.5 text-xs [color-scheme:dark]"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="INV #"
                      value={expenseDraft.voucherNo}
                      onChange={(e) => setExpenseDraft({ ...expenseDraft, voucherNo: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="Vendor / Payee"
                      value={expenseDraft.partyName}
                      onChange={(e) => setExpenseDraft({ ...expenseDraft, partyName: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <select
                      value={expenseDraft.category}
                      onChange={(e) => setExpenseDraft({ ...expenseDraft, category: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <select
                      value={expenseDraft.paymentSource}
                      onChange={(e) => setExpenseDraft({ ...expenseDraft, paymentSource: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    >
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Card">Card</option>
                      <option value="Main Cash">Main Cash</option>
                    </select>
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="Description"
                      value={expenseDraft.description}
                      onChange={(e) => setExpenseDraft({ ...expenseDraft, description: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Amount"
                      value={expenseDraft.amount}
                      onChange={(e) => setExpenseDraft({ ...expenseDraft, amount: e.target.value })}
                      className="samurai-input py-1.5 text-right text-xs"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      disabled={adding}
                      onClick={() =>
                        addLedgerRow(
                          { ...expenseDraft, entryType: 'Expense' },
                          () =>
                            setExpenseDraft((p) => ({
                              ...p,
                              voucherNo: '',
                              partyName: '',
                              description: '',
                              amount: '',
                            }))
                        )
                      }
                      className="samurai-btn-primary w-full py-1.5 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-rose-500/40 bg-rose-500/10 font-mono text-xs font-bold">
                  <td className="border-r border-zinc-800 px-2 py-3 text-center text-rose-400">Σ</td>
                  <td colSpan="6" className="border-r border-zinc-800 px-3 py-3 text-rose-300">
                    TOTAL DAILY EXPENSES (AED) — COUNT: {dailyExpenses.length}
                  </td>
                  <td className="border-r border-zinc-800 px-3 py-3 text-right text-rose-300">
                    {formatAED(summary.generalDailyExpenses)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* SHEET 4: CLEANING & MAINTENANCE */}
      {subSheet === 'cleaning-maintenance' && (
        <div className="samurai-card overflow-hidden border-zinc-700/80">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-700 bg-obsidian-950 font-mono text-[11px] font-bold text-zinc-500">
                  <th className="w-10 border-r border-zinc-800 px-2 py-1.5 text-center">#</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">A</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">B</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">C</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">D</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">E</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">F</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">G</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">H</th>
                  <th className="px-3 py-1.5 text-center">I</th>
                </tr>
                <tr className="border-b border-zinc-700 bg-obsidian-800 text-[11px] font-bold uppercase tracking-wider text-gold-300">
                  <th className="border-r border-zinc-700 px-2 py-3 text-center text-zinc-400">Row</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Date</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Type</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Area / Equipment</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Vendor / Staff</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Invoice / Ref #</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Status</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Next Due Date</th>
                  <th className="border-r border-zinc-700 px-3 py-3 text-right">Cost (AED)</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {cleaningMaintenance.map((r, idx) => (
                  <tr key={r._id} className="hover:bg-obsidian-800/40">
                    <td className="border-r border-zinc-800 bg-obsidian-950/60 px-2 py-2.5 text-center font-mono text-zinc-500">
                      {idx + 1}
                    </td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 font-mono text-zinc-300">{r.dateKey}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 font-semibold text-gold-300">
                      {r.subType || r.category}
                    </td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-200">{r.description || '—'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-300">{r.partyName || '—'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 font-mono text-zinc-400">{r.voucherNo || '—'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-emerald-400">{r.status || 'Completed'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 font-mono text-zinc-400">{r.nextDueDate || '—'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono font-bold text-rose-400">
                      {formatAED(r.amount)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        onClick={() => deleteLedgerRow(r._id)}
                        className="rounded-lg border border-zinc-800 bg-obsidian-950 p-1 text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="bg-obsidian-950/80">
                  <td className="border-r border-zinc-800 px-2 py-2 text-center font-mono text-gold-400">+</td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="date"
                      value={cmDraft.dateKey}
                      onClick={(e) => e.currentTarget.showPicker?.()}
                      onChange={(e) => setCmDraft({ ...cmDraft, dateKey: e.target.value })}
                      className="samurai-input cursor-pointer py-1.5 text-xs [color-scheme:dark]"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <select
                      value={cmDraft.subType}
                      onChange={(e) => setCmDraft({ ...cmDraft, subType: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    >
                      <option value="Cleaning">Cleaning</option>
                      <option value="Maintenance">Maintenance</option>
                    </select>
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="Area / Equipment"
                      value={cmDraft.description}
                      onChange={(e) => setCmDraft({ ...cmDraft, description: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="Vendor / Staff"
                      value={cmDraft.partyName}
                      onChange={(e) => setCmDraft({ ...cmDraft, partyName: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="Ref #"
                      value={cmDraft.voucherNo}
                      onChange={(e) => setCmDraft({ ...cmDraft, voucherNo: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <select
                      value={cmDraft.status}
                      onChange={(e) => setCmDraft({ ...cmDraft, status: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    >
                      <option value="Completed">Completed</option>
                      <option value="Scheduled">Scheduled</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="date"
                      value={cmDraft.nextDueDate}
                      onClick={(e) => e.currentTarget.showPicker?.()}
                      onChange={(e) => setCmDraft({ ...cmDraft, nextDueDate: e.target.value })}
                      className="samurai-input cursor-pointer py-1.5 text-xs [color-scheme:dark]"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Cost"
                      value={cmDraft.amount}
                      onChange={(e) => setCmDraft({ ...cmDraft, amount: e.target.value })}
                      className="samurai-input py-1.5 text-right text-xs"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      disabled={adding}
                      onClick={() =>
                        addLedgerRow(
                          {
                            ...cmDraft,
                            entryType: 'Cleaning & Maintenance',
                            category: cmDraft.subType,
                          },
                          () =>
                            setCmDraft((p) => ({
                              ...p,
                              description: '',
                              partyName: '',
                              voucherNo: '',
                              amount: '',
                            }))
                        )
                      }
                      className="samurai-btn-primary w-full py-1.5 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </td>
                </tr>
              </tbody>
              <tfoot className="font-mono text-xs font-bold">
                <tr className="border-t border-zinc-700 bg-gold-500/10">
                  <td colSpan="8" className="border-r border-zinc-800 px-3 py-2 text-right text-gold-300">
                    TOTAL CLEANING COST (AED)
                  </td>
                  <td className="border-r border-zinc-800 px-3 py-2 text-right text-zinc-100">
                    {formatAED(summary.totalCleaning)}
                  </td>
                  <td />
                </tr>
                <tr className="border-t border-zinc-800 bg-gold-500/10">
                  <td colSpan="8" className="border-r border-zinc-800 px-3 py-2 text-right text-gold-300">
                    TOTAL MAINTENANCE COST (AED)
                  </td>
                  <td className="border-r border-zinc-800 px-3 py-2 text-right text-zinc-100">
                    {formatAED(summary.totalMaintenance)}
                  </td>
                  <td />
                </tr>
                <tr className="border-t border-rose-500/40 bg-rose-500/10">
                  <td colSpan="8" className="border-r border-zinc-800 px-3 py-2.5 text-right text-rose-300">
                    COMBINED CLEANING & MAINTENANCE TOTAL (AED)
                  </td>
                  <td className="border-r border-zinc-800 px-3 py-2.5 text-right text-rose-300">
                    {formatAED(summary.totalCM)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* SHEET 5: PETTY CASH ACCOUNT (SEPARATE ACCOUNT) */}
      {subSheet === 'petty-cash' && (
        <div className="samurai-card overflow-hidden border-zinc-700/80">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-700 bg-amber-500/10">
                  <td colSpan="7" className="border-r border-zinc-800 px-4 py-2.5 text-right font-bold uppercase tracking-wider text-amber-300">
                    OPENING PETTY CASH BALANCE (BROUGHT FORWARD)
                  </td>
                  <td colSpan="2" className="border-r border-zinc-800 px-3 py-2">
                    <div className="flex items-center justify-end gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={openingInput}
                        onChange={(e) => setOpeningInput(e.target.value)}
                        className="samurai-input w-28 py-1 text-right font-mono text-xs font-bold text-amber-300"
                      />
                      <button
                        type="button"
                        disabled={savingOpening}
                        onClick={saveOpeningBalance}
                        className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-obsidian-950 hover:brightness-110"
                      >
                        <Save className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                  <td />
                </tr>
                <tr className="border-b border-zinc-700 bg-obsidian-950 font-mono text-[11px] font-bold text-zinc-500">
                  <th className="w-10 border-r border-zinc-800 px-2 py-1.5 text-center">#</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">A</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">B</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">C</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">D</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">E</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">F</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">G</th>
                  <th className="border-r border-zinc-800 px-3 py-1.5 text-center">H</th>
                  <th className="px-3 py-1.5 text-center">I</th>
                </tr>
                <tr className="border-b border-zinc-700 bg-obsidian-800 text-[11px] font-bold uppercase tracking-wider text-gold-300">
                  <th className="border-r border-zinc-700 px-2 py-3 text-center text-zinc-400">Row</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Date</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Voucher #</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Petty Cash Category</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Paid To / Source</th>
                  <th className="border-r border-zinc-700 px-3 py-3">Description</th>
                  <th className="border-r border-zinc-700 px-3 py-3 text-right">Cash In / Top-Up</th>
                  <th className="border-r border-zinc-700 px-3 py-3 text-right">Cash Out / Expense</th>
                  <th className="border-r border-zinc-700 px-3 py-3 text-right">Running Balance</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {pettyCash.map((r, idx) => (
                  <tr key={r._id} className="hover:bg-obsidian-800/40">
                    <td className="border-r border-zinc-800 bg-obsidian-950/60 px-2 py-2.5 text-center font-mono text-zinc-500">
                      {idx + 1}
                    </td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 font-mono text-zinc-300">{r.dateKey}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 font-mono text-gold-400">{r.voucherNo || '—'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-200">{r.category}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-300">{r.partyName || '—'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-400">{r.description || '—'}</td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono text-emerald-400">
                      {formatAED(r.cashIn || 0)}
                    </td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono text-rose-400">
                      {formatAED(r.amount || 0)}
                    </td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono font-bold text-amber-300">
                      {formatAED(r.runningBalance || 0)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        onClick={() => deleteLedgerRow(r._id)}
                        className="rounded-lg border border-zinc-800 bg-obsidian-950 p-1 text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="bg-obsidian-950/80">
                  <td className="border-r border-zinc-800 px-2 py-2 text-center font-mono text-gold-400">+</td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="date"
                      value={pettyDraft.dateKey}
                      onClick={(e) => e.currentTarget.showPicker?.()}
                      onChange={(e) => setPettyDraft({ ...pettyDraft, dateKey: e.target.value })}
                      className="samurai-input cursor-pointer py-1.5 text-xs [color-scheme:dark]"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="PCV #"
                      value={pettyDraft.voucherNo}
                      onChange={(e) => setPettyDraft({ ...pettyDraft, voucherNo: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <select
                      value={pettyDraft.category}
                      onChange={(e) => setPettyDraft({ ...pettyDraft, category: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    >
                      {PETTY_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="Paid To / Source"
                      value={pettyDraft.partyName}
                      onChange={(e) => setPettyDraft({ ...pettyDraft, partyName: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="text"
                      placeholder="Description"
                      value={pettyDraft.description}
                      onChange={(e) => setPettyDraft({ ...pettyDraft, description: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Cash In"
                      value={pettyDraft.cashIn}
                      onChange={(e) => setPettyDraft({ ...pettyDraft, cashIn: e.target.value })}
                      className="samurai-input py-1.5 text-right text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Cash Out"
                      value={pettyDraft.amount}
                      onChange={(e) => setPettyDraft({ ...pettyDraft, amount: e.target.value })}
                      className="samurai-input py-1.5 text-right text-xs"
                    />
                  </td>
                  <td className="border-r border-zinc-800 px-3 py-2 text-right font-mono text-zinc-500">
                    Auto
                  </td>
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      disabled={adding}
                      onClick={() =>
                        addLedgerRow(
                          { ...pettyDraft, entryType: 'Petty Cash' },
                          () =>
                            setPettyDraft((p) => ({
                              ...p,
                              voucherNo: '',
                              partyName: '',
                              description: '',
                              cashIn: '0',
                              amount: '',
                            }))
                        )
                      }
                      className="samurai-btn-primary w-full py-1.5 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-amber-500/40 bg-amber-500/10 font-mono text-xs font-bold">
                  <td className="border-r border-zinc-800 px-2 py-3 text-center text-amber-400">Σ</td>
                  <td colSpan="5" className="border-r border-zinc-800 px-3 py-3 text-amber-300">
                    PETTY CASH TOTALS & CLOSING BALANCE (AED) — COUNT: {pettyCash.length}
                  </td>
                  <td className="border-r border-zinc-800 px-3 py-3 text-right text-emerald-400">
                    {formatAED(summary.pettyCashIn)}
                  </td>
                  <td className="border-r border-zinc-800 px-3 py-3 text-right text-rose-400">
                    {formatAED(summary.pettyCashOut)}
                  </td>
                  <td className="border-r border-zinc-800 px-3 py-3 text-right text-amber-300">
                    {formatAED(summary.pettyClosingBalance)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

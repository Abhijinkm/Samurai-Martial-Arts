import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { formatAED, getTodayDateKey } from '../utils/formatters';

const EXPENSE_CATEGORIES = [
  'Cleaning',
  'Maintenance',
  'Rent & Facility',
  'Utilities (ADDC / Internet)',
  'Equipment & Gear',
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

export default function ExpensePettyCashSheet({
  entryType,
  onChangeEntryType,
  month,
  records,
  summary,
  loading,
  onReload,
}) {
  const isPetty = entryType === 'Petty Cash';
  const categories = isPetty ? PETTY_CATEGORIES : EXPENSE_CATEGORIES;

  const [newEntry, setNewEntry] = useState({
    dateKey: getTodayDateKey(),
    voucherNo: '',
    category: categories[0],
    partyName: '',
    description: '',
    cashIn: '0',
    amount: '',
    paymentSource: isPetty ? 'Petty Cash' : 'Main Cash',
  });
  const [adding, setAdding] = useState(false);

  const handleTypeSwitch = (nextType) => {
    const nextCats = nextType === 'Petty Cash' ? PETTY_CATEGORIES : EXPENSE_CATEGORIES;
    setNewEntry((prev) => ({
      ...prev,
      category: nextCats[0],
      paymentSource: nextType === 'Petty Cash' ? 'Petty Cash' : 'Main Cash',
      cashIn: '0',
    }));
    onChangeEntryType(nextType);
  };

  const handleAdd = async () => {
    const hasIn = Number(newEntry.cashIn || 0) > 0;
    const hasOut = Number(newEntry.amount || 0) > 0;
    if (!hasIn && !hasOut) {
      toast.error('Enter an amount (or Cash In for Petty Cash top-up).');
      return;
    }

    setAdding(true);
    try {
      await api.post('/reports/ledger', {
        ...newEntry,
        entryType,
        cashIn: Number(newEntry.cashIn || 0),
        amount: Number(newEntry.amount || 0),
      });
      toast.success(`${entryType} row saved.`);
      setNewEntry((prev) => ({
        ...prev,
        voucherNo: '',
        partyName: '',
        description: '',
        cashIn: '0',
        amount: '',
      }));
      onReload();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save entry.');
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/reports/ledger/${id}`);
      toast.success('Entry deleted.');
      onReload();
    } catch {
      toast.error('Delete failed.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-Account Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-zinc-800 bg-obsidian-900 p-1">
          <button
            onClick={() => handleTypeSwitch('Expense')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              !isPetty ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Daily / Cleaning / Maintenance Expenses
          </button>
          <button
            onClick={() => handleTypeSwitch('Petty Cash')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              isPetty ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Petty Cash Account (Separate)
          </button>
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          {!isPetty ? (
            <>
              <span className="rounded-lg border border-zinc-800 bg-obsidian-900 px-3 py-1.5 text-zinc-300">
                Cleaning: <strong className="font-mono text-gold-300">{formatAED(summary.cleaningTotal || 0)}</strong>
              </span>
              <span className="rounded-lg border border-zinc-800 bg-obsidian-900 px-3 py-1.5 text-zinc-300">
                Maintenance: <strong className="font-mono text-sky-400">{formatAED(summary.maintenanceTotal || 0)}</strong>
              </span>
              <span className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-rose-300">
                Total Expenses: <strong className="font-mono">{formatAED(summary.totalOut || 0)}</strong>
              </span>
            </>
          ) : (
            <>
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-300">
                Cash In: <strong className="font-mono">{formatAED(summary.totalCashIn || 0)}</strong>
              </span>
              <span className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-rose-300">
                Cash Out: <strong className="font-mono">{formatAED(summary.totalOut || 0)}</strong>
              </span>
              <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-amber-300">
                Petty Cash Balance: <strong className="font-mono">{formatAED(summary.netBalance || 0)}</strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Excel-Style Sheet */}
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
                {isPetty && <th className="border-r border-zinc-800 px-3 py-1.5 text-center">F</th>}
                <th className="border-r border-zinc-800 px-3 py-1.5 text-center">
                  {isPetty ? 'G' : 'F'}
                </th>
                <th className="border-r border-zinc-800 px-3 py-1.5 text-center">
                  {isPetty ? 'H' : 'G'}
                </th>
                <th className="px-3 py-1.5 text-center">{isPetty ? 'I' : 'H'}</th>
              </tr>
              <tr className="border-b border-zinc-700 bg-obsidian-800 text-[11px] font-bold uppercase tracking-wider text-gold-300">
                <th className="border-r border-zinc-700 px-2 py-3 text-center text-zinc-400">Row</th>
                <th className="border-r border-zinc-700 px-3 py-3">Date</th>
                <th className="border-r border-zinc-700 px-3 py-3">Voucher #</th>
                <th className="border-r border-zinc-700 px-3 py-3">Category</th>
                <th className="border-r border-zinc-700 px-3 py-3">Vendor / Payee</th>
                <th className="border-r border-zinc-700 px-3 py-3">Description</th>
                {isPetty && (
                  <th className="border-r border-zinc-700 px-3 py-3 text-right">Cash In</th>
                )}
                <th className="border-r border-zinc-700 px-3 py-3 text-right">
                  {isPetty ? 'Cash Out' : 'Amount (AED)'}
                </th>
                <th className="border-r border-zinc-700 px-3 py-3 text-right">
                  {isPetty ? 'Balance' : 'Source'}
                </th>
                <th className="px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={isPetty ? 10 : 9} className="px-4 py-8 text-center text-zinc-500">
                    Loading ledger...
                  </td>
                </tr>
              ) : (
                records.map((r, idx) => (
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
                    <td className="border-r border-zinc-800 px-3 py-2.5 font-medium text-zinc-100">
                      {r.category}
                    </td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-300">
                      {r.partyName || '—'}
                    </td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-400">
                      {r.description || '—'}
                    </td>
                    {isPetty && (
                      <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono text-emerald-400">
                        {formatAED(r.cashIn || 0)}
                      </td>
                    )}
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono text-rose-400">
                      {formatAED(r.amount || 0)}
                    </td>
                    <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono font-bold text-amber-300">
                      {isPetty ? formatAED(r.runningBalance || 0) : r.paymentSource}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        onClick={() => handleDelete(r._id)}
                        className="rounded-lg border border-zinc-800 bg-obsidian-950 p-1 text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}

              {/* Inline Add Row */}
              <tr className="bg-obsidian-950/80">
                <td className="border-r border-zinc-800 px-2 py-2 text-center font-mono text-gold-400">
                  +
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  <input
                    type="date"
                    value={newEntry.dateKey}
                    onClick={(e) => e.currentTarget.showPicker?.()}
                    onChange={(e) => setNewEntry({ ...newEntry, dateKey: e.target.value })}
                    className="samurai-input cursor-pointer py-1.5 text-xs [color-scheme:dark]"
                  />
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  <input
                    type="text"
                    placeholder="Voucher #"
                    value={newEntry.voucherNo}
                    onChange={(e) => setNewEntry({ ...newEntry, voucherNo: e.target.value })}
                    className="samurai-input py-1.5 text-xs"
                  />
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  <select
                    value={newEntry.category}
                    onChange={(e) => setNewEntry({ ...newEntry, category: e.target.value })}
                    className="samurai-input py-1.5 text-xs"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  <input
                    type="text"
                    placeholder="Vendor / Paid To"
                    value={newEntry.partyName}
                    onChange={(e) => setNewEntry({ ...newEntry, partyName: e.target.value })}
                    className="samurai-input py-1.5 text-xs"
                  />
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  <input
                    type="text"
                    placeholder="Description"
                    value={newEntry.description}
                    onChange={(e) => setNewEntry({ ...newEntry, description: e.target.value })}
                    className="samurai-input py-1.5 text-xs"
                  />
                </td>
                {isPetty && (
                  <td className="border-r border-zinc-800 px-2 py-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Cash In"
                      value={newEntry.cashIn}
                      onChange={(e) => setNewEntry({ ...newEntry, cashIn: e.target.value })}
                      className="samurai-input py-1.5 text-right text-xs"
                    />
                  </td>
                )}
                <td className="border-r border-zinc-800 px-2 py-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Amount"
                    value={newEntry.amount}
                    onChange={(e) => setNewEntry({ ...newEntry, amount: e.target.value })}
                    className="samurai-input py-1.5 text-right text-xs"
                  />
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  {isPetty ? (
                    <span className="block text-right font-mono text-zinc-500">Auto</span>
                  ) : (
                    <select
                      value={newEntry.paymentSource}
                      onChange={(e) => setNewEntry({ ...newEntry, paymentSource: e.target.value })}
                      className="samurai-input py-1.5 text-xs"
                    >
                      <option value="Main Cash">Main Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Card">Card</option>
                    </select>
                  )}
                </td>
                <td className="px-2 py-2 text-right">
                  <button
                    type="button"
                    disabled={adding}
                    onClick={handleAdd}
                    className="samurai-btn-primary w-full py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {adding ? 'Saving...' : 'Add'}
                  </button>
                </td>
              </tr>
            </tbody>

            <tfoot>
              <tr className="border-t-2 border-gold-500/40 bg-gold-500/10 font-mono text-xs font-bold">
                <td className="border-r border-zinc-800 px-2 py-3 text-center text-gold-400">Σ</td>
                <td colSpan="5" className="border-r border-zinc-800 px-3 py-3 text-gold-300">
                  COUNT: {summary.entryCount || 0} Entries ({month})
                </td>
                {isPetty && (
                  <td className="border-r border-zinc-800 px-3 py-3 text-right text-emerald-400">
                    {formatAED(summary.totalCashIn || 0)}
                  </td>
                )}
                <td className="border-r border-zinc-800 px-3 py-3 text-right text-rose-400">
                  {formatAED(summary.totalOut || 0)}
                </td>
                <td className="border-r border-zinc-800 px-3 py-3 text-right text-amber-300">
                  {isPetty ? formatAED(summary.netBalance || 0) : 'Main Account'}
                </td>
                <td className="px-3 py-3" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Plus, Trash2, Save, CheckCircle2, Copy, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { formatAED, getTodayDateKey } from '../utils/formatters';

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Card', 'Cheque'];

export default function StaffSalarySheet({
  month,
  records,
  summary,
  loading,
  onReload,
}) {
  const [newRow, setNewRow] = useState({
    staffName: '',
    role: 'Coach / Instructor',
    monthlySalary: '',
    advances: '0',
    paidAmount: '0',
    paymentMethod: 'Cash',
    paymentDate: getTodayDateKey(),
    notes: '',
  });
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});
  const [savingId, setSavingId] = useState(null);

  const calcPending = (monthly, adv, paid) =>
    Math.max(0, Number(monthly || 0) - Number(adv || 0) - Number(paid || 0));

  const handleAddRow = async (e) => {
    e.preventDefault();
    if (!newRow.staffName.trim() || newRow.monthlySalary === '') {
      toast.error('Staff Name and Monthly Salary are required.');
      return;
    }
    setAdding(true);
    try {
      await api.post('/reports/staff-salary', {
        ...newRow,
        month,
        monthlySalary: Number(newRow.monthlySalary || 0),
        advances: Number(newRow.advances || 0),
        paidAmount: Number(newRow.paidAmount || 0),
      });
      toast.success(`Added ${newRow.staffName} to ${month} salary sheet.`);
      setNewRow({
        staffName: '',
        role: 'Coach / Instructor',
        monthlySalary: '',
        advances: '0',
        paidAmount: '0',
        paymentMethod: 'Cash',
        paymentDate: getTodayDateKey(),
        notes: '',
      });
      onReload();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add staff salary row.');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (row) => {
    setEditingId(row._id);
    setEditDraft({
      staffName: row.staffName,
      role: row.role || '',
      monthlySalary: row.monthlySalary ?? 0,
      advances: row.advances ?? 0,
      paidAmount: row.paidAmount ?? 0,
      paymentMethod: row.paymentMethod || 'Cash',
      paymentDate: row.paymentDate || getTodayDateKey(),
      notes: row.notes || '',
    });
  };

  const saveEdit = async (id) => {
    setSavingId(id);
    try {
      await api.put(`/reports/staff-salary/${id}`, editDraft);
      toast.success('Salary row updated.');
      setEditingId(null);
      onReload();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update row.');
    } finally {
      setSavingId(null);
    }
  };

  const payFullBalance = async (row) => {
    const fullPayable = Math.max(0, Number(row.monthlySalary || 0) - Number(row.advances || 0));
    setSavingId(row._id);
    try {
      await api.put(`/reports/staff-salary/${row._id}`, {
        paidAmount: fullPayable,
        paymentDate: row.paymentDate || getTodayDateKey(),
      });
      toast.success(`Settled pending salary for ${row.staffName}.`);
      onReload();
    } catch {
      toast.error('Failed to settle balance.');
    } finally {
      setSavingId(null);
    }
  };

  const handleQuickDateChange = async (row, nextDate) => {
    setSavingId(row._id);
    try {
      await api.put(`/reports/staff-salary/${row._id}`, {
        paymentDate: nextDate,
      });
      toast.success(`Updated payment date for ${row.staffName} to ${nextDate}.`);
      onReload();
    } catch {
      toast.error('Failed to update date.');
    } finally {
      setSavingId(null);
    }
  };

  const deleteRow = async (row) => {
    try {
      await api.delete(`/reports/staff-salary/${row._id}`);
      toast.success(`Removed ${row.staffName}.`);
      onReload();
    } catch {
      toast.error('Failed to delete row.');
    }
  };

  const copyFromPrevious = async () => {
    try {
      const { data } = await api.post('/reports/staff-salary/copy-previous', { month });
      toast.success(data.message);
      onReload();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not copy from previous month.');
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="samurai-card p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400">Staff Count</p>
          <p className="mt-1 font-mono text-xl font-bold text-gold-300">
            {summary.staffCount || 0}
          </p>
        </div>
        <div className="samurai-card p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400">Monthly Salary</p>
          <p className="mt-1 font-mono text-lg font-bold text-zinc-100">
            {formatAED(summary.totalMonthlySalary || 0)}
          </p>
        </div>
        <div className="samurai-card p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400">Salary Advances</p>
          <p className="mt-1 font-mono text-lg font-bold text-sky-400">
            {formatAED(summary.totalAdvances || 0)}
          </p>
        </div>
        <div className="samurai-card p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400">Salary Paid</p>
          <p className="mt-1 font-mono text-lg font-bold text-emerald-400">
            {formatAED(summary.totalPaid || 0)}
          </p>
        </div>
        <div className="samurai-card p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400">Pending Salary</p>
          <p className="mt-1 font-mono text-lg font-bold text-amber-400">
            {formatAED(summary.totalPendingSalary || 0)}
          </p>
        </div>
      </div>

      {/* Sheet Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-obsidian-900/90 px-4 py-3 text-xs">
        <div className="text-zinc-400">
          <span className="font-semibold text-gold-400">Formula:</span>{' '}
          <span className="font-mono text-zinc-200">
            Pending Salary = Monthly Salary − Advances − Paid Amount
          </span>
        </div>
        {records.length === 0 && (
          <button onClick={copyFromPrevious} className="samurai-btn-secondary py-1.5 text-xs">
            <Copy className="h-3.5 w-3.5" />
            Copy Staff from Previous Month
          </button>
        )}
      </div>

      {/* Excel-Style Spreadsheet Table */}
      <div className="samurai-card overflow-hidden border-zinc-700/80">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            {/* Excel Column Letters Row */}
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
              {/* Column Headings Row */}
              <tr className="border-b border-zinc-700 bg-obsidian-800 text-[11px] font-bold uppercase tracking-wider text-gold-300">
                <th className="border-r border-zinc-700 px-2 py-3 text-center text-zinc-400">
                  Row
                </th>
                <th className="min-w-[160px] border-r border-zinc-700 px-3 py-3">Staff Name</th>
                <th className="min-w-[125px] border-r border-zinc-700 px-3 py-3 text-right">
                  Monthly Salary
                </th>
                <th className="min-w-[120px] border-r border-zinc-700 px-3 py-3 text-right">
                  Advances
                </th>
                <th className="min-w-[120px] border-r border-zinc-700 px-3 py-3 text-right">
                  Paid Salary
                </th>
                <th className="min-w-[130px] border-r border-zinc-700 px-3 py-3 text-right">
                  Pending Salary
                </th>
                <th className="min-w-[125px] border-r border-zinc-700 px-3 py-3">
                  Method & Date
                </th>
                <th className="border-r border-zinc-700 px-3 py-3 text-center">Status</th>
                <th className="min-w-[140px] px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan="9" className="px-4 py-8 text-center text-zinc-500">
                    Loading staff salary sheet...
                  </td>
                </tr>
              ) : (
                records.map((row, idx) => {
                  const isEditing = editingId === row._id;
                  const draftPending = isEditing
                    ? calcPending(editDraft.monthlySalary, editDraft.advances, editDraft.paidAmount)
                    : row.pendingSalary;

                  return (
                    <tr key={row._id} className="hover:bg-obsidian-800/40">
                      <td className="border-r border-zinc-800 bg-obsidian-950/60 px-2 py-2.5 text-center font-mono text-zinc-500">
                        {idx + 1}
                      </td>

                      <td className="border-r border-zinc-800 px-3 py-2.5 font-semibold text-zinc-100">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDraft.staffName}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, staffName: e.target.value })
                            }
                            className="samurai-input py-1 text-xs"
                          />
                        ) : (
                          <span onClick={() => startEdit(row)} className="cursor-pointer hover:text-gold-300">
                            {row.staffName}
                          </span>
                        )}
                      </td>

                      <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono text-zinc-200">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={editDraft.monthlySalary}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, monthlySalary: e.target.value })
                            }
                            className="samurai-input py-1 text-right text-xs"
                          />
                        ) : (
                          formatAED(row.monthlySalary)
                        )}
                      </td>

                      <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono text-sky-400">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={editDraft.advances}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, advances: e.target.value })
                            }
                            className="samurai-input py-1 text-right text-xs"
                          />
                        ) : (
                          formatAED(row.advances)
                        )}
                      </td>

                      <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono text-emerald-400">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={editDraft.paidAmount}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, paidAmount: e.target.value })
                            }
                            className="samurai-input py-1 text-right text-xs"
                          />
                        ) : (
                          formatAED(row.paidAmount)
                        )}
                      </td>

                      <td className="border-r border-zinc-800 px-3 py-2.5 text-right font-mono font-bold text-amber-400">
                        {formatAED(draftPending)}
                      </td>

                      <td className="border-r border-zinc-800 px-3 py-2.5 text-zinc-300">
                        {isEditing ? (
                          <div className="space-y-1">
                            <select
                              value={editDraft.paymentMethod}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, paymentMethod: e.target.value })
                              }
                              className="samurai-input py-1 text-xs"
                            >
                              {PAYMENT_METHODS.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                            <input
                              type="date"
                              value={editDraft.paymentDate}
                              onClick={(e) => e.currentTarget.showPicker?.()}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, paymentDate: e.target.value })
                              }
                              className="samurai-input cursor-pointer py-1 text-xs [color-scheme:dark]"
                            />
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <p className="font-medium text-zinc-200">{row.paymentMethod}</p>
                            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-800 bg-obsidian-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300 hover:border-gold-500/40 hover:text-gold-300">
                              <Calendar className="h-3 w-3 text-gold-400" />
                              <input
                                type="date"
                                value={row.paymentDate || getTodayDateKey()}
                                onClick={(e) => e.currentTarget.showPicker?.()}
                                onChange={(e) => handleQuickDateChange(row, e.target.value)}
                                className="cursor-pointer bg-transparent font-mono text-[10px] text-zinc-300 outline-none [color-scheme:dark]"
                              />
                            </label>
                          </div>
                        )}
                      </td>

                      <td className="border-r border-zinc-800 px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            row.status === 'Paid'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : row.status === 'Partial'
                              ? 'bg-sky-500/15 text-sky-400'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>

                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {isEditing ? (
                            <>
                              <button
                                onClick={() => saveEdit(row._id)}
                                disabled={savingId === row._id}
                                className="rounded-lg bg-gold-500 px-2.5 py-1 font-semibold text-obsidian-950 hover:brightness-110"
                              >
                                <Save className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="rounded-lg border border-zinc-700 px-2 py-1 text-zinc-300"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              {row.pendingSalary > 0 && (
                                <button
                                  onClick={() => payFullBalance(row)}
                                  disabled={savingId === row._id}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/20"
                                  title="Pay Remaining Pending Salary"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Pay
                                </button>
                              )}
                              <button
                                onClick={() => startEdit(row)}
                                className="rounded-lg border border-zinc-700 bg-obsidian-950 px-2 py-1 text-[11px] text-zinc-300 hover:border-gold-500/40 hover:text-gold-300"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => deleteRow(row)}
                                className="rounded-lg border border-zinc-800 bg-obsidian-950 p-1 text-rose-400 hover:bg-rose-500/10"
                                title="Delete Row"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}

              {/* Add New Row Inline (Excel Entry Row) */}
              <tr className="bg-obsidian-950/80">
                <td className="border-r border-zinc-800 px-2 py-2.5 text-center font-mono text-gold-400">
                  +
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  <input
                    type="text"
                    placeholder="Staff / Coach Name *"
                    value={newRow.staffName}
                    onChange={(e) => setNewRow({ ...newRow, staffName: e.target.value })}
                    className="samurai-input py-1.5 text-xs"
                  />
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Salary *"
                    value={newRow.monthlySalary}
                    onChange={(e) => setNewRow({ ...newRow, monthlySalary: e.target.value })}
                    className="samurai-input py-1.5 text-right text-xs"
                  />
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Advance"
                    value={newRow.advances}
                    onChange={(e) => setNewRow({ ...newRow, advances: e.target.value })}
                    className="samurai-input py-1.5 text-right text-xs"
                  />
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Paid"
                    value={newRow.paidAmount}
                    onChange={(e) => setNewRow({ ...newRow, paidAmount: e.target.value })}
                    className="samurai-input py-1.5 text-right text-xs"
                  />
                </td>
                <td className="border-r border-zinc-800 px-3 py-2 text-right font-mono font-bold text-amber-300">
                  {formatAED(
                    calcPending(newRow.monthlySalary, newRow.advances, newRow.paidAmount)
                  )}
                </td>
                <td className="border-r border-zinc-800 px-2 py-2">
                  <div className="space-y-1">
                    <select
                      value={newRow.paymentMethod}
                      onChange={(e) => setNewRow({ ...newRow, paymentMethod: e.target.value })}
                      className="samurai-input py-1 text-xs"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={newRow.paymentDate}
                      onClick={(e) => e.currentTarget.showPicker?.()}
                      onChange={(e) => setNewRow({ ...newRow, paymentDate: e.target.value })}
                      className="samurai-input cursor-pointer py-1 font-mono text-[11px] [color-scheme:dark]"
                    />
                  </div>
                </td>
                <td className="border-r border-zinc-800 px-2 py-2 text-center text-[11px] text-zinc-500">
                  Auto
                </td>
                <td className="px-2 py-2 text-right">
                  <button
                    type="button"
                    disabled={adding}
                    onClick={handleAddRow}
                    className="samurai-btn-primary w-full py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {adding ? 'Adding...' : 'Add Row'}
                  </button>
                </td>
              </tr>
            </tbody>

            {/* Excel Summary / Totals Row */}
            <tfoot>
              <tr className="border-t-2 border-gold-500/40 bg-gold-500/10 font-mono text-xs font-bold">
                <td className="border-r border-zinc-800 px-2 py-3 text-center text-gold-400">
                  Σ
                </td>
                <td className="border-r border-zinc-800 px-3 py-3 text-gold-300">
                  COUNT: {summary.staffCount || 0} Staff (Paid: {summary.paidStaffCount || 0} / Due:{' '}
                  {summary.pendingStaffCount || 0})
                </td>
                <td className="border-r border-zinc-800 px-3 py-3 text-right text-zinc-100">
                  {formatAED(summary.totalMonthlySalary || 0)}
                </td>
                <td className="border-r border-zinc-800 px-3 py-3 text-right text-sky-400">
                  {formatAED(summary.totalAdvances || 0)}
                </td>
                <td className="border-r border-zinc-800 px-3 py-3 text-right text-emerald-400">
                  {formatAED(summary.totalPaid || 0)}
                </td>
                <td className="border-r border-zinc-800 px-3 py-3 text-right text-amber-300">
                  {formatAED(summary.totalPendingSalary || 0)}
                </td>
                <td colSpan="3" className="px-3 py-3 text-right text-[11px] text-zinc-400">
                  Sheet Month: {month}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

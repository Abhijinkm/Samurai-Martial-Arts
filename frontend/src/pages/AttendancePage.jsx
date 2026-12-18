import { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  XCircle,
  Search,
  Save,
  CheckCheck,
  History,
  Edit3,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StudentAvatar from '../components/StudentAvatar';
import EditAttendanceModal from '../components/EditAttendanceModal';
import { getCurrentMonthKey, getTodayDateKey } from '../utils/formatters';

export default function AttendancePage() {
  const [tab, setTab] = useState('daily');

  // Daily tab state
  const [date, setDate] = useState(getTodayDateKey());
  const [search, setSearch] = useState('');
  const [roster, setRoster] = useState([]);
  const [summary, setSummary] = useState({
    totalStudents: 0,
    presentCount: 0,
    absentCount: 0,
    unmarkedCount: 0,
  });
  const [pendingMarks, setPendingMarks] = useState({});
  const [loadingDaily, setLoadingDaily] = useState(true);
  const [savingBulk, setSavingBulk] = useState(false);

  // Monthly tab state
  const [month, setMonth] = useState(getCurrentMonthKey());
  const [monthlyRecords, setMonthlyRecords] = useState([]);
  const [loadingMonthly, setLoadingMonthly] = useState(false);

  // Edit modal state
  const [editingRecord, setEditingRecord] = useState(null);

  const fetchDaily = useCallback(async () => {
    setLoadingDaily(true);
    try {
      const { data } = await api.get('/attendance/daily', {
        params: { date, search: search || undefined },
      });
      setRoster(data.roster || []);
      setSummary(data.summary || {});
      setPendingMarks({});
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load daily attendance.');
    } finally {
      setLoadingDaily(false);
    }
  }, [date, search]);

  const fetchMonthly = useCallback(async () => {
    setLoadingMonthly(true);
    try {
      const { data } = await api.get('/attendance/monthly', {
        params: { month, search: search || undefined },
      });
      setMonthlyRecords(data.records || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load monthly attendance.');
    } finally {
      setLoadingMonthly(false);
    }
  }, [month, search]);

  useEffect(() => {
    if (tab === 'daily') {
      const t = setTimeout(fetchDaily, 180);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(fetchMonthly, 180);
      return () => clearTimeout(t);
    }
  }, [tab, fetchDaily, fetchMonthly]);

  const handleSingleMark = async (row, status) => {
    try {
      if (row.marked && row.attendanceId) {
        if (row.status === status) return;
        await api.put(`/attendance/${row.attendanceId}`, { status });
        toast.success(`Updated ${row.student.studentName} to ${status}.`);
      } else {
        await api.post('/attendance', {
          studentId: row.student._id,
          date,
          status,
        });
        toast.success(`Marked ${row.student.studentName} as ${status}.`);
      }
      fetchDaily();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Attendance action failed.');
    }
  };

  const markAllUnmarkedPresent = () => {
    const next = { ...pendingMarks };
    roster.forEach((r) => {
      if (!r.marked) next[r.student._id] = 'Present';
    });
    setPendingMarks(next);
  };

  const saveBulkAttendance = async () => {
    const entries = Object.entries(pendingMarks)
      .filter(([, st]) => st === 'Present' || st === 'Absent')
      .map(([studentId, status]) => ({ studentId, status }));

    if (entries.length === 0) {
      toast.error('Select Present or Absent for at least one unmarked student.');
      return;
    }

    setSavingBulk(true);
    try {
      const { data } = await api.post('/attendance/bulk', {
        date,
        entries,
        allowUpdate: false,
      });
      toast.success(data.message);
      fetchDaily();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Bulk attendance save failed.');
    } finally {
      setSavingBulk(false);
    }
  };

  const draftCount = Object.values(pendingMarks).filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-gold-400">
            Attendance Management
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Mark daily Present/Absent records and review monthly attendance history.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-obsidian-900 p-1 sm:inline-flex sm:w-auto">
          <button
            onClick={() => setTab('daily')}
            className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition sm:gap-2 sm:px-4 ${
              tab === 'daily'
                ? 'bg-gold-500 text-obsidian-950 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <CalendarCheck2 className="h-4 w-4 shrink-0" />
            <span>Daily Attendance</span>
          </button>
          <button
            onClick={() => setTab('monthly')}
            className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition sm:gap-2 sm:px-4 ${
              tab === 'monthly'
                ? 'bg-gold-500 text-obsidian-950 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <History className="h-4 w-4 shrink-0" />
            <span>Monthly History</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="samurai-card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {tab === 'daily' ? (
            <div>
              <label className="samurai-label">Attendance Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="samurai-input"
              />
            </div>
          ) : (
            <div>
              <label className="samurai-label">Select Month</label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="samurai-input"
              />
            </div>
          )}

          <div>
            <label className="samurai-label">Search Name or ID</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="Search student..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="samurai-input pl-10"
              />
            </div>
          </div>
        </div>
      </div>

      {tab === 'daily' ? (
        <>
          {/* Summary Pills & Bulk Actions */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-obsidian-900/90 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
            <div className="grid grid-cols-2 gap-2 text-xs sm:flex sm:flex-wrap sm:gap-3">
              <span className="rounded-lg bg-obsidian-950 px-3 py-1.5 text-zinc-300">
                Total Active: <strong className="font-mono text-zinc-100">{summary.totalStudents}</strong>
              </span>
              <span className="rounded-lg bg-emerald-500/10 px-3 py-1.5 text-emerald-400">
                Present: <strong className="font-mono">{summary.presentCount}</strong>
              </span>
              <span className="rounded-lg bg-rose-500/10 px-3 py-1.5 text-rose-400">
                Absent: <strong className="font-mono">{summary.absentCount}</strong>
              </span>
              <span className="rounded-lg bg-amber-500/10 px-3 py-1.5 text-amber-400">
                Unmarked: <strong className="font-mono">{summary.unmarkedCount}</strong>
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={markAllUnmarkedPresent}
                disabled={summary.unmarkedCount === 0}
                className="samurai-btn-secondary w-full py-2 text-xs sm:w-auto"
              >
                <CheckCheck className="h-4 w-4" />
                Select All Unmarked Present
              </button>
              {draftCount > 0 && (
                <button
                  type="button"
                  onClick={saveBulkAttendance}
                  disabled={savingBulk}
                  className="samurai-btn-primary w-full py-2 text-xs sm:w-auto"
                >
                  <Save className="h-4 w-4" />
                  {savingBulk ? 'Saving...' : `Save Bulk (${draftCount})`}
                </button>
              )}
            </div>
          </div>

          {/* Daily Roster */}
          <div className="samurai-card overflow-hidden">
            {/* Mobile Card View */}
            <div className="divide-y divide-zinc-800/70 md:hidden">
              {loadingDaily ? (
                <div className="px-4 py-10 text-center text-xs text-zinc-500">
                  Loading daily roster...
                </div>
              ) : roster.length === 0 ? (
                <div className="px-4 py-12 text-center text-sm text-zinc-500">
                  No active students found for the selected filter.
                </div>
              ) : (
                roster.map((row) => {
                  const draft = pendingMarks[row.student._id];
                  return (
                    <div key={row.student._id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <StudentAvatar
                            src={row.student.profilePhoto}
                            name={row.student.studentName}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-zinc-100">
                              {row.student.studentName}
                            </p>
                            <p className="font-mono text-xs text-gold-400">
                              {row.student.studentId}
                            </p>
                            <p className="truncate text-[11px] text-zinc-400">
                              {row.student.martialArtsStyle}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right text-xs">
                          {row.marked ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                                row.status === 'Present'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-rose-500/15 text-rose-400'
                              }`}
                            >
                              {row.status}
                            </span>
                          ) : draft ? (
                            <span className="rounded-full border border-gold-500/40 bg-gold-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-gold-300">
                              Pending: {draft}
                            </span>
                          ) : (
                            <span className="text-[11px] text-zinc-500">Not Marked</span>
                          )}
                        </div>
                      </div>

                      {row.marked && row.remarks && (
                        <p className="text-[11px] text-zinc-400">Remarks: {row.remarks}</p>
                      )}

                      <div className="flex items-center gap-2">
                        {!row.marked ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSingleMark(row, 'Present')}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-500/20"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Present
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSingleMark(row, 'Absent')}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20"
                            >
                              <XCircle className="h-4 w-4" />
                              Absent
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={row.status === 'Present'}
                              onClick={() => handleSingleMark(row, 'Present')}
                              className="flex-1 rounded-xl border border-zinc-800 bg-obsidian-950 px-2.5 py-2 text-xs font-semibold text-emerald-400 disabled:opacity-35"
                            >
                              Set Present
                            </button>
                            <button
                              type="button"
                              disabled={row.status === 'Absent'}
                              onClick={() => handleSingleMark(row, 'Absent')}
                              className="flex-1 rounded-xl border border-zinc-800 bg-obsidian-950 px-2.5 py-2 text-xs font-semibold text-rose-400 disabled:opacity-35"
                            >
                              Set Absent
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingRecord({
                                  _id: row.attendanceId,
                                  studentName: row.student.studentName,
                                  studentId: row.student.studentId,
                                  dateKey: date,
                                  status: row.status,
                                  remarks: row.remarks || '',
                                  billed: row.billed,
                                })
                              }
                              className="inline-flex items-center justify-center gap-1 rounded-xl border border-gold-500/35 bg-gold-500/10 px-3 py-2 text-xs font-semibold text-gold-300 transition hover:bg-gold-500/20"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table View */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 bg-obsidian-950/60 text-xs uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-5 py-3.5">Student</th>
                    <th className="px-4 py-3.5">Martial Arts Style</th>
                    <th className="px-4 py-3.5">Current Status</th>
                    <th className="px-5 py-3.5 text-right">Mark / Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {loadingDaily ? (
                    <tr>
                      <td colSpan="4" className="px-5 py-10 text-center text-xs text-zinc-500">
                        Loading daily roster...
                      </td>
                    </tr>
                  ) : roster.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-5 py-12 text-center text-sm text-zinc-500">
                        No active students found for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    roster.map((row) => {
                      const draft = pendingMarks[row.student._id];
                      return (
                        <tr key={row.student._id} className="hover:bg-obsidian-800/40">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <StudentAvatar
                                src={row.student.profilePhoto}
                                name={row.student.studentName}
                                size="sm"
                              />
                              <div>
                                <p className="font-semibold text-zinc-100">
                                  {row.student.studentName}
                                </p>
                                <p className="font-mono text-xs text-gold-400">
                                  {row.student.studentId}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <p className="text-zinc-200">{row.student.martialArtsStyle}</p>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            {row.marked ? (
                              <div>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                                    row.status === 'Present'
                                      ? 'bg-emerald-500/15 text-emerald-400'
                                      : 'bg-rose-500/15 text-rose-400'
                                  }`}
                                >
                                  {row.status}
                                </span>
                                {row.remarks && (
                                  <p className="mt-1 text-[11px] text-zinc-400">{row.remarks}</p>
                                )}
                              </div>
                            ) : draft ? (
                              <span className="rounded-full border border-gold-500/40 bg-gold-500/10 px-2.5 py-0.5 font-semibold text-gold-300">
                                Pending Save: {draft}
                              </span>
                            ) : (
                              <span className="text-zinc-500">Not Marked</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              {!row.marked ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleSingleMark(row, 'Present')}
                                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-500/20"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Present
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSingleMark(row, 'Absent')}
                                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    Absent
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={row.status === 'Present'}
                                    onClick={() => handleSingleMark(row, 'Present')}
                                    className="rounded-lg border border-zinc-800 bg-obsidian-950 px-2.5 py-1.5 text-xs text-emerald-400 disabled:opacity-35"
                                  >
                                    Set Present
                                  </button>
                                  <button
                                    type="button"
                                    disabled={row.status === 'Absent'}
                                    onClick={() => handleSingleMark(row, 'Absent')}
                                    className="rounded-lg border border-zinc-800 bg-obsidian-950 px-2.5 py-1.5 text-xs text-rose-400 disabled:opacity-35"
                                  >
                                    Set Absent
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingRecord({
                                        _id: row.attendanceId,
                                        studentName: row.student.studentName,
                                        studentId: row.student.studentId,
                                        dateKey: date,
                                        status: row.status,
                                        remarks: row.remarks || '',
                                        billed: row.billed,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-gold-500/35 bg-gold-500/10 px-2.5 py-1.5 text-xs font-semibold text-gold-300 transition hover:bg-gold-500/20"
                                    title="Edit Status, Date, Remarks or Delete"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                    Edit
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Monthly Attendance History */
        <div className="samurai-card overflow-hidden">
          {/* Mobile Card View */}
          <div className="divide-y divide-zinc-800/70 md:hidden">
            {loadingMonthly ? (
              <div className="px-4 py-10 text-center text-xs text-zinc-500">
                Loading monthly attendance...
              </div>
            ) : monthlyRecords.length === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-zinc-500">
                No students found for this filter.
              </div>
            ) : (
              monthlyRecords.map((rec) => (
                <div key={rec.student._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <StudentAvatar
                        src={rec.student.profilePhoto}
                        name={rec.student.studentName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-zinc-100">
                          {rec.student.studentName}
                        </p>
                        <p className="font-mono text-xs text-gold-400">{rec.student.studentId}</p>
                        <p className="truncate text-[11px] text-zinc-400">
                          {rec.student.martialArtsStyle}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-sky-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-400">
                      {rec.attendancePercentage}%
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="rounded-lg bg-emerald-500/10 px-2.5 py-1 text-emerald-400">
                      Present: <strong className="font-mono">{rec.presentCount}</strong>
                    </span>
                    <span className="rounded-lg bg-rose-500/10 px-2.5 py-1 text-rose-400">
                      Absent: <strong className="font-mono">{rec.absentCount}</strong>
                    </span>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Marked Dates ({month})
                    </p>
                    {rec.days.length === 0 ? (
                      <span className="text-xs text-zinc-500">No entries</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {rec.days.map((d) => (
                          <button
                            type="button"
                            key={d.dateKey}
                            onClick={() =>
                              setEditingRecord({
                                _id: d._id,
                                studentName: rec.student.studentName,
                                studentId: rec.student.studentId,
                                dateKey: d.dateKey,
                                status: d.status,
                                remarks: d.remarks || '',
                                billed: d.billed,
                              })
                            }
                            className={`rounded border px-2 py-1 font-mono text-[11px] font-bold transition hover:border-gold-400 ${
                              d.status === 'Present'
                                ? 'border-emerald-500/25 bg-emerald-500/15 text-emerald-400'
                                : 'border-rose-500/25 bg-rose-500/15 text-rose-400'
                            }`}
                          >
                            {d.dateKey.slice(8)} {d.status === 'Present' ? 'P' : 'A'}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-obsidian-950/60 text-xs uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-4 py-3.5">Style</th>
                  <th className="px-4 py-3.5 text-center">Present</th>
                  <th className="px-4 py-3.5 text-center">Absent</th>
                  <th className="px-4 py-3.5 text-center">Rate</th>
                  <th className="px-5 py-3.5">Marked Dates ({month})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {loadingMonthly ? (
                  <tr>
                    <td colSpan="6" className="px-5 py-10 text-center text-xs text-zinc-500">
                      Loading monthly attendance...
                    </td>
                  </tr>
                ) : monthlyRecords.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-5 py-12 text-center text-sm text-zinc-500">
                      No students found for this filter.
                    </td>
                  </tr>
                ) : (
                  monthlyRecords.map((rec) => (
                    <tr key={rec.student._id} className="hover:bg-obsidian-800/40">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <StudentAvatar
                            src={rec.student.profilePhoto}
                            name={rec.student.studentName}
                            size="sm"
                          />
                          <div>
                            <p className="font-semibold text-zinc-100">{rec.student.studentName}</p>
                            <p className="font-mono text-xs text-gold-400">
                              {rec.student.studentId}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-400">
                        {rec.student.martialArtsStyle}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono font-bold text-emerald-400">
                        {rec.presentCount}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono font-bold text-rose-400">
                        {rec.absentCount}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono text-sky-400">
                        {rec.attendancePercentage}%
                      </td>
                      <td className="px-5 py-3.5">
                        {rec.days.length === 0 ? (
                          <span className="text-xs text-zinc-500">No entries</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {rec.days.map((d) => (
                              <button
                                type="button"
                                key={d.dateKey}
                                onClick={() =>
                                  setEditingRecord({
                                    _id: d._id,
                                    studentName: rec.student.studentName,
                                    studentId: rec.student.studentId,
                                    dateKey: d.dateKey,
                                    status: d.status,
                                    remarks: d.remarks || '',
                                    billed: d.billed,
                                  })
                                }
                                title={`Click to edit ${d.dateKey}: ${d.status}`}
                                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold transition hover:border-gold-400 ${
                                  d.status === 'Present'
                                    ? 'border-emerald-500/25 bg-emerald-500/15 text-emerald-400'
                                    : 'border-rose-500/25 bg-rose-500/15 text-rose-400'
                                }`}
                              >
                                {d.dateKey.slice(8)} {d.status === 'Present' ? 'P' : 'A'}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EditAttendanceModal
        open={Boolean(editingRecord)}
        record={editingRecord}
        onClose={() => setEditingRecord(null)}
        onSaved={() => {
          if (tab === 'daily') fetchDaily();
          else fetchMonthly();
        }}
      />
    </div>
  );
}

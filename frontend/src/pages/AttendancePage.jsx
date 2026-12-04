import { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  XCircle,
  Search,
  Save,
  CheckCheck,
  History,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StudentAvatar from '../components/StudentAvatar';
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

  const toggleDraftMark = (studentId, status) => {
    setPendingMarks((prev) => ({
      ...prev,
      [studentId]: prev[studentId] === status ? undefined : status,
    }));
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

        <div className="inline-flex rounded-xl border border-zinc-800 bg-obsidian-900 p-1">
          <button
            onClick={() => setTab('daily')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'daily'
                ? 'bg-gold-500 text-obsidian-950 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <CalendarCheck2 className="h-4 w-4" />
            Daily Attendance
          </button>
          <button
            onClick={() => setTab('monthly')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'monthly'
                ? 'bg-gold-500 text-obsidian-950 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <History className="h-4 w-4" />
            Monthly History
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
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800/80 bg-obsidian-900/90 p-4 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-3 text-xs">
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

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={markAllUnmarkedPresent}
                disabled={summary.unmarkedCount === 0}
                className="samurai-btn-secondary py-2 text-xs"
              >
                <CheckCheck className="h-4 w-4" />
                Select All Unmarked Present
              </button>
              {draftCount > 0 && (
                <button
                  type="button"
                  onClick={saveBulkAttendance}
                  disabled={savingBulk}
                  className="samurai-btn-primary py-2 text-xs"
                >
                  <Save className="h-4 w-4" />
                  {savingBulk ? 'Saving...' : `Save Bulk (${draftCount})`}
                </button>
              )}
            </div>
          </div>

          {/* Daily Roster */}
          <div className="samurai-card overflow-hidden">
            <div className="overflow-x-auto">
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
                              <div className="flex items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                                    row.status === 'Present'
                                      ? 'bg-emerald-500/15 text-emerald-400'
                                      : 'bg-rose-500/15 text-rose-400'
                                  }`}
                                >
                                  {row.status}
                                </span>
                                {row.billed && (
                                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                                    Billed
                                  </span>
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
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleDraftMark(
                                        row.student._id,
                                        draft === 'Present' ? 'Absent' : 'Present'
                                      )
                                    }
                                    className="rounded-lg border border-zinc-700 bg-obsidian-950 px-2.5 py-1.5 text-[11px] text-zinc-400 hover:border-gold-500/40 hover:text-gold-300"
                                    title="Queue for Bulk Save"
                                  >
                                    {draft ? `Queued: ${draft}` : '+ Queue'}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={row.billed || row.status === 'Present'}
                                    onClick={() => handleSingleMark(row, 'Present')}
                                    className="rounded-lg border border-zinc-800 bg-obsidian-950 px-2.5 py-1.5 text-xs text-emerald-400 disabled:opacity-35"
                                  >
                                    Set Present
                                  </button>
                                  <button
                                    type="button"
                                    disabled={row.billed || row.status === 'Absent'}
                                    onClick={() => handleSingleMark(row, 'Absent')}
                                    className="rounded-lg border border-zinc-800 bg-obsidian-950 px-2.5 py-1.5 text-xs text-rose-400 disabled:opacity-35"
                                  >
                                    Set Absent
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
          <div className="overflow-x-auto">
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
                              <span
                                key={d.dateKey}
                                title={`${d.dateKey}: ${d.status}`}
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                  d.status === 'Present'
                                    ? 'bg-emerald-500/15 text-emerald-400'
                                    : 'bg-rose-500/15 text-rose-400'
                                }`}
                              >
                                {d.dateKey.slice(8)} {d.status === 'Present' ? 'P' : 'A'}
                              </span>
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
    </div>
  );
}

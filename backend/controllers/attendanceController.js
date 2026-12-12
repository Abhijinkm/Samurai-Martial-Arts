import Attendance from '../models/Attendance.js';
import Student from '../models/Student.js';
import { getMonthBoundaries, normalizeDateKey } from '../utils/helpers.js';

/**
 * POST /api/attendance
 * Mark attendance for a single student on a specific date. Prevents duplicates.
 */
export const markAttendance = async (req, res, next) => {
  try {
    const { studentId, date, status, remarks } = req.body;
    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found.',
      });
    }

    const { dateKey, dateObj } = normalizeDateKey(date);

    const existing = await Attendance.findOne({ student: student._id, dateKey });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Attendance already marked as ${existing.status} for ${student.studentName} on ${dateKey}.`,
      });
    }

    const record = await Attendance.create({
      student: student._id,
      studentId: student.studentId,
      date: dateObj,
      dateKey,
      batch: student.batch || '',
      status,
      remarks: remarks || '',
    });

    res.status(201).json({
      success: true,
      message: `Marked ${student.studentName} as ${status} for ${dateKey}.`,
      attendance: record,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/attendance/bulk
 * Mark attendance for multiple students for a given date.
 * Rejects duplicates by default unless overwrite=true is explicitly requested for corrections.
 */
export const markBulkAttendance = async (req, res, next) => {
  try {
    const { date, entries, allowUpdate = false } = req.body;
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least one attendance entry.',
      });
    }

    const { dateKey, dateObj } = normalizeDateKey(date);
    const studentIds = entries.map((e) => e.studentId);
    const students = await Student.find({ _id: { $in: studentIds } });
    const studentMap = new Map(students.map((s) => [String(s._id), s]));

    const existingRecords = await Attendance.find({
      student: { $in: studentIds },
      dateKey,
    });
    const existingMap = new Map(existingRecords.map((r) => [String(r.student), r]));

    const created = [];
    const updated = [];
    const skippedDuplicates = [];

    for (const entry of entries) {
      const student = studentMap.get(String(entry.studentId));
      if (!student) continue;

      const existing = existingMap.get(String(student._id));
      if (existing) {
        if (allowUpdate) {
          existing.status = entry.status;
          existing.remarks = entry.remarks || '';
          await existing.save();
          updated.push(existing);
        } else {
          skippedDuplicates.push({
            studentId: student.studentId,
            studentName: student.studentName,
            existingStatus: existing.status,
          });
        }
      } else {
        const record = await Attendance.create({
          student: student._id,
          studentId: student.studentId,
          date: dateObj,
          dateKey,
          batch: student.batch || '',
          status: entry.status,
          remarks: entry.remarks || '',
        });
        created.push(record);
      }
    }

    res.status(created.length > 0 ? 201 : 200).json({
      success: true,
      dateKey,
      createdCount: created.length,
      updatedCount: updated.length,
      duplicateCount: skippedDuplicates.length,
      skippedDuplicates,
      message:
        skippedDuplicates.length > 0 && created.length === 0 && updated.length === 0
          ? `Attendance was already recorded for ${skippedDuplicates.length} student(s) on ${dateKey}.`
          : `Saved attendance for ${dateKey}: ${created.length} created${
              updated.length ? `, ${updated.length} updated` : ''
            }${skippedDuplicates.length ? `, ${skippedDuplicates.length} duplicate(s) skipped` : ''}.`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/attendance/:id
 * Update an existing attendance record (status, date, and/or remarks).
 */
export const updateAttendance = async (req, res, next) => {
  try {
    const { status, date, remarks } = req.body;
    const record = await Attendance.findById(req.params.id).populate('student', 'studentName studentId');
    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Attendance record not found.',
      });
    }

    let nextDateKey = record.dateKey;
    let nextDateObj = record.date;
    if (date !== undefined && date !== '') {
      const normalized = normalizeDateKey(date);
      nextDateKey = normalized.dateKey;
      nextDateObj = normalized.dateObj;
    }

    const dateChanged = nextDateKey !== record.dateKey;

    if (dateChanged) {
      const duplicate = await Attendance.findOne({
        _id: { $ne: record._id },
        student: record.student._id || record.student,
        dateKey: nextDateKey,
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Attendance already marked as ${duplicate.status} for this student on ${nextDateKey}.`,
        });
      }
      record.date = nextDateObj;
      record.dateKey = nextDateKey;
    }

    if (status) record.status = status;
    if (remarks !== undefined) record.remarks = remarks;
    await record.save();

    res.json({
      success: true,
      message: 'Attendance record updated.',
      attendance: record,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/attendance/:id
 * Delete an attendance record.
 */
export const deleteAttendance = async (req, res, next) => {
  try {
    const record = await Attendance.findById(req.params.id);
    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Attendance record not found.',
      });
    }

    await Attendance.deleteOne({ _id: record._id });

    res.json({
      success: true,
      message: `Deleted attendance record for ${record.dateKey}.`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/attendance/daily?date=YYYY-MM-DD&batch=...&search=...
 * Returns active students merged with any existing attendance record on that date.
 */
export const getDailyAttendance = async (req, res, next) => {
  try {
    const { date, batch, search } = req.query;
    const { dateKey } = normalizeDateKey(date);

    const studentFilter = { status: 'Active' };
    if (batch) studentFilter.batch = batch;
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      studentFilter.$or = [{ studentName: regex }, { studentId: regex }];
    }

    const students = await Student.find(studentFilter).sort({ studentName: 1 }).lean();
    const studentIds = students.map((s) => s._id);

    const records = await Attendance.find({
      dateKey,
      student: { $in: studentIds },
    }).lean();

    const recordMap = new Map(records.map((r) => [String(r.student), r]));

    const roster = students.map((s) => {
      const rec = recordMap.get(String(s._id));
      return {
        student: s,
        attendanceId: rec?._id || null,
        status: rec?.status || null,
        remarks: rec?.remarks || '',
        billed: rec?.billed || false,
        marked: Boolean(rec),
      };
    });

    const presentCount = roster.filter((r) => r.status === 'Present').length;
    const absentCount = roster.filter((r) => r.status === 'Absent').length;
    const unmarkedCount = roster.filter((r) => !r.marked).length;

    res.json({
      success: true,
      dateKey,
      summary: {
        totalStudents: roster.length,
        presentCount,
        absentCount,
        unmarkedCount,
      },
      roster,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/attendance/monthly?month=YYYY-MM&batch=...&search=...
 */
export const getMonthlyAttendance = async (req, res, next) => {
  try {
    const { month, batch, search } = req.query;
    const { monthKey, start, end } = getMonthBoundaries(month);

    const studentFilter = {};
    if (batch) studentFilter.batch = batch;
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      studentFilter.$or = [{ studentName: regex }, { studentId: regex }];
    }

    const students = await Student.find(studentFilter).sort({ studentName: 1 }).lean();
    const studentIds = students.map((s) => s._id);

    const records = await Attendance.find({
      student: { $in: studentIds },
      date: { $gte: start, $lte: end },
    })
      .sort({ dateKey: 1 })
      .lean();

    const byStudent = new Map();
    for (const r of records) {
      const key = String(r.student);
      if (!byStudent.has(key)) byStudent.set(key, []);
      byStudent.get(key).push(r);
    }

    const rows = students.map((s) => {
      const list = byStudent.get(String(s._id)) || [];
      const presentCount = list.filter((x) => x.status === 'Present').length;
      const absentCount = list.filter((x) => x.status === 'Absent').length;
      const totalMarked = presentCount + absentCount;
      const attendancePercentage =
        totalMarked > 0 ? Math.round((presentCount / totalMarked) * 100) : 0;

      return {
        student: {
          _id: s._id,
          studentId: s.studentId,
          studentName: s.studentName,
          batch: s.batch,
          martialArtsStyle: s.martialArtsStyle,
          profilePhoto: s.profilePhoto,
          status: s.status,
        },
        presentCount,
        absentCount,
        totalMarked,
        attendancePercentage,
        days: list.map((d) => ({
          _id: d._id,
          dateKey: d.dateKey,
          status: d.status,
          remarks: d.remarks || '',
          billed: d.billed,
        })),
      };
    });

    res.json({
      success: true,
      month: monthKey,
      count: rows.length,
      records: rows,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/attendance/student/:studentId
 */
export const getStudentAttendanceHistory = async (req, res, next) => {
  try {
    const records = await Attendance.find({ student: req.params.studentId })
      .sort({ dateKey: -1 })
      .lean();

    res.json({
      success: true,
      count: records.length,
      records,
    });
  } catch (error) {
    next(error);
  }
};

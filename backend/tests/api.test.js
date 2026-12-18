import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_samurai_jwt_secret_123456';
process.env.JWT_EXPIRES_IN = '1d';

const { default: app } = await import('../app.js');
const { default: Student } = await import('../models/Student.js');

let mongoServer;
let token;
let monthlyStudentId;
let attendanceStudentId;

describe('Samurai Martial Arts Academy REST API', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create({
      binary: { version: '7.0.14' },
    });
    await mongoose.connect(mongoServer.getUri());
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/dashboard');
    assert.equal(res.status, 401);
  });

  it('registers initial admin and logs in with JWT', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Sensei Admin',
      email: 'admin@samuraiacademy.ae',
      password: 'Password123',
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.token);

    const login = await request(app).post('/api/auth/login').send({
      email: 'admin@samuraiacademy.ae',
      password: 'Password123',
    });
    assert.equal(login.status, 200);
    assert.ok(login.body.token);
    token = login.body.token;

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.admin.email, 'admin@samuraiacademy.ae');
  });

  it('admits Monthly Package and Attendance Count Package students with auto Student IDs', async () => {
    const res1 = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentName: 'Zayed Al Mansoori',
        dateOfBirth: '2012-05-14',
        gender: 'Male',
        phoneNumber: '+971501112233',
        parentContactNumber: '+971509998877',
        address: 'Al Khalidiya, Abu Dhabi',
        joiningDate: '2026-12-01',
        martialArtsStyle: 'Shotokan Karate',
        batch: 'Kids Beginners (04:30 PM - 05:30 PM)',
        monthlyFee: 450,
        feePaymentType: 'Monthly Package',
      });

    assert.equal(res1.status, 201);
    assert.match(res1.body.student.studentId, /^SMAA-\d{4}-0001$/);
    monthlyStudentId = res1.body.student._id;

    const res2 = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentName: 'Mariam Al Dhaheri',
        dateOfBirth: '2006-08-22',
        gender: 'Female',
        phoneNumber: '+971554443322',
        parentContactNumber: '+971551112200',
        address: 'Al Bateen, Abu Dhabi',
        joiningDate: '2026-12-01',
        martialArtsStyle: 'Brazilian Jiu-Jitsu (BJJ)',
        batch: 'Ladies Only Dojo (07:30 PM - 08:30 PM)',
        monthlyFee: 65,
        pricePerClass: 65,
        feePaymentType: 'Attendance Count Package',
      });

    assert.equal(res2.status, 201);
    assert.match(res2.body.student.studentId, /^SMAA-\d{4}-0002$/);
    attendanceStudentId = res2.body.student._id;
  });

  it('marks attendance and prevents duplicate entries for the same student and date', async () => {
    const m1 = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentId: monthlyStudentId,
        date: '2026-12-04',
        status: 'Present',
      });
    assert.equal(m1.status, 201);

    const dup = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentId: monthlyStudentId,
        date: '2026-12-04',
        status: 'Absent',
      });
    assert.equal(dup.status, 409);

    // Mark Attendance Count student Present twice
    const b1 = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentId: attendanceStudentId,
        date: '2026-12-04',
        status: 'Present',
      });
    assert.equal(b1.status, 201);

    const b2 = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentId: attendanceStudentId,
        date: '2026-12-05',
        status: 'Present',
      });
    assert.equal(b2.status, 201);
  });

  it('collects Monthly Package and Attendance Count Package fees and generates receipts', async () => {
    const payMonthly = await request(app)
      .post('/api/fees/collect')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentId: monthlyStudentId,
        amount: 450,
        paymentDate: '2026-12-04',
        nextDueDate: '2027-01-04',
        paymentMethod: 'Card',
      });
    assert.equal(payMonthly.status, 201);
    assert.match(payMonthly.body.payment.receiptNumber, /^RCP-\d{4}-0001$/);
    assert.equal(payMonthly.body.student.feeStatus, 'Paid');

    const unbilledBefore = await request(app)
      .get(`/api/fees/unbilled/${attendanceStudentId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(unbilledBefore.status, 200);
    assert.equal(unbilledBefore.body.attendedClassesCount, 2);
    assert.equal(unbilledBefore.body.totalPayable, 130);

    const payAtt = await request(app)
      .post('/api/fees/collect')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentId: attendanceStudentId,
        paymentDate: '2026-12-05',
        paymentMethod: 'Cash',
        pricePerClass: 65,
      });
    assert.equal(payAtt.status, 201);
    assert.equal(payAtt.body.payment.amount, 130);
    assert.equal(payAtt.body.payment.attendedClassesCount, 2);

    const unbilledAfter = await request(app)
      .get(`/api/fees/unbilled/${attendanceStudentId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(unbilledAfter.body.attendedClassesCount, 0);
  });

  it('tracks automatic monthly fee expiry and aggregates dashboard and reports', async () => {
    // Force monthly student nextDueDate into the past to verify auto-expiry tracking
    await Student.findByIdAndUpdate(monthlyStudentId, {
      nextDueDate: new Date('2025-01-01T00:00:00.000Z'),
    });

    const dash = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(dash.status, 200);
    assert.equal(dash.body.stats.totalStudents, 2);
    assert.equal(dash.body.stats.activeStudents, 2);
    assert.equal(dash.body.stats.pendingFeesCount, 1);
    assert.equal(dash.body.stats.pendingFeesAmount, 450);

    const pendingReport = await request(app)
      .get('/api/reports/fees/pending')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(pendingReport.status, 200);
    assert.equal(pendingReport.body.records.length, 1);
    assert.equal(pendingReport.body.records[0].dueStatus, 'Expired');

    const dailyReport = await request(app)
      .get('/api/reports/attendance/daily?date=2026-12-04')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(dailyReport.status, 200);
    assert.equal(dailyReport.body.summary.presentCount, 2);
  });

  it('updates and deletes student records cleanly', async () => {
    const upd = await request(app)
      .put(`/api/students/${monthlyStudentId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ phoneNumber: '+971509876543' });
    assert.equal(upd.status, 200);
    assert.equal(upd.body.student.phoneNumber, '+971509876543');

    const del = await request(app)
      .delete(`/api/students/${monthlyStudentId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(del.status, 200);

    const check = await request(app)
      .get(`/api/students/${monthlyStudentId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(check.status, 404);
  });

  it('supports 1 Month (350), 3 Month (900), 6 Month (1500), and 1 Year (2500) packages with auto due dates', async () => {
    const s3 = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentName: 'Hamdan Al Nuaimi',
        dateOfBirth: '2010-03-11',
        gender: 'Male',
        phoneNumber: '+971502223344',
        parentContactNumber: '+971502223355',
        joiningDate: '2026-01-10',
        martialArtsStyle: 'Kung Fu',
        monthlyFee: 900,
        feePaymentType: '3 Month Package',
      });
    assert.equal(s3.status, 201);
    assert.equal(s3.body.student.monthlyFee, 900);

    const pay3 = await request(app)
      .post('/api/fees/collect')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentId: s3.body.student._id,
        paymentDate: '2026-01-10',
        paymentMethod: 'Card',
      });
    assert.equal(pay3.status, 201);
    assert.equal(pay3.body.payment.amount, 900);
    assert.equal(pay3.body.payment.nextDueDate.slice(0, 10), '2026-04-10');

    const sYear = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentName: 'Rashid Al Suwaidi',
        dateOfBirth: '2004-07-19',
        gender: 'Male',
        phoneNumber: '+971503334455',
        parentContactNumber: '+971503334466',
        joiningDate: '2026-01-10',
        martialArtsStyle: 'Kalaripayattu (Kalari)',
        monthlyFee: 2500,
        feePaymentType: '1 Year Package',
      });
    assert.equal(sYear.status, 201);

    const payYear = await request(app)
      .post('/api/fees/collect')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentId: sYear.body.student._id,
        paymentDate: '2026-01-10',
        paymentMethod: 'Bank Transfer',
      });
    assert.equal(payYear.status, 201);
    assert.equal(payYear.body.payment.amount, 2500);
    assert.equal(payYear.body.payment.nextDueDate.slice(0, 10), '2027-01-10');
  });

  it('triggers count-based and monthly due reminders and supports 1-click same-fee renewal', async () => {
    // 1. Attendance count student with reminderClassCount = 2
    const countStu = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentName: 'Kareem Al Blooshi',
        dateOfBirth: '2011-02-15',
        gender: 'Male',
        phoneNumber: '+971504445566',
        parentContactNumber: '+971504445577',
        martialArtsStyle: 'Muay Thai',
        monthlyFee: 60,
        pricePerClass: 60,
        feePaymentType: 'Attendance Count Package',
        reminderClassCount: 2,
      });
    assert.equal(countStu.status, 201);
    const countId = countStu.body.student._id;

    // 1st attended class -> upcoming reminder
    await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({ studentId: countId, date: '2026-12-01', status: 'Present' });

    const rem1 = await request(app)
      .get('/api/fees/reminders?reminderType=count')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(rem1.status, 200);
    const found1 = rem1.body.reminders.find((r) => String(r._id) === countId);
    assert.equal(found1.urgency, 'upcoming');

    // 2nd attended class -> due now
    await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({ studentId: countId, date: '2026-12-02', status: 'Present' });

    const rem2 = await request(app)
      .get('/api/fees/reminders?reminderType=count')
      .set('Authorization', `Bearer ${token}`);
    const found2 = rem2.body.reminders.find((r) => String(r._id) === countId);
    assert.equal(found2.urgency, 'due');
    assert.equal(found2.amountDue, 120);

    // 2. Mark reminder sent & test 1-click same-fee renewal on a 1-Month student
    const mStu = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentName: 'Noura Al Mazrouei',
        dateOfBirth: '2008-09-20',
        gender: 'Female',
        phoneNumber: '+971506667788',
        parentContactNumber: '+971506667799',
        martialArtsStyle: 'Kung Fu',
        monthlyFee: 350,
        feePaymentType: '1 Month Package',
        reminderDaysBefore: 5,
      });
    assert.equal(mStu.status, 201);
    const mId = mStu.body.student._id;

    const sentRes = await request(app)
      .post(`/api/fees/reminders/${mId}/mark-sent`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(sentRes.status, 200);
    assert.ok(sentRes.body.lastReminderSentAt);

    const renewRes = await request(app)
      .post(`/api/fees/quick-renew/${mId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ paymentMethod: 'Card' });
    assert.equal(renewRes.status, 201);
    assert.equal(renewRes.body.payment.amount, 350);
    assert.equal(renewRes.body.student.feeStatus, 'Paid');

    // 3. Verify 1 Month Package student reaching 8 attended classes triggers automatic count reminder
    for (let d = 1; d <= 8; d++) {
      const attRes = await request(app)
        .post('/api/attendance')
        .set('Authorization', `Bearer ${token}`)
        .send({
          studentId: mId,
          date: `2026-12-${String(d).padStart(2, '0')}`,
          status: 'Present',
        });
      assert.equal(attRes.status, 201);
    }

    const remAfter8 = await request(app)
      .get('/api/fees/reminders')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(remAfter8.status, 200);
    const nouraRem = remAfter8.body.reminders.find((r) => String(r._id) === mId);
    assert.ok(nouraRem);
    assert.equal(nouraRem.urgency, 'due');
    assert.equal(nouraRem.unbilledClassesCount, 8);
    assert.equal(nouraRem.amountDue, 350);

    // Renewing again resets the 8-class counter back to 0
    await request(app)
      .post(`/api/fees/quick-renew/${mId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ paymentMethod: 'Cash' });

    const remAfterRenew = await request(app)
      .get('/api/fees/reminders')
      .set('Authorization', `Bearer ${token}`);
    const nouraCleared = remAfterRenew.body.reminders.find((r) => String(r._id) === mId);
    assert.equal(nouraCleared, undefined);
  });

  it('manages Staff Salary Sheet (advances & pending) and Petty Cash ledger', async () => {
    const createSal = await request(app)
      .post('/api/reports/staff-salary')
      .set('Authorization', `Bearer ${token}`)
      .send({
        month: '2026-12',
        staffName: 'Sensei Hiroshi',
        role: 'Head Karate Coach',
        monthlySalary: 5000,
        advances: 800,
        paidAmount: 2200,
        paymentMethod: 'Bank Transfer',
      });
    assert.equal(createSal.status, 201);
    assert.equal(createSal.body.record.pendingSalary, 2000);
    assert.equal(createSal.body.record.status, 'Partial');

    const salId = createSal.body.record._id;
    const updSal = await request(app)
      .put(`/api/reports/staff-salary/${salId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ paidAmount: 4200 });
    assert.equal(updSal.status, 200);
    assert.equal(updSal.body.record.pendingSalary, 0);
    assert.equal(updSal.body.record.status, 'Paid');

    const sheet = await request(app)
      .get('/api/reports/staff-salary?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(sheet.status, 200);
    assert.equal(sheet.body.summary.staffCount, 1);
    assert.equal(sheet.body.summary.totalAdvances, 800);

    await request(app)
      .post('/api/reports/ledger')
      .set('Authorization', `Bearer ${token}`)
      .send({
        entryType: 'Petty Cash',
        dateKey: '2026-12-01',
        category: 'Petty Cash Top-Up',
        cashIn: 1000,
        amount: 0,
      });

    await request(app)
      .post('/api/reports/ledger')
      .set('Authorization', `Bearer ${token}`)
      .send({
        entryType: 'Petty Cash',
        dateKey: '2026-12-02',
        category: 'Cleaning Supplies',
        cashIn: 0,
        amount: 150,
      });

    const ledger = await request(app)
      .get('/api/reports/ledger?entryType=Petty%20Cash&month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(ledger.status, 200);
    assert.equal(ledger.body.summary.netBalance, 850);
    assert.equal(ledger.body.records[1].runningBalance, 850);

    // Petty Cash Opening Balance + Cleaning & Maintenance + Full Workbook Summary
    const openRes = await request(app)
      .post('/api/reports/ledger/petty-opening')
      .set('Authorization', `Bearer ${token}`)
      .send({ month: '2026-12', openingBalance: 2000 });
    assert.equal(openRes.status, 200);

    await request(app)
      .post('/api/reports/ledger')
      .set('Authorization', `Bearer ${token}`)
      .send({
        entryType: 'Cleaning & Maintenance',
        dateKey: '2026-12-03',
        subType: 'Cleaning',
        category: 'Cleaning',
        description: 'Tatami Mats Sanitization',
        amount: 320,
      });

    const wbRes = await request(app)
      .get('/api/reports/workbook?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(wbRes.status, 200);
    assert.equal(wbRes.body.summary.pettyOpeningBalance, 2000);
    assert.equal(wbRes.body.summary.pettyClosingBalance, 2850);
    assert.equal(wbRes.body.summary.totalCleaning, 320);
    assert.equal(wbRes.body.summary.totalCoachSalaries, 5000);
  });

  it('triggers 1-month fee reminder after 1 month passes even with fewer than 8 classes', async () => {
    const pastJoin = new Date();
    pastJoin.setUTCMonth(pastJoin.getUTCMonth() - 2);
    const pastJoinStr = pastJoin.toISOString().slice(0, 10);

    const createRes = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentName: 'Tariq Al Dhaheri',
        gender: 'Male',
        phoneNumber: '+971507778899',
        joiningDate: pastJoinStr,
        martialArtsStyle: 'Karate',
        monthlyFee: 350,
        pricePerClass: 60,
        feePaymentType: 'Attendance Count Package',
        reminderClassCount: 8,
      });
    assert.equal(createRes.status, 201);
    const tid = createRes.body.student._id;
    assert.ok(createRes.body.student.nextDueDate);

    // Attend only 3 classes (< 8), but 1 month duration has passed
    for (let d = 1; d <= 3; d++) {
      const att = await request(app)
        .post('/api/attendance')
        .set('Authorization', `Bearer ${token}`)
        .send({
          studentId: tid,
          date: `2026-12-${String(d).padStart(2, '0')}`,
          status: 'Present',
        });
      assert.equal(att.status, 201);
    }

    const remRes = await request(app)
      .get('/api/fees/reminders')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(remRes.status, 200);
    const tariqRem = remRes.body.reminders.find((r) => String(r._id) === tid);
    assert.ok(tariqRem);
    assert.equal(tariqRem.urgency, 'due');
    assert.equal(tariqRem.reminderCategory, 'monthly');
    assert.equal(tariqRem.amountDue, 180);

    // Collecting fee resets the 1-month cycle and clears the reminder
    const collectRes = await request(app)
      .post('/api/fees/collect')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentId: tid,
        paymentMethod: 'Cash',
        pricePerClass: 60,
      });
    assert.equal(collectRes.status, 201);

    const afterCollect = await request(app)
      .get('/api/fees/reminders')
      .set('Authorization', `Bearer ${token}`);
    const cleared = afterCollect.body.reminders.find((r) => String(r._id) === tid);
    assert.equal(cleared, undefined);

    // Legacy student saved with reminderMode='count' and nextDueDate=null whose joiningDate was >1 month ago still shows
    const legacyStu = await Student.create({
      studentId: 'SMAA-2026-9999',
      studentName: 'Legacy Count Student',
      gender: 'Male',
      phoneNumber: '+971508889900',
      joiningDate: pastJoin,
      martialArtsStyle: 'Karate',
      monthlyFee: 350,
      pricePerClass: 60,
      feePaymentType: 'Attendance Count Package',
      reminderMode: 'count',
      reminderClassCount: 8,
      nextDueDate: null,
      status: 'Active',
    });

    const legacyRemRes = await request(app)
      .get('/api/fees/reminders')
      .set('Authorization', `Bearer ${token}`);
    const legacyFound = legacyRemRes.body.reminders.find(
      (r) => String(r._id) === String(legacyStu._id)
    );
    assert.ok(legacyFound);
    assert.equal(legacyFound.urgency, 'due');
    assert.equal(legacyFound.reminderCategory, 'monthly');
  });

  it('edits attendance status, date, remarks and deletes unbilled attendance safely', async () => {
    const stuRes = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        studentName: 'Faisal Al Qasimi',
        gender: 'Male',
        phoneNumber: '+971509991122',
        martialArtsStyle: 'Karate',
        monthlyFee: 350,
        feePaymentType: '1 Month Package',
      });
    assert.equal(stuRes.status, 201);
    const sid = stuRes.body.student._id;

    const mark1 = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({ studentId: sid, date: '2026-12-05', status: 'Present', remarks: 'Morning' });
    assert.equal(mark1.status, 201);
    const attId1 = mark1.body.attendance._id;

    const mark2 = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({ studentId: sid, date: '2026-12-06', status: 'Present' });
    assert.equal(mark2.status, 201);

    // Moving attId1 onto a date already marked (2026-12-06) returns 409
    const dupMove = await request(app)
      .put(`/api/attendance/${attId1}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-12-06', status: 'Absent' });
    assert.equal(dupMove.status, 409);

    // Edit status, date, and remarks cleanly
    const updRes = await request(app)
      .put(`/api/attendance/${attId1}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-12-07', status: 'Absent', remarks: 'Corrected date & status' });
    assert.equal(updRes.status, 200);
    assert.equal(updRes.body.attendance.dateKey, '2026-12-07');
    assert.equal(updRes.body.attendance.status, 'Absent');
    assert.equal(updRes.body.attendance.remarks, 'Corrected date & status');

    // Monthly view exposes _id and remarks for editing
    const monthly = await request(app)
      .get('/api/attendance/monthly?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(monthly.status, 200);
    const row = monthly.body.records.find((r) => String(r.student._id) === sid);
    const dayEntry = row.days.find((d) => d.dateKey === '2026-12-07');
    assert.ok(dayEntry._id);
    assert.equal(dayEntry.remarks, 'Corrected date & status');

    // Delete unbilled attendance entry
    const delRes = await request(app)
      .delete(`/api/attendance/${attId1}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(delRes.status, 200);

    const histAfter = await request(app)
      .get(`/api/attendance/student/${sid}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(histAfter.body.records.some((r) => String(r._id) === attId1), false);
  });

  it('aggregates totalMonthlyRevenue, monthlyFeeCollection, and all-time totalCollectedFees consistently', async () => {
    const nowKey = new Date().toISOString().slice(0, 10);
    const monthKey = nowKey.slice(0, 7);

    // Add a manual Income entry for the current month
    await request(app)
      .post('/api/reports/ledger')
      .set('Authorization', `Bearer ${token}`)
      .send({
        entryType: 'Income',
        dateKey: nowKey,
        partyName: 'Uniform Sale',
        category: 'Uniform & Gear Sale',
        paymentSource: 'Cash',
        amount: 200,
      });

    const dash = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(dash.status, 200);
    assert.ok(dash.body.stats.totalCollectedFees > 0);
    assert.ok(dash.body.stats.totalCollectedCount > 0);
    assert.equal(
      dash.body.stats.totalMonthlyRevenue,
      dash.body.stats.monthlyFeeCollection + dash.body.stats.monthlyManualIncome
    );
    assert.equal(dash.body.stats.monthlyManualIncome, 200);

    const overview = await request(app)
      .get('/api/fees/overview')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(overview.status, 200);
    assert.equal(overview.body.summary.totalCollectedFees, dash.body.stats.totalCollectedFees);
    assert.equal(overview.body.summary.totalMonthlyRevenue, dash.body.stats.totalMonthlyRevenue);

    const monthlyReport = await request(app)
      .get(`/api/reports/fees/monthly?month=${monthKey}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(monthlyReport.status, 200);
    assert.equal(
      monthlyReport.body.summary.totalCollectedAllTime,
      dash.body.stats.totalCollectedFees
    );

    // Deleting a mistaken payment receipt rolls back monthlyFeeCollection and unbills attendance
    const payList = await request(app)
      .get('/api/fees/payments')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(payList.status, 200);
    const targetPay = payList.body.payments[0];

    const delPayRes = await request(app)
      .delete(`/api/fees/payments/${targetPay._id}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(delPayRes.status, 200);

    const dashAfterDel = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(
      dashAfterDel.body.stats.totalCollectedFees,
      dash.body.stats.totalCollectedFees - targetPay.amount
    );
  });
});

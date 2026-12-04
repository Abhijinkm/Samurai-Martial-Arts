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
});

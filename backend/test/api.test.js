const request = require('supertest');
const app = require('../server');
const pool = require('../db');

const email = 'test' + Date.now() + '@example.com';
let token, teamId, eventId;

beforeAll(async () => { await pool.init(); });
afterAll(async () => { await pool.end(); });

describe('TeamHub API', () => {
  test('health check returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('register rejects an invalid email', async () => {
    const res = await request(app).post('/api/register').send({ name: 'Bad', email: 'nope', password: 'secret123' });
    expect(res.statusCode).toBe(400);
  });

  test('register returns a token', async () => {
    const res = await request(app).post('/api/register').send({ name: 'Test User', email, password: 'secret123' });
    expect(res.statusCode).toBe(200);
    expect(res.body.token).toBeDefined();
    token = res.body.token;
  });

  test('login with a wrong password returns 401', async () => {
    const res = await request(app).post('/api/login').send({ email, password: 'wrongpass' });
    expect(res.statusCode).toBe(401);
  });

  test('login with the right password works', async () => {
    const res = await request(app).post('/api/login').send({ email, password: 'secret123' });
    expect(res.statusCode).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('teams require login', async () => {
    const res = await request(app).get('/api/teams');
    expect(res.statusCode).toBe(401);
  });

  test('create a team makes the user captain', async () => {
    const res = await request(app).post('/api/teams').set('Authorization', 'Bearer ' + token).send({ name: 'Test FC', sport: 'Soccer' });
    expect(res.statusCode).toBe(200);
    expect(res.body.invite_code).toBeDefined();
    teamId = res.body.id;
    const mine = await request(app).get('/api/teams').set('Authorization', 'Bearer ' + token);
    expect(mine.body.find((t) => t.id === teamId).role).toBe('captain');
  });

  test('captain can create an event', async () => {
    const res = await request(app).post('/api/teams/' + teamId + '/events').set('Authorization', 'Bearer ' + token)
      .send({ title: 'Practice', type: 'practice', starts_at: '2027-01-10T18:00', location: 'Field 1' });
    expect(res.statusCode).toBe(200);
    eventId = res.body.id;
  });

  test('event appears on the calendar', async () => {
    const res = await request(app).get('/api/teams/' + teamId + '/events').set('Authorization', 'Bearer ' + token);
    expect(res.statusCode).toBe(200);
    expect(res.body.some((e) => e.title === 'Practice')).toBe(true);
  });

  test('RSVP updates the going count', async () => {
    const rsvp = await request(app).post('/api/events/' + eventId + '/rsvp').set('Authorization', 'Bearer ' + token).send({ status: 'going' });
    expect(rsvp.statusCode).toBe(200);
    const list = await request(app).get('/api/teams/' + teamId + '/events').set('Authorization', 'Bearer ' + token);
    expect(list.body.find((e) => e.id === eventId).going).toBe(1);
  });

  test('RSVP rejects an invalid status', async () => {
    const res = await request(app).post('/api/events/' + eventId + '/rsvp').set('Authorization', 'Bearer ' + token).send({ status: 'banana' });
    expect(res.statusCode).toBe(400);
  });
    test('roster lists the captain', async () => {
    const res = await request(app).get('/api/teams/' + teamId + '/members').set('Authorization', 'Bearer ' + token);
    expect(res.statusCode).toBe(200);
    expect(res.body[0].role).toBe('captain');
  });

  test('attendance lists each team member with a status', async () => {
    const res = await request(app).get('/api/events/' + eventId + '/attendance').set('Authorization', 'Bearer ' + token);
    expect(res.statusCode).toBe(200);
    expect(res.body[0].status).toBe('going');
  });

  test('captain can cancel an event', async () => {
    const res = await request(app).post('/api/events/' + eventId + '/cancel').set('Authorization', 'Bearer ' + token);
    expect(res.statusCode).toBe(200);
    const list = await request(app).get('/api/teams/' + teamId + '/events').set('Authorization', 'Bearer ' + token);
    expect(list.body.find((e) => e.id === eventId).cancelled).toBe(true);
  });

  test('captain can post and read announcements', async () => {
    const post = await request(app).post('/api/teams/' + teamId + '/announcements').set('Authorization', 'Bearer ' + token).send({ message: 'Practice moved to 6pm' });
    expect(post.statusCode).toBe(200);
    const list = await request(app).get('/api/teams/' + teamId + '/announcements').set('Authorization', 'Bearer ' + token);
    expect(list.body[0].message).toBe('Practice moved to 6pm');
  });
});
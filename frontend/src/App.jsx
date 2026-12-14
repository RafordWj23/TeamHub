import { useState, useEffect } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const input = { display: 'block', width: '100%', margin: '6px 0', padding: 8, boxSizing: 'border-box' };
const btn = { marginRight: 6, marginTop: 6, padding: '6px 10px', cursor: 'pointer' };
const card = { border: '1px solid #ccc', borderRadius: 6, padding: 12, margin: '8px 0' };
const statusLabel = { going: 'Going', maybe: 'Maybe', not_going: 'Not going', no_response: 'No response' };
const emptyEvent = { title: '', type: 'practice', starts_at: '', location: '' };

// Event times are stored without a time zone, so show them exactly as they were entered.
const fmt = (s) => new Date(String(s).slice(0, 19)).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

// Read the user's id from the login token so we can hide controls for yourself.
function getUserId(token) {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).id;
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [teams, setTeams] = useState([]);
  const [team, setTeam] = useState(null);
  const [events, setEvents] = useState([]);
  const [members, setMembers] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [newTeam, setNewTeam] = useState({ name: '', sport: '' });
  const [code, setCode] = useState('');
  const [newEvent, setNewEvent] = useState(emptyEvent);
  const [message, setMessage] = useState('');

  const myId = token ? getUserId(token) : null;

  const call = async (path, method = 'GET', body) => {
    const res = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  };
  const run = async (fn) => {
    try {
      setError('');
      setLoading(true);
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchTeams = async () => setTeams(await call('/api/teams'));
  const fetchTeamData = async (t) => {
    const [ev, mem, ann] = await Promise.all([
      call('/api/teams/' + t.id + '/events'),
      call('/api/teams/' + t.id + '/members'),
      call('/api/teams/' + t.id + '/announcements'),
    ]);
    setEvents(ev);
    setMembers(mem);
    setAnnouncements(ann);
  };
  useEffect(() => { if (token) run(fetchTeams); }, [token]);

  const submitAuth = (e) => {
    e.preventDefault();
    run(async () => {
      const data = await call(mode === 'login' ? '/api/login' : '/api/register', 'POST', form);
      localStorage.setItem('token', data.token);
      setToken(data.token);
    });
  };
  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setTeam(null);
    setTeams([]);
  };
  const createTeam = (e) => {
    e.preventDefault();
    run(async () => {
      await call('/api/teams', 'POST', newTeam);
      setNewTeam({ name: '', sport: '' });
      await fetchTeams();
    });
  };
  const joinTeam = (e) => {
    e.preventDefault();
    run(async () => {
      await call('/api/teams/join', 'POST', { invite_code: code });
      setCode('');
      await fetchTeams();
    });
  };
  const openTeam = (t) => {
    setTeam(t);
    setAttendance({});
    setEditingId(null);
    setNewEvent(emptyEvent);
    run(() => fetchTeamData(t));
  };

  // Events: create, edit, cancel, RSVP, attendance
  const saveEvent = (e) => {
    e.preventDefault();
    run(async () => {
      if (editingId) await call('/api/events/' + editingId, 'PUT', newEvent);
      else await call('/api/teams/' + team.id + '/events', 'POST', newEvent);
      setNewEvent(emptyEvent);
      setEditingId(null);
      await fetchTeamData(team);
    });
  };
  const startEdit = (ev) => {
    setEditingId(ev.id);
    setNewEvent({ title: ev.title, type: ev.type, starts_at: String(ev.starts_at).slice(0, 16), location: ev.location || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const stopEdit = () => { setEditingId(null); setNewEvent(emptyEvent); };
  const cancelEvent = (ev) => {
    if (!window.confirm('Cancel "' + ev.title + '"?')) return;
    run(async () => {
      await call('/api/events/' + ev.id + '/cancel', 'POST');
      await fetchTeamData(team);
    });
  };
  const rsvp = (id, status) => run(async () => {
    await call('/api/events/' + id + '/rsvp', 'POST', { status });
    setAttendance({});
    await fetchTeamData(team);
  });
  const toggleAttendance = (id) => {
    if (attendance[id]) {
      const next = { ...attendance };
      delete next[id];
      setAttendance(next);
      return;
    }
    run(async () => {
      const data = await call('/api/events/' + id + '/attendance');
      setAttendance({ ...attendance, [id]: data });
    });
  };

  // Roster
  const changeRole = (m) => run(async () => {
    await call('/api/teams/' + team.id + '/members/' + m.id, 'PUT', { role: m.role === 'captain' ? 'player' : 'captain' });
    await fetchTeamData(team);
  });
  const removeMember = (m) => {
    if (!window.confirm('Remove ' + m.name + ' from the team?')) return;
    run(async () => {
      await call('/api/teams/' + team.id + '/members/' + m.id, 'DELETE');
      await fetchTeamData(team);
    });
  };

  // Announcements
  const postAnnouncement = (e) => {
    e.preventDefault();
    run(async () => {
      await call('/api/teams/' + team.id + '/announcements', 'POST', { message });
      setMessage('');
      await fetchTeamData(team);
    });
  };

  if (!token) {
    return (
      <div style={{ maxWidth: 360, margin: '40px auto', padding: 16, fontFamily: 'sans-serif' }}>
        <h1>TeamHub</h1>
        <p>Manage your team's schedule, roster, and attendance.</p>
        <form onSubmit={submitAuth}>
          {mode === 'register' && <input style={input} placeholder='Name' value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
          <input style={input} placeholder='Email' value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input style={input} type='password' placeholder='Password' value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <button style={btn}>{mode === 'login' ? 'Log in' : 'Sign up'}</button>
        </form>
        <p style={{ color: 'red' }}>{error}</p>
        <button style={btn} onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'Need an account? Sign up' : 'Have an account? Log in'}
        </button>
      </div>
    );
  }

  const isCaptain = team && team.role === 'captain';

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: 16, fontFamily: 'sans-serif' }}>
      <h1>TeamHub <button style={btn} onClick={logout}>Log out</button></h1>
      {loading && <p style={{ color: '#666' }}>Loading...</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      <h2>My Teams</h2>
      {teams.length === 0 && <p>You are not on a team yet. Create one or join with an invite code.</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {teams.map((t) => (
          <div key={t.id}>
            <button style={{ ...btn, fontWeight: team && team.id === t.id ? 'bold' : 'normal' }} onClick={() => openTeam(t)}>{t.name} ({t.role})</button>
            {t.role === 'captain' && <small> Invite code: {t.invite_code}</small>}
          </div>
        ))}
      </div>
      <form onSubmit={createTeam}>
        <h3>Create a team</h3>
        <input style={input} placeholder='Team name' value={newTeam.name} onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })} />
        <input style={input} placeholder='Sport' value={newTeam.sport} onChange={(e) => setNewTeam({ ...newTeam, sport: e.target.value })} />
        <button style={btn}>Create team</button>
      </form>
      <form onSubmit={joinTeam}>
        <h3>Join a team</h3>
        <input style={input} placeholder='Invite code' value={code} onChange={(e) => setCode(e.target.value)} />
        <button style={btn}>Join</button>
      </form>

      {team && (
        <div>
          <hr />
          <h2>{team.name}</h2>

          <h3>Announcements</h3>
          {isCaptain && (
            <form onSubmit={postAnnouncement}>
              <textarea style={input} rows={2} placeholder='Write an update for the team' value={message} onChange={(e) => setMessage(e.target.value)} />
              <button style={btn}>Post announcement</button>
            </form>
          )}
          {announcements.length === 0 && <p>No announcements yet.</p>}
          {announcements.map((a) => (
            <div key={a.id} style={card}>
              <div>{a.message}</div>
              <small style={{ color: '#666' }}>{a.name} on {fmt(a.created_at)}</small>
            </div>
          ))}

          <h3>Calendar</h3>
          {isCaptain && (
            <form onSubmit={saveEvent} style={card}>
              <b>{editingId ? 'Edit event' : 'Create an event'}</b>
              <input style={input} placeholder='Title' value={newEvent.title} onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })} />
              <select style={input} value={newEvent.type} onChange={(e) => setNewEvent({ ...newEvent, type: e.target.value })}>
                <option value='practice'>Practice</option>
                <option value='game'>Game</option>
                <option value='meeting'>Meeting</option>
              </select>
              <input style={input} type='datetime-local' value={newEvent.starts_at} onChange={(e) => setNewEvent({ ...newEvent, starts_at: e.target.value })} />
              <input style={input} placeholder='Location' value={newEvent.location} onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })} />
              <button style={btn}>{editingId ? 'Save changes' : 'Create event'}</button>
              {editingId && <button type='button' style={btn} onClick={stopEdit}>Cancel edit</button>}
            </form>
          )}
          {events.length === 0 && <p>No events yet.</p>}
          {events.map((ev) => (
            <div key={ev.id} style={{ ...card, background: ev.cancelled ? '#f5f5f5' : 'white' }}>
              <b style={{ textDecoration: ev.cancelled ? 'line-through' : 'none' }}>{ev.title}</b> ({ev.type})
              {ev.cancelled && <b style={{ color: 'red' }}> CANCELLED</b>}
              <br />
              {fmt(ev.starts_at)} at {ev.location || 'TBD'}<br />
              Going: {ev.going} | Your RSVP: {statusLabel[ev.my_status] || 'none'}<br />
              {!ev.cancelled && (
                <div>
                  <button style={btn} onClick={() => rsvp(ev.id, 'going')}>Going</button>
                  <button style={btn} onClick={() => rsvp(ev.id, 'maybe')}>Maybe</button>
                  <button style={btn} onClick={() => rsvp(ev.id, 'not_going')}>Not going</button>
                </div>
              )}
              {isCaptain && (
                <div>
                  <button style={btn} onClick={() => toggleAttendance(ev.id)}>{attendance[ev.id] ? 'Hide attendance' : 'View attendance'}</button>
                  {!ev.cancelled && <button style={btn} onClick={() => startEdit(ev)}>Edit</button>}
                  {!ev.cancelled && <button style={btn} onClick={() => cancelEvent(ev)}>Cancel event</button>}
                </div>
              )}
              {attendance[ev.id] && (
                <ul>
                  {attendance[ev.id].map((a, i) => (
                    <li key={i}>{a.name}: {statusLabel[a.status] || a.status}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <h3>Roster</h3>
          {members.map((m) => (
            <div key={m.id} style={card}>
              <b>{m.name}</b> ({m.role}){m.id === myId && ' (you)'}
              {isCaptain && m.id !== myId && (
                <div>
                  <button style={btn} onClick={() => changeRole(m)}>{m.role === 'captain' ? 'Make player' : 'Make captain'}</button>
                  <button style={btn} onClick={() => removeMember(m)}>Remove</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

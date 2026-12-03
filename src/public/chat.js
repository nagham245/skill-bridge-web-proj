const logEl = document.getElementById('log');
const log = (text) => {
  logEl.textContent += text + '\n';
  logEl.scrollTop = logEl.scrollHeight;
};

let socket;

function connect() {
  if (socket) socket.disconnect();
  socket = io();
  socket.on('connect', () => log('connected'));
  socket.on('connect_error', (e) => log('connect error: ' + e.message));
  socket.on('message:new', (m) => log(`[${m.sender.name}] ${m.content}`));
  socket.on('notification:new', (n) => log('NOTIFICATION: ' + n.message));
  socket.on('task:created', (t) => log(`task #${t.id} created: ${t.title}`));
  socket.on('task:updated', (t) => log(`task #${t.id} is now ${t.status}`));
}

document.getElementById('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: document.getElementById('email').value,
      password: document.getElementById('password').value,
    }),
  });
  log(res.ok ? 'logged in' : 'login failed: ' + res.status);
  if (res.ok) connect();
});

document.getElementById('join').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!socket) return log('log in first');
  const id = Number(document.getElementById('projectId').value);
  socket.emit('project:join', id, (r) => log('join: ' + JSON.stringify(r)));
});

document.getElementById('send').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!socket) return log('log in first');
  const input = document.getElementById('text');
  const projectId = Number(document.getElementById('projectId').value);
  socket.emit('message:send', { projectId, content: input.value }, (r) => {
    if (!r.ok) log('error: ' + r.message);
  });
  input.value = '';
});
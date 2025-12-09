const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());

// mock DB yükleme (in-memory)
const dbFile = './db.json';
let db = JSON.parse(fs.readFileSync(dbFile));

// Helper
function saveDb() {
  fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
}

// Simple token: base64(username:role)
function makeToken(u) {
  return Buffer.from(`${u.username}:${u.role}`).toString('base64');
}
function parseToken(token) {
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf8');
    const [username, role] = decoded.split(':');
    return { username, role };
  } catch (e) {
    return null;
  }
}

// Kimlik Doğrulama
function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Hsnkb ')) {
    req.user = null;
    return next();
  }
  const token = header.slice('Hsnkb '.length);
  const p = parseToken(token);
  if (!p) {
    req.user = null;
    return next();
  }
  const user = db.users.find(x => x.username === p.username && x.role === p.role);
  req.user = user || null;
  next();
}
app.use(authMiddleware);

// --- Routes ---

app.get('/', (req, res) => {
  res.json({ msg: 'demo backend projesi', user: req.user ? { username: req.user.username, role: req.user.role } : null });
});

// Giriş (sahte): tedarik { "username": "hasan" }
app.post('/login', (req, res) => {
  const { username } = req.body;
  const user = db.users.find(u => u.username === username);
  if (!user) return res.status(401).json({ error: 'Kulanıcı Bulunamadı' });
  const token = makeToken(user);
  res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
});

// Kursları alma
app.get('/courses', (req, res) => {
  res.json(db.courses);
});

// Ödeme simülasyonu: Kullanıcı 'user' rolüyle oturum açmalıdır
app.post('/pay', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  if (req.user.role !== 'user') return res.status(403).json({ error: 'Sadece kullanıcılar kurs alabilir' });
  const { courseId, paymentMethod } = req.body;
  const course = db.courses.find(c => c.id === courseId);
  if (!course) return res.status(404).json({ error: 'Kurs Bulunamadı' });

  // Ödeme gateway  çağrısını burada simüle ediyorum
  const payment = {
    id: 'p_' + Date.now(),
    userId: req.user.id,
    courseId,
    amount: course.price,
    method: paymentMethod || 'mock',
    status: 'success',
    createdAt: new Date().toISOString()
  };
  db.payments.push(payment);

  // Kullanıcıya kurs verme (kopya önleme)
  const user = db.users.find(u => u.id === req.user.id);
  if (!user.purchasedCourses) user.purchasedCourses = [];
  if (!user.purchasedCourses.includes(courseId)) user.purchasedCourses.push(courseId);

  saveDb();
  res.json({ payment, message: 'Ödeme yapıldı ve kurs verildi' });
});

//Kurs Listesi
app.get('/my-courses', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  const user = db.users.find(u => u.id === req.user.id);
  const purchased = (user.purchasedCourses || []).map(cid => db.courses.find(c => c.id === cid));
  res.json({ purchased });
});

// Canlı Ders İsteği: kullanıcı bir kurs için canlı oturum talep ediyor
app.post('/request-live', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  if (req.user.role !== 'user') return res.status(403).json({ error: 'Yalnızca kullanıcılar canlı ders talebinde bulunabilir' });

  const { courseId, metadata } = req.body;
  const course = db.courses.find(c => c.id === courseId);
  if (!course) return res.status(404).json({ error: 'Kurs Bulunamadı' });

  const reqObj = {
    id: 'lr_' + Date.now(),
    courseId,
    userId: req.user.id,
    status: 'pending',
    createdAt: new Date().toISOString(),
    metadata: metadata || {}
  };
  db.liveRequests.push(reqObj);

  // Basit atama: listedeki ilk eğitmen veya bu dersi veren ilk kişi
  let assignedMaster = db.users.find(u => u.role === 'master'); 
  if (assignedMaster) {
    reqObj.status = 'assigned';
    reqObj.masterId = assignedMaster.id;

    // anlık bildirim  (simulation)
    if (!assignedMaster.notifications) assignedMaster.notifications = [];
    assignedMaster.notifications.push({
      id: 'n_' + Date.now(),
      type: 'live_request',
      message: `Yeni canlı ders talebi: kursId=${courseId}, talepId=${reqObj.id}`,
      payload: reqObj,
      createdAt: new Date().toISOString()
    });
  }

  saveDb();

  res.json({ request: reqObj, assignedTo: assignedMaster ? { id: assignedMaster.id, username: assignedMaster.username } : null });
});

// eğitmen : bildirim alma
app.get('/notifications', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ notifications: req.user.notifications || [] });
});

// Admin: canlı istekler listesi
app.get('/admin/live-requests', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: ' Sadece admin' });
  res.json({ liveRequests: db.liveRequests });
});

// Start
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
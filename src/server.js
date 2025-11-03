const http = require('http');
const fs = require('fs');
const path = require('path');
const { parse } = require('url');
const crypto = require('crypto');
const { readDb, writeDb, updateDb } = require('./db');
const { hashPassword, verifyPassword } = require('./password');

const PORT = process.env.PORT || 3000;
const sessions = new Map(); // token -> { userId, createdAt }

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json'
};

function send(res, statusCode, payload, headers = {}) {
  if (payload === null || payload === undefined) {
    res.writeHead(statusCode, headers);
    res.end();
    return;
  }

  if (typeof payload === 'object' && !Buffer.isBuffer(payload)) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json', ...headers });
    res.end(JSON.stringify(payload));
  } else {
    res.writeHead(statusCode, headers);
    res.end(payload);
  }
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      if (!chunks.length) {
        resolve(null);
        return;
      }
      const raw = Buffer.concat(chunks).toString();
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function loadUserById(id) {
  const db = readDb();
  return db.users.find(u => u.id === id) || null;
}

function authenticate(req) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  return loadUserById(session.userId);
}

function ensureDefaultAdmin() {
  const db = readDb();
  if (!db.users.length) {
    const { salt, hash } = hashPassword('ChangeMe123!');
    const admin = {
      id: crypto.randomUUID(),
      email: 'admin@cust.edu.pk',
      fullName: 'Default Administrator',
      role: 'staff',
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString()
    };
    db.users.push(admin);
    writeDb(db);
    console.log('Created default staff account: admin@cust.edu.pk / ChangeMe123!');
  }
}

function recordAudit(user, action, details) {
  updateDb(db => {
    db.auditLogs.push({
      id: crypto.randomUUID(),
      userEmail: user ? user.email : 'system',
      action,
      details,
      timestamp: new Date().toISOString()
    });
    return db;
  });
}

function createNotification(claimId, recipientEmail, message) {
  updateDb(db => {
    db.notifications.push({
      id: crypto.randomUUID(),
      claimId,
      recipientEmail,
      message,
      createdAt: new Date().toISOString(),
      status: 'queued'
    });
    return db;
  });
}

function filterItems(query) {
  const db = readDb();
  let items = db.items;
  if (query.status) {
    items = items.filter(item => item.status === query.status);
  }
  if (query.category) {
    items = items.filter(item => item.category.toLowerCase() === query.category.toLowerCase());
  }
  if (query.q) {
    const term = query.q.toLowerCase();
    items = items.filter(item =>
      item.title.toLowerCase().includes(term) ||
      item.description.toLowerCase().includes(term)
    );
  }
  if (query.fromDate) {
    items = items.filter(item => new Date(item.createdAt) >= new Date(query.fromDate));
  }
  if (query.toDate) {
    items = items.filter(item => new Date(item.createdAt) <= new Date(query.toDate));
  }
  return items;
}

function serveStatic(req, res, pathname) {
  const publicDir = path.join(__dirname, '..', 'public');
  let filePath = path.join(publicDir, pathname === '/' ? 'index.html' : pathname);

  if (!filePath.startsWith(publicDir)) {
    send(res, 403, { error: 'Forbidden' });
    return true;
  }
  if (!fs.existsSync(filePath)) {
    return false;
  }

  if (fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    return false;
  }

  const ext = path.extname(filePath);
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const stream = fs.createReadStream(filePath);
  res.writeHead(200, { 'Content-Type': mime });
  stream.pipe(res);
  return true;
}

function handleLogin(req, res) {
  return parseBody(req)
    .then(body => {
      if (!body || !body.email || !body.password) {
        send(res, 400, { error: 'Email and password are required.' });
        return;
      }
      const db = readDb();
      const user = db.users.find(u => u.email.toLowerCase() === body.email.toLowerCase());
      if (!user || !verifyPassword(body.password, user.passwordSalt, user.passwordHash)) {
        send(res, 401, { error: 'Invalid credentials.' });
        return;
      }
      const token = crypto.randomUUID();
      sessions.set(token, { userId: user.id, createdAt: Date.now() });
      recordAudit(user, 'login', 'User logged in');
      send(res, 200, {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role
        }
      });
    })
    .catch(err => {
      send(res, 400, { error: err.message });
    });
}

function handleLogout(req, res) {
  const authHeader = req.headers['authorization'];
  if (authHeader) {
    const [scheme, token] = authHeader.split(' ');
    if (scheme === 'Bearer' && token) {
      const session = sessions.get(token);
      if (session) {
        const user = loadUserById(session.userId);
        if (user) {
          recordAudit(user, 'logout', 'User logged out');
        }
        sessions.delete(token);
      }
    }
  }
  send(res, 204, null);
}

function requireAuth(req, res) {
  const user = authenticate(req);
  if (!user) {
    send(res, 401, { error: 'Authentication required.' });
    return null;
  }
  return user;
}

function handleCreateItem(req, res, user) {
  parseBody(req)
    .then(body => {
      const requiredFields = ['title', 'description', 'category', 'imageData'];
      const missing = requiredFields.filter(f => !body || !body[f]);
      if (missing.length) {
        send(res, 400, { error: `Missing fields: ${missing.join(', ')}` });
        return;
      }
      const now = new Date().toISOString();
      const item = {
        id: crypto.randomUUID(),
        title: body.title.trim(),
        description: body.description.trim(),
        category: body.category.trim(),
        status: 'available',
        imageData: body.imageData,
        blurredData: body.blurImageData || null,
        visibility: body.visibility === 'blurred' ? 'blurred' : 'clear',
        foundDate: body.foundDate || now,
        createdAt: now,
        updatedAt: now,
        postedBy: user.email
      };
      updateDb(db => {
        db.items.push(item);
        return db;
      });
      recordAudit(user, 'item:create', `Created item ${item.id}`);
      send(res, 201, item);
    })
    .catch(err => send(res, 400, { error: err.message }));
}

function handleUpdateItem(req, res, user, itemId) {
  parseBody(req)
    .then(body => {
      let updatedItem = null;
      updateDb(db => {
        const idx = db.items.findIndex(item => item.id === itemId);
        if (idx === -1) {
          return db;
        }
        const item = db.items[idx];
        const newItem = { ...item };
        if (body.title) newItem.title = body.title.trim();
        if (body.description) newItem.description = body.description.trim();
        if (body.category) newItem.category = body.category.trim();
        if (body.status) newItem.status = body.status;
        if (body.imageData) newItem.imageData = body.imageData;
        if (body.blurImageData !== undefined) newItem.blurredData = body.blurImageData;
        if (body.visibility) newItem.visibility = body.visibility;
        newItem.updatedAt = new Date().toISOString();
        db.items[idx] = newItem;
        updatedItem = newItem;
        return db;
      });
      if (!updatedItem) {
        send(res, 404, { error: 'Item not found.' });
        return;
      }
      recordAudit(user, 'item:update', `Updated item ${itemId}`);
      send(res, 200, updatedItem);
    })
    .catch(err => send(res, 400, { error: err.message }));
}

function handleDeleteItem(res, user, itemId) {
  let deleted = false;
  updateDb(db => {
    const idx = db.items.findIndex(item => item.id === itemId);
    if (idx !== -1) {
      db.items.splice(idx, 1);
      deleted = true;
    }
    return db;
  });
  if (!deleted) {
    send(res, 404, { error: 'Item not found.' });
    return;
  }
  recordAudit(user, 'item:delete', `Deleted item ${itemId}`);
  send(res, 204, null);
}

function handleCreateClaim(req, res, itemId) {
  parseBody(req)
    .then(body => {
      const required = ['studentName', 'studentEmail', 'statement'];
      const missing = required.filter(f => !body || !body[f]);
      if (missing.length) {
        send(res, 400, { error: `Missing fields: ${missing.join(', ')}` });
        return;
      }
      const db = readDb();
      const item = db.items.find(it => it.id === itemId);
      if (!item) {
        send(res, 404, { error: 'Item not found.' });
        return;
      }
      const now = new Date().toISOString();
      const claim = {
        id: crypto.randomUUID(),
        itemId,
        studentName: body.studentName.trim(),
        studentEmail: body.studentEmail.trim(),
        statement: body.statement.trim(),
        proofImageData: body.proofImageData || null,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
        decisionNotes: null,
        reviewedBy: null
      };
      updateDb(database => {
        database.claims.push(claim);
        const itemIndex = database.items.findIndex(it => it.id === itemId);
        if (itemIndex !== -1 && database.items[itemIndex].status === 'available') {
          database.items[itemIndex].status = 'claimed_pending';
          database.items[itemIndex].updatedAt = now;
        }
        return database;
      });
      createNotification(claim.id, claim.studentEmail, `Your claim for item "${item.title}" is pending review.`);
      send(res, 201, claim);
    })
    .catch(err => send(res, 400, { error: err.message }));
}

function handleListClaims(res, user) {
  const db = readDb();
  const claims = db.claims.map(claim => {
    const item = db.items.find(it => it.id === claim.itemId);
    return {
      ...claim,
      itemTitle: item ? item.title : 'Unknown Item',
      itemCategory: item ? item.category : 'Unknown',
      itemStatus: item ? item.status : 'unknown'
    };
  });
  send(res, 200, claims);
}

function handleUpdateClaim(req, res, user, claimId) {
  parseBody(req)
    .then(body => {
      const allowedStatuses = ['pending', 'approved', 'rejected', 'returned'];
      if (!body || !allowedStatuses.includes(body.status)) {
        send(res, 400, { error: 'Invalid status value.' });
        return;
      }
      let updatedClaim = null;
      updateDb(db => {
        const idx = db.claims.findIndex(claim => claim.id === claimId);
        if (idx === -1) {
          return db;
        }
        const claim = { ...db.claims[idx] };
        claim.status = body.status;
        claim.updatedAt = new Date().toISOString();
        claim.decisionNotes = body.notes || null;
        claim.reviewedBy = user.email;
        db.claims[idx] = claim;
        updatedClaim = claim;

        const itemIndex = db.items.findIndex(item => item.id === claim.itemId);
        if (itemIndex !== -1) {
          const item = { ...db.items[itemIndex] };
          if (claim.status === 'approved') {
            item.status = 'claimed_pending';
          }
          if (claim.status === 'returned') {
            item.status = 'returned';
          }
          if (claim.status === 'rejected') {
            const activeClaims = db.claims.filter(c => c.itemId === item.id && c.status === 'pending');
            item.status = activeClaims.length ? 'claimed_pending' : 'available';
          }
          item.updatedAt = new Date().toISOString();
          db.items[itemIndex] = item;
        }
        return db;
      });
      if (!updatedClaim) {
        send(res, 404, { error: 'Claim not found.' });
        return;
      }
      createNotification(updatedClaim.id, updatedClaim.studentEmail, `Your claim has been marked as ${updatedClaim.status}.`);
      recordAudit(user, 'claim:update', `Updated claim ${claimId} to ${updatedClaim.status}`);
      send(res, 200, updatedClaim);
    })
    .catch(err => send(res, 400, { error: err.message }));
}

function handleAuditLog(res, user) {
  const db = readDb();
  send(res, 200, db.auditLogs.slice(-200));
}

function handleNotifications(res, user) {
  const db = readDb();
  send(res, 200, db.notifications.slice(-200));
}

function router(req, res) {
  const { pathname, query } = parse(req.url, true);

  if (pathname.startsWith('/api')) {
    if (req.method === 'POST' && pathname === '/api/auth/login') {
      return handleLogin(req, res);
    }
    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      return handleLogout(req, res);
    }
    if (req.method === 'GET' && pathname === '/api/items') {
      const items = filterItems(query);
      send(res, 200, items);
      return;
    }
    if (req.method === 'POST' && pathname === '/api/items') {
      const user = requireAuth(req, res);
      if (!user) return;
      return handleCreateItem(req, res, user);
    }
    if (req.method === 'PUT' && pathname.startsWith('/api/items/')) {
      const user = requireAuth(req, res);
      if (!user) return;
      const itemId = pathname.split('/')[3];
      return handleUpdateItem(req, res, user, itemId);
    }
    if (req.method === 'DELETE' && pathname.startsWith('/api/items/')) {
      const user = requireAuth(req, res);
      if (!user) return;
      const itemId = pathname.split('/')[3];
      return handleDeleteItem(res, user, itemId);
    }
    if (req.method === 'POST' && /^\/api\/items\/[\w-]+\/claims$/.test(pathname)) {
      const itemId = pathname.split('/')[3];
      return handleCreateClaim(req, res, itemId);
    }
    if (req.method === 'GET' && pathname === '/api/claims') {
      const user = requireAuth(req, res);
      if (!user) return;
      return handleListClaims(res, user);
    }
    if (req.method === 'PATCH' && pathname.startsWith('/api/claims/')) {
      const user = requireAuth(req, res);
      if (!user) return;
      const claimId = pathname.split('/')[3];
      return handleUpdateClaim(req, res, user, claimId);
    }
    if (req.method === 'GET' && pathname === '/api/audit-logs') {
      const user = requireAuth(req, res);
      if (!user) return;
      return handleAuditLog(res, user);
    }
    if (req.method === 'GET' && pathname === '/api/notifications') {
      const user = requireAuth(req, res);
      if (!user) return;
      return handleNotifications(res, user);
    }
    send(res, 404, { error: 'API route not found.' });
    return;
  }

  if (serveStatic(req, res, pathname)) {
    return;
  }

  send(res, 404, { error: 'Not found' });
}

ensureDefaultAdmin();

const server = http.createServer(router);

server.listen(PORT, () => {
  console.log(`C.U.S.T Lost and Found server running on http://localhost:${PORT}`);
});

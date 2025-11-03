const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'db.json');

function ensureDb() {
  if (!fs.existsSync(DB_PATH)) {
    const initial = {
      users: [],
      items: [],
      claims: [],
      auditLogs: [],
      notifications: []
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
  }
}

function readDb() {
  ensureDb();
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw);
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function updateDb(mutator) {
  const data = readDb();
  const result = mutator(data) || data;
  writeDb(result);
  return result;
}

module.exports = {
  readDb,
  writeDb,
  updateDb,
  DB_PATH
};

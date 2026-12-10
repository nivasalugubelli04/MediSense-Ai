const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const PRIMARY_DB_FILE = path.join(__dirname, '..', 'data', 'local-db.json');
const TMP_DB_FILE = path.join(os.tmpdir(), 'medisense-local-db.json');
let activeDbFile = PRIMARY_DB_FILE;

function loadStore() {
  for (const candidate of [PRIMARY_DB_FILE, TMP_DB_FILE]) {
    try {
      if (fs.existsSync(candidate)) {
        activeDbFile = candidate;
        return JSON.parse(fs.readFileSync(candidate, 'utf8'));
      }
    } catch {}
  }
  return {
    users: [],
    healthprofiles: [],
    chatmessages: [],
    sessionlogs: [],
    hospitals: [],
    bloodrequests: []
  };
}

let store = loadStore();

function saveStore() {
  const payload = JSON.stringify(store, null, 2);
  try {
    const dir = path.dirname(activeDbFile);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(activeDbFile, payload, 'utf8');
  } catch {
    try {
      activeDbFile = TMP_DB_FILE;
      fs.writeFileSync(TMP_DB_FILE, payload, 'utf8');
    } catch {
      // Keep in-memory if filesystem is strictly read-only
    }
  }
}

function genId() {
  return crypto.randomBytes(12).toString('hex');
}

function getByPath(obj, pathStr) {
  return pathStr.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), obj);
}

function matchesQuery(doc, query) {
  if (!query || Object.keys(query).length === 0) return true;
  for (const [key, val] of Object.entries(query)) {
    const docVal = getByPath(doc, key);
    if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof RegExp)) {
      if ('$in' in val) {
        if (!val.$in.map(String).includes(String(docVal))) return false;
      } else if ('$ne' in val) {
        if (String(docVal) === String(val.$ne)) return false;
      } else if ('$gte' in val || '$lte' in val || '$gt' in val || '$lt' in val) {
        const cmpVal = docVal instanceof Date ? docVal.getTime() : !Number.isNaN(Date.parse(docVal)) && typeof docVal === 'string' && docVal.includes('-') ? Date.parse(docVal) : Number(docVal);
        const toScalar = (v) => (v instanceof Date ? v.getTime() : !Number.isNaN(Date.parse(v)) && typeof v === 'string' && v.includes('-') ? Date.parse(v) : Number(v));
        if ('$gte' in val && !(cmpVal >= toScalar(val.$gte))) return false;
        if ('$lte' in val && !(cmpVal <= toScalar(val.$lte))) return false;
        if ('$gt' in val && !(cmpVal > toScalar(val.$gt))) return false;
        if ('$lt' in val && !(cmpVal < toScalar(val.$lt))) return false;
      } else {
        if (JSON.stringify(docVal) !== JSON.stringify(val)) return false;
      }
    } else if (val instanceof RegExp) {
      if (!val.test(String(docVal || ''))) return false;
    } else {
      if (String(docVal) !== String(val)) return false;
    }
  }
  return true;
}

function attachMethods(colName, doc) {
  if (!doc) return null;
  const clone = { ...doc };
  Object.defineProperty(clone, 'save', {
    enumerable: false,
    value: async function () {
      const col = store[colName] || [];
      const idx = col.findIndex(d => String(d._id) === String(this._id));
      const plain = { ...this };
      if (idx >= 0) col[idx] = plain;
      else col.push(plain);
      store[colName] = col;
      saveStore();
      return attachMethods(colName, plain);
    }
  });
  Object.defineProperty(clone, 'toObject', {
    enumerable: false,
    value: function () { return { ...this }; }
  });
  return clone;
}

function resolvePopulation(colName, docs, popSpecs) {
  const specs = Array.isArray(popSpecs) ? popSpecs : [popSpecs];
  return docs.map(doc => {
    const copy = attachMethods(colName, doc);
    for (const spec of specs) {
      const pathName = typeof spec === 'string' ? spec : spec.path;
      const selectFields = typeof spec === 'object' && spec.select ? spec.select.split(/\s+/) : null;

      if (pathName === 'requester' && copy.requester) {
        const u = (store.users || []).find(x => String(x._id) === String(copy.requester));
        if (u) copy.requester = pickFields(u, selectFields);
      } else if (pathName === 'responses.donor' && Array.isArray(copy.responses)) {
        copy.responses = copy.responses.map(r => {
          const u = (store.users || []).find(x => String(x._id) === String(r.donor));
          return { ...r, donor: u ? pickFields(u, selectFields) : r.donor };
        });
      } else if (pathName === 'user' && copy.user) {
        const u = (store.users || []).find(x => String(x._id) === String(copy.user));
        if (u) copy.user = pickFields(u, selectFields);
      }
    }
    return copy;
  });
}

function pickFields(obj, fields) {
  if (!fields || !fields.length) return { ...obj };
  const out = { _id: obj._id };
  for (const f of fields) {
    if (!f || f.startsWith('-')) continue;
    if (f in obj) out[f] = obj[f];
  }
  return out;
}

class LocalQuery {
  constructor(colName, query, single = false) {
    this.colName = colName;
    this.query = query;
    this.single = single;
    this._sort = null;
    this._limit = null;
    this._populates = [];
  }
  sort(s) { this._sort = s; return this; }
  limit(n) { this._limit = n; return this; }
  populate(spec) { this._populates.push(spec); return this; }
  lean() { return this; }
  select() { return this; }

  _execute() {
    let rows = (store[this.colName] || []).filter(d => matchesQuery(d, this.query));
    if (this._sort) {
      const entries = Object.entries(this._sort);
      rows.sort((a, b) => {
        for (const [k, dir] of entries) {
          const av = a[k] ?? '';
          const bv = b[k] ?? '';
          if (av < bv) return dir < 0 ? 1 : -1;
          if (av > bv) return dir < 0 ? -1 : 1;
        }
        return 0;
      });
    }
    if (this._limit != null) rows = rows.slice(0, this._limit);
    let results = rows.map(r => attachMethods(this.colName, r));
    if (this._populates.length) {
      results = resolvePopulation(this.colName, results, this._populates);
    }
    return this.single ? (results[0] || null) : results;
  }

  then(resolve, reject) {
    try {
      return Promise.resolve(this._execute()).then(resolve, reject);
    } catch (err) {
      return Promise.reject(err).then(resolve, reject);
    }
  }
  catch(reject) {
    return this.then(undefined, reject);
  }
}

function createLocalModel(colName, defaults = {}) {
  if (!store[colName]) store[colName] = [];
  const resolveDefaults = () => (typeof defaults === 'function' ? defaults() : JSON.parse(JSON.stringify(defaults)));

  return {
    find(query = {}) {
      return new LocalQuery(colName, query, false);
    },
    findOne(query = {}) {
      return new LocalQuery(colName, query, true);
    },
    findById(id) {
      return new LocalQuery(colName, { _id: String(id) }, true);
    },
    async create(data) {
      const items = Array.isArray(data) ? data : [data];
      const created = items.map(item => {
        const now = new Date().toISOString();
        const plainItem = JSON.parse(JSON.stringify(item));
        const doc = {
          ...resolveDefaults(),
          ...plainItem,
          _id: plainItem._id ? String(plainItem._id) : genId(),
          createdAt: plainItem.createdAt || now,
          updatedAt: plainItem.updatedAt || now
        };
        store[colName].push(doc);
        return attachMethods(colName, doc);
      });
      saveStore();
      return Array.isArray(data) ? created : created[0];
    },
    async insertMany(items) {
      return this.create(items);
    },
    findOneAndUpdate(query, update, opts = {}) {
      let idx = store[colName].findIndex(d => matchesQuery(d, query));
      const now = new Date().toISOString();
      const patch = JSON.parse(JSON.stringify(update.$set ? update.$set : update));
      if (idx === -1 && opts.upsert) {
        const base = { ...resolveDefaults(), ...JSON.parse(JSON.stringify(query)), ...patch, _id: genId(), createdAt: now, updatedAt: now };
        store[colName].push(base);
        saveStore();
        return Promise.resolve(attachMethods(colName, base));
      }
      if (idx === -1) return Promise.resolve(null);
      store[colName][idx] = { ...store[colName][idx], ...patch, updatedAt: now };
      saveStore();
      return Promise.resolve(attachMethods(colName, store[colName][idx]));
    },
    findByIdAndUpdate(id, update, opts = {}) {
      return this.findOneAndUpdate({ _id: String(id) }, update, opts);
    },
    async updateMany(query, update) {
      const patch = update.$set ? update.$set : update;
      let count = 0;
      store[colName] = store[colName].map(d => {
        if (matchesQuery(d, query)) {
          count++;
          return { ...d, ...patch, updatedAt: new Date().toISOString() };
        }
        return d;
      });
      saveStore();
      return { modifiedCount: count };
    },
    async deleteMany(query = {}) {
      const before = store[colName].length;
      store[colName] = store[colName].filter(d => !matchesQuery(d, query));
      saveStore();
      return { deletedCount: before - store[colName].length };
    },
    async deleteOne(query = {}) {
      const idx = store[colName].findIndex(d => matchesQuery(d, query));
      if (idx === -1) return { deletedCount: 0 };
      store[colName].splice(idx, 1);
      saveStore();
      return { deletedCount: 1 };
    },
    async countDocuments(query = {}) {
      return store[colName].filter(d => matchesQuery(d, query)).length;
    }
  };
}

module.exports = { createLocalModel };

// store.js: data layer for LabStock.
// All data lives in the browser's localStorage as JSON. No server is used.

const KEYS = {
  items: 'labstock.items',
  requests: 'labstock.requests',
  settings: 'labstock.settings',
};

const STATUS_FLOW = ['Requested', 'Approved', 'Ordered', 'Received'];
const EXPIRING_DAYS = 30; // an item expiring within this many days is flagged

const DEFAULT_SETTINGS = { labName: 'My Lab', budget: 2000000, userName: '' };

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.warn('Could not read', key, err);
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function newId(prefix) {
  return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Date helpers work on 'YYYY-MM-DD' strings in local time.
function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d + days);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function daysUntil(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const [ty, tm, td] = todayISO().split('-').map(Number);
  return Math.round((new Date(y, m - 1, d) - new Date(ty, tm - 1, td)) / 86400000);
}

// Status of an item. An item can be both low and expiring, so we return a list.
function itemFlags(item) {
  const flags = [];
  const left = daysUntil(item.expiry);
  if (left !== null && left < 0) flags.push('expired');
  else if (left !== null && left <= EXPIRING_DAYS) flags.push('expiring');
  if (Number(item.quantity) <= Number(item.minQuantity)) flags.push('low');
  return flags;
}

const Store = {
  // ---------- items ----------
  getItems() {
    return readJSON(KEYS.items, []);
  },
  saveItems(items) {
    writeJSON(KEYS.items, items);
  },
  getItem(id) {
    return this.getItems().find((it) => it.id === id) || null;
  },
  upsertItem(data) {
    const items = this.getItems();
    const index = items.findIndex((it) => it.id === data.id);
    if (index >= 0) {
      items[index] = { ...items[index], ...data };
    } else {
      items.push({ ...data, id: newId('item'), log: [] });
    }
    this.saveItems(items);
  },
  deleteItem(id) {
    this.saveItems(this.getItems().filter((it) => it.id !== id));
  },
  useItem(id, amount, by) {
    const items = this.getItems();
    const item = items.find((it) => it.id === id);
    if (!item) return null;
    // round to avoid 0.30000000000000004-style results
    item.quantity = Math.max(0, Math.round((Number(item.quantity) - amount) * 1000) / 1000);
    item.log = [{ date: todayISO(), amount, by: by || 'unknown' }, ...(item.log || [])].slice(0, 10);
    this.saveItems(items);
    return item;
  },

  // ---------- purchase requests ----------
  getRequests() {
    return readJSON(KEYS.requests, []);
  },
  saveRequests(requests) {
    writeJSON(KEYS.requests, requests);
  },
  addRequest(data) {
    const requests = this.getRequests();
    requests.unshift({
      ...data,
      id: newId('req'),
      status: 'Requested',
      createdAt: todayISO(),
      orderedAt: null,
      receivedAt: null,
    });
    this.saveRequests(requests);
  },
  // Move a request to the next status. Receiving adds stock to the inventory.
  advanceRequest(id) {
    const requests = this.getRequests();
    const req = requests.find((r) => r.id === id);
    if (!req) return null;
    const next = STATUS_FLOW[STATUS_FLOW.indexOf(req.status) + 1];
    if (!next) return req;
    req.status = next;
    if (next === 'Ordered') req.orderedAt = todayISO();
    if (next === 'Received') {
      req.receivedAt = todayISO();
      this.receiveIntoInventory(req);
    }
    this.saveRequests(requests);
    return req;
  },
  receiveIntoInventory(req) {
    const items = this.getItems();
    const item = req.itemId ? items.find((it) => it.id === req.itemId) : null;
    if (item) {
      item.quantity = Math.round((Number(item.quantity) + this.requestAmount(req)) * 1000) / 1000;
      this.saveItems(items);
    } else {
      // A request for a new reagent creates a new inventory item.
      this.upsertItem({
        name: req.name,
        cas: req.cas || '',
        location: 'Unassigned',
        quantity: this.requestAmount(req),
        unit: req.unit,
        minQuantity: 0,
        expiry: '',
        vendor: req.vendor || '',
        catalogNo: req.catalogNo || '',
      });
      const created = this.getItems().at(-1);
      req.itemId = created.id;
    }
  },
  deleteRequest(id) {
    this.saveRequests(this.getRequests().filter((r) => r.id !== id));
  },
  // A request is N packs of packSize each, e.g. 2 x 100 g at 98,000 KRW per pack.
  requestAmount(req) {
    return Number(req.packSize) * Number(req.packs);
  },
  requestTotal(req) {
    return Number(req.packs) * Number(req.pricePerPack || 0);
  },
  spendingThisMonth() {
    const month = todayISO().slice(0, 7);
    return this.getRequests()
      .filter((r) => r.orderedAt && r.orderedAt.slice(0, 7) === month)
      .reduce((sum, r) => sum + this.requestTotal(r), 0);
  },

  // ---------- settings ----------
  getSettings() {
    return { ...DEFAULT_SETTINGS, ...readJSON(KEYS.settings, {}) };
  },
  saveSettings(settings) {
    writeJSON(KEYS.settings, settings);
  },

  // ---------- setup ----------
  init() {
    if (localStorage.getItem(KEYS.items) === null) this.loadSample();
  },
  resetAll() {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
    this.saveItems([]);
    this.saveRequests([]);
  },
  loadSample() {
    const t = todayISO();
    const item = (name, cas, location, quantity, unit, minQuantity, expiryInDays, vendor) => ({
      id: newId('item'),
      name, cas, location, quantity, unit, minQuantity,
      expiry: expiryInDays === null ? '' : addDays(t, expiryInDays),
      vendor,
      catalogNo: 'DEMO-' + Math.floor(1000 + Math.random() * 9000),
      log: [],
    });
    const items = [
      item('Cobalt(II) nitrate hexahydrate', '10026-22-9', 'Cabinet B-2', 12, 'g', 25, 400, 'Sigma-Aldrich'),
      item('Manganese(II) acetate tetrahydrate', '6156-78-1', 'Cabinet B-2', 80, 'g', 25, 520, 'Sigma-Aldrich'),
      item('Oleic acid', '112-80-1', 'Fridge 1', 450, 'mL', 100, 21, 'Alfa Aesar'),
      item('Oleylamine', '112-90-3', 'Fridge 1', 60, 'mL', 100, 150, 'Sigma-Aldrich'),
      item('Dibenzyl ether', '103-50-4', 'Solvent cabinet', 900, 'mL', 500, 300, 'TCI'),
      item('Ethanol, absolute', '64-17-5', 'Solvent cabinet', 2.5, 'L', 4, 700, 'Daejung'),
      item('Hexane', '110-54-3', 'Solvent cabinet', 6, 'L', 4, 650, 'Daejung'),
      item('Sodium hydroxide', '1310-73-2', 'Shelf A-1', 500, 'g', 200, -12, 'Daejung'),
      item('Nickel(II) chloride hexahydrate', '7791-20-0', 'Cabinet B-1', 100, 'g', 50, 365, 'Alfa Aesar'),
      item('L-(+)-Tartaric acid', '87-69-4', 'Shelf A-2', 250, 'g', 100, 9, 'Sigma-Aldrich'),
      item('Cerium(III) nitrate hexahydrate', '10294-41-4', 'Cabinet B-1', 50, 'g', 20, 480, 'Sigma-Aldrich'),
      item('Hydrochloric acid, 37%', '7647-01-0', 'Acid cabinet', 1.5, 'L', 1, 200, 'Daejung'),
    ];
    const byName = (n) => items.find((it) => it.name.startsWith(n));
    const request = (it, packSize, packs, pricePerPack, requester, note, status, createdDaysAgo) => {
      const created = addDays(t, -createdDaysAgo);
      const idx = STATUS_FLOW.indexOf(status);
      return {
        id: newId('req'),
        itemId: it.id,
        name: it.name, cas: it.cas, vendor: it.vendor, catalogNo: it.catalogNo,
        packSize, unit: it.unit, packs, pricePerPack,
        requester, note, status,
        createdAt: created,
        orderedAt: idx >= 2 ? addDays(created, 1) : null,
        receivedAt: idx >= 3 ? addDays(created, 4) : null,
      };
    };
    const requests = [
      request(byName('Oleylamine'), 100, 1, 98000, 'Student A', 'Needed for next week\'s synthesis', 'Requested', 1),
      request(byName('Ethanol'), 4, 1, 32000, 'Student B', 'Washing solvent running out', 'Approved', 3),
      request(byName('Cerium'), 50, 1, 145000, 'Student C', 'New batch for oxide synthesis', 'Ordered', 2),
      request(byName('Hexane'), 4, 1, 29000, 'Student D', '', 'Received', 6),
    ];
    this.saveItems(items);
    this.saveRequests(requests);
  },
};

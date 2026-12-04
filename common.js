// common.js: shared UI helpers used on every page.

// Escape user text before putting it into innerHTML (prevents broken markup and script injection).
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function formatKRW(value) {
  return '₩' + Math.round(Number(value) || 0).toLocaleString('ko-KR');
}

function formatQty(value, unit) {
  const n = Number(value);
  return (Number.isInteger(n) ? n : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')) + ' ' + unit;
}

function formatDate(iso) {
  if (!iso) return '-';
  const [y, m, d] = iso.split('-');
  return `${y}.${m}.${d}`;
}

const FLAG_LABEL = { expired: 'Expired', low: 'Low stock', expiring: 'Expiring' };

function flagBadges(flags) {
  if (flags.length === 0) return '<span class="badge badge-ok">OK</span>';
  return flags.map((f) => `<span class="badge badge-${f}">${FLAG_LABEL[f]}</span>`).join(' ');
}

// Expiry date with the remaining days on a second line (returns HTML).
function expiryHTML(iso) {
  const left = daysUntil(iso);
  if (left === null) return '<span class="muted">No expiry</span>';
  const note = left < 0 ? `${-left} days ago` : left === 0 ? 'today' : `in ${left} days`;
  return `${formatDate(iso)}<span class="muted small">${note}</span>`;
}

// Small confirmation message at the bottom of the screen.
function showToast(message) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

// Turn rows (array of objects) into a CSV file and download it.
function downloadCSV(filename, rows, columns) {
  const cell = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = [columns.map((c) => c.label).join(',')];
  rows.forEach((row) => lines.push(columns.map((c) => cell(c.value(row))).join(',')));
  // The BOM makes Excel open Korean text correctly.
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const INVENTORY_COLUMNS = [
  { label: 'Name', value: (r) => r.name },
  { label: 'CAS', value: (r) => r.cas },
  { label: 'Location', value: (r) => r.location },
  { label: 'Quantity', value: (r) => r.quantity },
  { label: 'Unit', value: (r) => r.unit },
  { label: 'Minimum', value: (r) => r.minQuantity },
  { label: 'Expiry', value: (r) => r.expiry },
  { label: 'Vendor', value: (r) => r.vendor },
  { label: 'Catalogue no.', value: (r) => r.catalogNo },
  { label: 'Status', value: (r) => itemFlags(r).map((f) => FLAG_LABEL[f]).join(' / ') || 'OK' },
];

const REQUEST_COLUMNS = [
  { label: 'Created', value: (r) => r.createdAt },
  { label: 'Status', value: (r) => r.status },
  { label: 'Name', value: (r) => r.name },
  { label: 'CAS', value: (r) => r.cas },
  { label: 'Vendor', value: (r) => r.vendor },
  { label: 'Catalogue no.', value: (r) => r.catalogNo },
  { label: 'Pack size', value: (r) => `${r.packSize} ${r.unit}` },
  { label: 'Packs', value: (r) => r.packs },
  { label: 'Price per pack (KRW)', value: (r) => r.pricePerPack },
  { label: 'Total (KRW)', value: (r) => Store.requestTotal(r) },
  { label: 'Requester', value: (r) => r.requester },
  { label: 'Note', value: (r) => r.note },
  { label: 'Ordered', value: (r) => r.orderedAt },
  { label: 'Received', value: (r) => r.receivedAt },
];

// Navigation: highlight the current page and handle the mobile menu button.
function setupNav() {
  const page = document.body.dataset.page;
  document.querySelectorAll('.nav-links a').forEach((a) => {
    if (a.dataset.page === page) a.setAttribute('aria-current', 'page');
  });
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }
  const labName = document.querySelector('[data-lab-name]');
  if (labName) labName.textContent = Store.getSettings().labName;
}

document.addEventListener('DOMContentLoaded', () => {
  Store.init();
  setupNav();
});

// requests.js: purchase request list, status tabs and the request form.

const TABS = ['All', ...STATUS_FLOW];
const NEXT_LABEL = { Requested: 'Approve', Approved: 'Mark ordered', Ordered: 'Mark received' };

let activeTab = 'All';
const ui = {};

function renderTabs() {
  const requests = Store.getRequests();
  ui.tabs.innerHTML = TABS.map((tab) => {
    const count = tab === 'All' ? requests.length : requests.filter((r) => r.status === tab).length;
    const selected = tab === activeTab;
    return `<button role="tab" class="tab" data-tab="${tab}" aria-selected="${selected}" tabindex="${selected ? 0 : -1}">
      ${tab} <span class="tab-count">${count}</span></button>`;
  }).join('');
}

function renderList() {
  const requests = Store.getRequests().filter((r) => activeTab === 'All' || r.status === activeTab);
  const total = requests.reduce((sum, r) => sum + Store.requestTotal(r), 0);
  ui.summary.textContent = `${requests.length} request${requests.length === 1 ? '' : 's'} · ${formatKRW(total)}`;

  if (requests.length === 0) {
    ui.list.innerHTML = `<li class="empty">${activeTab === 'All'
      ? 'No requests yet: create one with "+ New request" or from the Inventory page.'
      : `No requests with status "${activeTab}".`}</li>`;
    return;
  }

  ui.list.innerHTML = requests.map((r) => {
    const step = STATUS_FLOW.indexOf(r.status);
    const next = NEXT_LABEL[r.status];
    return `
      <li class="request-card">
        <div class="request-main">
          <div class="request-title">
            <strong>${escapeHTML(r.name)}</strong>
            <span class="pill pill-${r.status.toLowerCase()}">${r.status}</span>
          </div>
          <p class="muted small">
            ${escapeHTML(r.vendor)} &middot; ${escapeHTML(r.catalogNo)}${r.cas ? ' &middot; CAS ' + escapeHTML(r.cas) : ''}
          </p>
          <p>${r.packs} &times; ${formatQty(r.packSize, r.unit)} &middot; ${formatKRW(r.pricePerPack)} each &middot; <strong>${formatKRW(Store.requestTotal(r))}</strong></p>
          <p class="muted small">Requested by ${escapeHTML(r.requester)} on ${formatDate(r.createdAt)}${r.orderedAt ? ' &middot; ordered ' + formatDate(r.orderedAt) : ''}${r.receivedAt ? ' &middot; received ' + formatDate(r.receivedAt) : ''}</p>
          ${r.note ? `<p class="note">${escapeHTML(r.note)}</p>` : ''}
          <ol class="steps" aria-label="Progress">
            ${STATUS_FLOW.map((s, i) => `<li class="${i <= step ? 'done' : ''}">${s}</li>`).join('')}
          </ol>
        </div>
        <div class="request-actions">
          ${next ? `<button class="btn btn-primary btn-sm" data-action="advance" data-id="${r.id}">${next}</button>` : ''}
          <button class="btn btn-ghost btn-sm danger" data-action="delete" data-id="${r.id}">${r.status === 'Received' ? 'Remove' : 'Cancel'}</button>
        </div>
      </li>`;
  }).join('');
}

function render() {
  renderTabs();
  renderList();
}

// ---------- request form ----------
function fillItemOptions() {
  const items = Store.getItems().sort((a, b) => a.name.localeCompare(b.name));
  ui.itemSelect.innerHTML = '<option value="">New reagent (not in inventory)</option>'
    + items.map((it) => `<option value="${it.id}">${escapeHTML(it.name)} (${formatQty(it.quantity, it.unit)} left)</option>`).join('');
}

// When an inventory item is chosen, copy its details into the form.
function applyItem(itemId) {
  const f = ui.form.elements;
  const item = Store.getItem(itemId);
  const locked = Boolean(item);
  if (item) {
    f.name.value = item.name;
    f.cas.value = item.cas || '';
    f.vendor.value = item.vendor || '';
    f.catalogNo.value = item.catalogNo || '';
    f.unit.value = item.unit;
  }
  // The unit must match the inventory item, otherwise receiving would add the wrong amount.
  f.unit.disabled = locked;
  f.name.readOnly = locked;
}

function updateTotal() {
  const f = ui.form.elements;
  const total = Number(f.packs.value || 0) * Number(f.pricePerPack.value || 0);
  document.getElementById('r-total').textContent = formatKRW(total);
}

function openRequestDialog(itemId) {
  ui.form.reset();
  fillItemOptions();
  ui.form.elements.itemId.value = itemId || '';
  ui.form.elements.requester.value = Store.getSettings().userName;
  applyItem(itemId);
  updateTotal();
  ui.dialog.returnValue = '';
  ui.dialog.showModal();
}

function saveRequestFromForm() {
  const f = ui.form.elements;
  Store.addRequest({
    itemId: f.itemId.value || null,
    name: f.name.value.trim(),
    cas: f.cas.value.trim(),
    vendor: f.vendor.value.trim(),
    catalogNo: f.catalogNo.value.trim(),
    unit: f.unit.value,
    packSize: Number(f.packSize.value),
    packs: Number(f.packs.value),
    pricePerPack: Number(f.pricePerPack.value || 0),
    requester: f.requester.value.trim(),
    note: f.note.value.trim(),
  });
  activeTab = 'Requested';
  showToast('Request submitted');
  render();
}

function onListClick(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = button.dataset.id;
  if (button.dataset.action === 'advance') {
    const req = Store.advanceRequest(id);
    showToast(req.status === 'Received'
      ? `Received: ${formatQty(Store.requestAmount(req), req.unit)} added to inventory`
      : `Status changed to ${req.status}`);
    render();
  } else if (button.dataset.action === 'delete') {
    if (confirm('Remove this request?')) {
      Store.deleteRequest(id);
      render();
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  ui.tabs = document.getElementById('status-tabs');
  ui.list = document.getElementById('request-list');
  ui.summary = document.getElementById('tab-summary');
  ui.dialog = document.getElementById('request-dialog');
  ui.form = document.getElementById('request-form');
  ui.itemSelect = document.getElementById('r-item');

  ui.tabs.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (!tab) return;
    activeTab = tab.dataset.tab;
    render();
  });
  // Arrow keys move between tabs (standard tab-menu keyboard behaviour)
  ui.tabs.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = TABS.indexOf(activeTab) + (e.key === 'ArrowRight' ? 1 : -1);
    activeTab = TABS.at(i % TABS.length);
    render();
    ui.tabs.querySelector('[aria-selected="true"]').focus();
  });

  ui.list.addEventListener('click', onListClick);
  ui.itemSelect.addEventListener('change', () => applyItem(ui.itemSelect.value));
  ui.form.addEventListener('input', updateTotal);
  document.getElementById('new-request').addEventListener('click', () => openRequestDialog(''));
  document.getElementById('export-requests').addEventListener('click', () => {
    const rows = Store.getRequests().filter((r) => activeTab === 'All' || r.status === activeTab);
    downloadCSV(`labstock-requests-${todayISO()}.csv`, rows, REQUEST_COLUMNS);
  });
  ui.dialog.addEventListener('close', () => {
    if (ui.dialog.returnValue === 'save') saveRequestFromForm();
  });

  // Opened from the Inventory page: requests.html?item=<id>
  const itemId = new URLSearchParams(window.location.search).get('item');
  render();
  if (itemId && Store.getItem(itemId)) {
    openRequestDialog(itemId);
    // Remove ?item= so a page refresh does not open the form again
    history.replaceState(null, '', 'requests.html');
  }
});

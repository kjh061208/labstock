// inventory.js: search, filter, add/edit/delete reagents and record usage.

const els = {};

function currentFilters() {
  return {
    text: els.search.value.trim().toLowerCase(),
    location: els.location.value,
    status: els.status.value,
  };
}

function matchesStatus(flags, status) {
  switch (status) {
    case 'low': return flags.includes('low');
    case 'date': return flags.includes('expiring') || flags.includes('expired');
    case 'expired': return flags.includes('expired');
    case 'ok': return flags.length === 0;
    default: return true;
  }
}

function filteredItems() {
  const { text, location, status } = currentFilters();
  return Store.getItems()
    .filter((item) => !text
      || item.name.toLowerCase().includes(text)
      || (item.cas || '').includes(text))
    .filter((item) => !location || item.location === location)
    .filter((item) => matchesStatus(itemFlags(item), status))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function renderLocations() {
  const locations = [...new Set(Store.getItems().map((it) => it.location))].sort();
  const selected = els.location.value;
  els.location.innerHTML = '<option value="">All locations</option>'
    + locations.map((loc) => `<option>${escapeHTML(loc)}</option>`).join('');
  els.location.value = locations.includes(selected) ? selected : '';
  document.getElementById('location-options').innerHTML =
    locations.map((loc) => `<option value="${escapeHTML(loc)}">`).join('');
}

function renderRows() {
  const items = filteredItems();
  const total = Store.getItems().length;
  els.count.textContent = `${items.length} of ${total} reagents`;

  if (items.length === 0) {
    els.rows.innerHTML = `<tr class="empty-row"><td colspan="6">${
      total === 0 ? 'No reagents yet. Click "+ Add reagent" to add the first one.' : 'No reagents match your search.'
    }</td></tr>`;
    return;
  }

  els.rows.innerHTML = items.map((item) => {
    const flags = itemFlags(item);
    return `
      <tr class="${flags.length ? 'flagged' : ''}">
        <td data-label="Reagent">
          <strong>${escapeHTML(item.name)}</strong>
          <span class="muted small">${item.cas ? 'CAS ' + escapeHTML(item.cas) : 'No CAS'}${item.vendor ? ' &middot; ' + escapeHTML(item.vendor) : ''}</span>
        </td>
        <td data-label="Location">${escapeHTML(item.location)}</td>
        <td data-label="Quantity" class="num">
          ${formatQty(item.quantity, item.unit)}
          <span class="muted small">min ${formatQty(item.minQuantity, item.unit)}</span>
        </td>
        <td data-label="Expiry" class="nowrap">${expiryHTML(item.expiry)}</td>
        <td data-label="Status"><div class="badges">${flagBadges(flags)}</div></td>
        <td class="actions">
          <button class="btn btn-sm" data-action="use" data-id="${item.id}">Use</button>
          <button class="btn btn-sm" data-action="request" data-id="${item.id}">Request</button>
          <button class="btn btn-sm btn-ghost" data-action="edit" data-id="${item.id}">Edit</button>
          <button class="btn btn-sm btn-ghost danger" data-action="delete" data-id="${item.id}">Delete</button>
        </td>
      </tr>`;
  }).join('');
}

function render() {
  renderLocations();
  renderRows();
}

// ---------- add / edit dialog ----------
function openItemDialog(item) {
  const form = els.itemForm;
  form.reset();
  document.getElementById('item-dialog-title').textContent = item ? 'Edit reagent' : 'Add reagent';
  const values = item || { unit: 'g', minQuantity: 0 };
  ['id', 'name', 'cas', 'location', 'quantity', 'unit', 'minQuantity', 'expiry', 'vendor', 'catalogNo']
    .forEach((key) => { form.elements[key].value = values[key] ?? ''; });
  els.itemDialog.returnValue = ''; // clear the last result so only a new Save click counts
  els.itemDialog.showModal();
}

function saveItemFromForm() {
  const f = els.itemForm.elements;
  const data = {
    name: f.name.value.trim(),
    cas: f.cas.value.trim(),
    location: f.location.value.trim(),
    quantity: Number(f.quantity.value),
    unit: f.unit.value,
    minQuantity: Number(f.minQuantity.value),
    expiry: f.expiry.value,
    vendor: f.vendor.value.trim(),
    catalogNo: f.catalogNo.value.trim(),
  };
  if (f.id.value) data.id = f.id.value;
  Store.upsertItem(data);
  showToast(f.id.value ? 'Reagent updated' : 'Reagent added');
  render();
}

// ---------- usage dialog ----------
function openUseDialog(item) {
  const form = els.useForm;
  form.reset();
  form.elements.id.value = item.id;
  form.elements.amount.max = item.quantity;
  form.elements.by.value = Store.getSettings().userName;
  document.getElementById('u-unit').textContent = item.unit;
  document.getElementById('use-info').textContent =
    `${item.name}: ${formatQty(item.quantity, item.unit)} in stock`;
  els.useDialog.returnValue = '';
  els.useDialog.showModal();
}

function saveUseFromForm() {
  const f = els.useForm.elements;
  const amount = Number(f.amount.value);
  if (!(amount > 0)) return;
  const item = Store.useItem(f.id.value, amount, f.by.value.trim());
  showToast(`Recorded. ${formatQty(item.quantity, item.unit)} left`);
  render();
}

// ---------- row buttons (one listener for the whole table) ----------
function onRowClick(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const item = Store.getItem(button.dataset.id);
  if (!item) return;
  switch (button.dataset.action) {
    case 'use':
      openUseDialog(item);
      break;
    case 'request':
      window.location.href = `requests.html?item=${encodeURIComponent(item.id)}`;
      break;
    case 'edit':
      openItemDialog(item);
      break;
    case 'delete':
      if (confirm(`Delete "${item.name}" from the inventory?`)) {
        Store.deleteItem(item.id);
        showToast('Reagent deleted');
        render();
      }
      break;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  els.search = document.getElementById('search');
  els.location = document.getElementById('filter-location');
  els.status = document.getElementById('filter-status');
  els.rows = document.getElementById('item-rows');
  els.count = document.getElementById('result-count');
  els.itemDialog = document.getElementById('item-dialog');
  els.itemForm = document.getElementById('item-form');
  els.useDialog = document.getElementById('use-dialog');
  els.useForm = document.getElementById('use-form');

  // Filters can come from the URL, e.g. links from the Dashboard (?q=cobalt or ?status=low)
  const params = new URLSearchParams(window.location.search);
  els.search.value = params.get('q') || '';
  els.status.value = params.get('status') || '';

  els.search.addEventListener('input', renderRows);
  els.location.addEventListener('change', renderRows);
  els.status.addEventListener('change', renderRows);
  els.rows.addEventListener('click', onRowClick);
  document.getElementById('add-item').addEventListener('click', () => openItemDialog(null));
  document.getElementById('export-items').addEventListener('click', () => {
    downloadCSV(`labstock-inventory-${todayISO()}.csv`, filteredItems(), INVENTORY_COLUMNS);
  });

  els.itemDialog.addEventListener('close', () => {
    if (els.itemDialog.returnValue === 'save') saveItemFromForm();
  });
  els.useDialog.addEventListener('close', () => {
    if (els.useDialog.returnValue === 'save') saveUseFromForm();
  });

  render();
});

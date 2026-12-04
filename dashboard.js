// dashboard.js: summary cards and short lists on the Dashboard page.

const FLAG_ORDER = { expired: 0, low: 1, expiring: 2 };

function renderDashboard() {
  const items = Store.getItems();
  const requests = Store.getRequests();
  const settings = Store.getSettings();

  const flagged = items
    .map((item) => ({ item, flags: itemFlags(item) }))
    .filter((x) => x.flags.length > 0);

  // Summary cards
  document.getElementById('stat-low').textContent = flagged.filter((x) => x.flags.includes('low')).length;
  document.getElementById('stat-expiring').textContent =
    flagged.filter((x) => x.flags.includes('expiring') || x.flags.includes('expired')).length;
  document.getElementById('stat-open').textContent = requests.filter((r) => r.status !== 'Received').length;

  const spent = Store.spendingThisMonth();
  const ratio = settings.budget > 0 ? spent / settings.budget : 0;
  document.getElementById('stat-spent').textContent = formatKRW(spent);
  document.getElementById('stat-budget').textContent =
    `of ${formatKRW(settings.budget)} budget (${Math.round(ratio * 100)}%)`;
  const fill = document.getElementById('budget-fill');
  fill.style.width = Math.min(100, ratio * 100) + '%';
  fill.classList.toggle('over', ratio > 1);

  // "Needs attention": most urgent first (expired, then low, then expiring)
  const attention = document.getElementById('attention-list');
  flagged.sort((a, b) => FLAG_ORDER[a.flags[0]] - FLAG_ORDER[b.flags[0]]);
  if (flagged.length === 0) {
    attention.innerHTML = '<li class="empty">Everything is in stock and in date.</li>';
  } else {
    attention.innerHTML = flagged.slice(0, 6).map(({ item, flags }) => `
      <li>
        <div>
          <strong>${escapeHTML(item.name)}</strong>
          <span class="muted">${formatQty(item.quantity, item.unit)} left &middot; ${escapeHTML(item.location)}</span>
        </div>
        <div class="badges">${flagBadges(flags)}</div>
      </li>`).join('');
  }

  // Recent requests
  const recent = document.getElementById('recent-requests');
  if (requests.length === 0) {
    recent.innerHTML = '<li class="empty">No requests yet: create one from the Inventory page.</li>';
  } else {
    recent.innerHTML = requests.slice(0, 5).map((r) => `
      <li>
        <div>
          <strong>${escapeHTML(r.name)}</strong>
          <span class="muted">${r.packs} &times; ${formatQty(r.packSize, r.unit)} &middot; ${escapeHTML(r.requester)}</span>
        </div>
        <span class="pill pill-${r.status.toLowerCase()}">${r.status}</span>
      </li>`).join('');
  }
}

document.addEventListener('DOMContentLoaded', renderDashboard);

// about.js: settings form and data tools on the About page.

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('settings-form');
  const settings = Store.getSettings();
  form.elements.labName.value = settings.labName;
  form.elements.userName.value = settings.userName;
  form.elements.budget.value = settings.budget;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    Store.saveSettings({
      labName: form.elements.labName.value.trim() || 'My Lab',
      userName: form.elements.userName.value.trim(),
      budget: Number(form.elements.budget.value) || 0,
    });
    showToast('Settings saved');
  });

  document.getElementById('export-inventory').addEventListener('click', () => {
    downloadCSV(`labstock-inventory-${todayISO()}.csv`, Store.getItems(), INVENTORY_COLUMNS);
  });
  document.getElementById('export-all-requests').addEventListener('click', () => {
    downloadCSV(`labstock-requests-${todayISO()}.csv`, Store.getRequests(), REQUEST_COLUMNS);
  });
  document.getElementById('load-sample').addEventListener('click', () => {
    if (confirm('Replace the current inventory and requests with sample data?')) {
      Store.loadSample();
      showToast('Sample data loaded');
    }
  });
  document.getElementById('reset-data').addEventListener('click', () => {
    if (confirm('Delete all reagents, requests and settings in this browser? This cannot be undone.')) {
      Store.resetAll();
      form.reset();
      showToast('All data deleted');
    }
  });
});

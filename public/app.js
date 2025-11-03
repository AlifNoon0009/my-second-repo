const state = {
  items: [],
  claims: [],
  user: null,
  token: null,
  filters: {
    category: '',
    status: '',
    q: '',
    fromDate: '',
    toDate: ''
  }
};

const loginDialog = document.getElementById('loginDialog');
const loginButton = document.getElementById('loginButton');
const logoutButton = document.getElementById('logoutButton');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const claimDialog = document.getElementById('claimDialog');
const claimForm = document.getElementById('claimForm');
const claimMessage = document.getElementById('claimMessage');
const itemsGrid = document.getElementById('itemsGrid');
const itemCount = document.getElementById('itemCount');
const emptyState = document.getElementById('emptyState');
const toggleAdminPanel = document.getElementById('toggleAdminPanel');
const adminPanel = document.getElementById('adminPanel');
const closeAdminPanel = document.getElementById('closeAdminPanel');
const itemForm = document.getElementById('itemForm');
const claimsList = document.getElementById('claimsList');
const auditLog = document.getElementById('auditLog');
const notificationLog = document.getElementById('notificationLog');
const filterForm = document.getElementById('filterForm');
const categoryFilter = document.getElementById('categoryFilter');
const statusFilter = document.getElementById('statusFilter');
const keywordFilter = document.getElementById('keywordFilter');
const fromDateFilter = document.getElementById('fromDateFilter');
const toDateFilter = document.getElementById('toDateFilter');
const resetFiltersButton = document.getElementById('resetFilters');

const itemTemplate = document.getElementById('itemTemplate');
const claimTemplate = document.getElementById('claimTemplate');

function persistSession() {
  if (state.token) {
    localStorage.setItem('cust-lost-found-session', JSON.stringify({ token: state.token, user: state.user }));
  } else {
    localStorage.removeItem('cust-lost-found-session');
  }
}

function restoreSession() {
  const raw = localStorage.getItem('cust-lost-found-session');
  if (!raw) return;
  try {
    const session = JSON.parse(raw);
    state.token = session.token;
    state.user = session.user;
  } catch (err) {
    console.warn('Unable to restore session', err);
  }
}

async function apiFetch(url, options = {}) {
  const opts = { ...options };
  opts.headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (state.token) {
    opts.headers.Authorization = `Bearer ${state.token}`;
  }
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }
  const response = await fetch(url, opts);
  if (response.status === 204) {
    return null;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function updateAuthUi() {
  const isLoggedIn = Boolean(state.user);
  loginButton.classList.toggle('hidden', isLoggedIn);
  logoutButton.classList.toggle('hidden', !isLoggedIn);
  toggleAdminPanel.classList.toggle('hidden', !isLoggedIn);
  if (!isLoggedIn) {
    adminPanel.classList.add('hidden');
  }
}

function formatDate(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toLocaleString();
}

function buildItemCard(item) {
  const clone = itemTemplate.content.firstElementChild.cloneNode(true);
  const img = clone.querySelector('[data-role="item-image"]');
  const title = clone.querySelector('[data-role="itemTitle"]');
  const category = clone.querySelector('[data-role="itemCategory"]');
  const description = clone.querySelector('[data-role="itemDescription"]');
  const meta = clone.querySelector('[data-role="itemMeta"]');
  const badge = clone.querySelector('[data-role="statusBadge"]');
  const claimButton = clone.querySelector('[data-role="claimButton"]');
  const deleteButton = clone.querySelector('[data-role="deleteButton"]');

  const displayImage = item.visibility === 'blurred' && item.blurredData ? item.blurredData : item.imageData;
  img.src = displayImage || '';
  img.alt = `${item.title} preview`;
  img.classList.toggle('blurred', item.visibility === 'blurred');

  title.textContent = item.title;
  category.textContent = item.category;
  description.textContent = item.description;
  const statusLabels = {
    available: 'Available',
    claimed_pending: 'Claimed (Pending)',
    returned: 'Returned',
    archived: 'Archived'
  };
  badge.textContent = statusLabels[item.status] || item.status;
  badge.classList.add(`status-${item.status}`);
  meta.textContent = `Posted on ${new Date(item.createdAt).toLocaleDateString()} • Posted by ${item.postedBy}`;

  if (item.status !== 'available') {
    claimButton.disabled = true;
    claimButton.textContent = 'Unavailable';
  }

  claimButton.addEventListener('click', () => openClaimDialog(item));

  if (state.user) {
    deleteButton.classList.remove('hidden');
    deleteButton.addEventListener('click', async () => {
      if (!confirm('Delete this item? This cannot be undone.')) return;
      try {
        await apiFetch(`/api/items/${item.id}`, { method: 'DELETE' });
        await refreshData();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  return clone;
}

function renderItems() {
  itemsGrid.innerHTML = '';
  if (!state.items.length) {
    emptyState.classList.remove('hidden');
    itemCount.textContent = '0 items';
    return;
  }
  emptyState.classList.add('hidden');
  state.items.forEach(item => itemsGrid.appendChild(buildItemCard(item)));
  itemCount.textContent = `${state.items.length} item${state.items.length === 1 ? '' : 's'}`;
}

function buildClaimCard(claim) {
  const clone = claimTemplate.content.firstElementChild.cloneNode(true);
  clone.querySelector('[data-role="claimItem"]').textContent = `${claim.itemTitle} • ${claim.itemCategory}`;
  clone.querySelector('[data-role="claimStatus"]').textContent = claim.status.toUpperCase();
  clone.querySelector('[data-role="claimant"]').textContent = `${claim.studentName} (${claim.studentEmail})`;
  clone.querySelector('[data-role="statement"]').textContent = claim.statement;
  const proofBlock = clone.querySelector('[data-role="proofBlock"]');
  const proofImage = clone.querySelector('[data-role="proofImage"]');
  if (claim.proofImageData) {
    proofImage.src = claim.proofImageData;
  } else {
    proofBlock.classList.add('hidden');
  }
  const notesField = clone.querySelector('[data-role="decisionNotes"]');

  const approveButton = clone.querySelector('[data-role="approve"]');
  const rejectButton = clone.querySelector('[data-role="reject"]');
  const markReturnedButton = clone.querySelector('[data-role="markReturned"]');

  approveButton.addEventListener('click', () => updateClaimStatus(claim.id, 'approved', notesField.value));
  rejectButton.addEventListener('click', () => updateClaimStatus(claim.id, 'rejected', notesField.value));
  markReturnedButton.addEventListener('click', () => updateClaimStatus(claim.id, 'returned', notesField.value));

  if (claim.status !== 'pending') {
    approveButton.disabled = true;
    rejectButton.disabled = true;
  }
  if (claim.status === 'returned') {
    markReturnedButton.disabled = true;
  }

  return clone;
}

function renderClaims() {
  if (!state.user) return;
  claimsList.innerHTML = '';
  if (!state.claims.length) {
    const empty = document.createElement('p');
    empty.textContent = 'No claims yet. New submissions will appear here.';
    empty.classList.add('help-text');
    claimsList.appendChild(empty);
    return;
  }
  state.claims
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .forEach(claim => claimsList.appendChild(buildClaimCard(claim)));
}

function renderAuditLog(entries = []) {
  auditLog.innerHTML = '';
  if (!entries.length) {
    const li = document.createElement('li');
    li.textContent = 'No staff activity logged yet.';
    auditLog.appendChild(li);
    return;
  }
  entries
    .slice()
    .reverse()
    .forEach(entry => {
      const li = document.createElement('li');
      li.textContent = `${formatDate(entry.timestamp)} — ${entry.userEmail}: ${entry.action}`;
      auditLog.appendChild(li);
    });
}

function renderNotifications(entries = []) {
  notificationLog.innerHTML = '';
  if (!entries.length) {
    const li = document.createElement('li');
    li.textContent = 'Notification queue is empty.';
    notificationLog.appendChild(li);
    return;
  }
  entries
    .slice()
    .reverse()
    .forEach(entry => {
      const li = document.createElement('li');
      li.textContent = `${formatDate(entry.createdAt)} — ${entry.recipientEmail}: ${entry.message}`;
      notificationLog.appendChild(li);
    });
}

async function refreshData() {
  try {
    const params = new URLSearchParams();
    if (state.filters.category) params.set('category', state.filters.category);
    if (state.filters.status) params.set('status', state.filters.status);
    if (state.filters.q) params.set('q', state.filters.q);
    if (state.filters.fromDate) params.set('fromDate', state.filters.fromDate);
    if (state.filters.toDate) params.set('toDate', state.filters.toDate);
    const queryString = params.toString() ? `?${params.toString()}` : '';
    const items = await apiFetch(`/api/items${queryString}`, { method: 'GET', headers: { 'Content-Type': 'application/json' } });
    state.items = items;
    renderItems();

    if (state.user) {
      state.claims = await apiFetch('/api/claims');
      renderClaims();
      const audits = await apiFetch('/api/audit-logs');
      renderAuditLog(audits);
      const notifications = await apiFetch('/api/notifications');
      renderNotifications(notifications);
    }
  } catch (err) {
    console.error(err);
  }
}

async function updateClaimStatus(id, status, notes) {
  try {
    await apiFetch(`/api/claims/${id}`, {
      method: 'PATCH',
      body: { status, notes }
    });
    await refreshData();
  } catch (err) {
    alert(err.message);
  }
}

function openClaimDialog(item) {
  claimForm.reset();
  claimMessage.textContent = '';
  claimForm.itemId.value = item.id;
  claimDialog.showModal();
}

async function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

async function buildBlurredImage(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const scaleDown = 0.05;
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.max(32, Math.round(bitmap.width * scaleDown));
    smallCanvas.height = Math.max(32, Math.round(bitmap.height * scaleDown));
    const smallCtx = smallCanvas.getContext('2d');
    smallCtx.drawImage(bitmap, 0, 0, smallCanvas.width, smallCanvas.height);

    const blurredCanvas = document.createElement('canvas');
    blurredCanvas.width = bitmap.width;
    blurredCanvas.height = bitmap.height;
    const blurredCtx = blurredCanvas.getContext('2d');
    blurredCtx.imageSmoothingEnabled = false;
    blurredCtx.drawImage(smallCanvas, 0, 0, smallCanvas.width, smallCanvas.height, 0, 0, blurredCanvas.width, blurredCanvas.height);
    return blurredCanvas.toDataURL('image/png');
  } catch (err) {
    console.warn('Falling back to original image for blur', err);
    return readFileAsDataUrl(file);
  }
}

loginButton.addEventListener('click', () => {
  loginError.textContent = '';
  loginForm.reset();
  loginDialog.showModal();
});

logoutButton.addEventListener('click', async () => {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch (err) {
    console.warn(err.message);
  }
  state.user = null;
  state.token = null;
  persistSession();
  updateAuthUi();
  renderClaims();
  renderAuditLog();
  renderNotifications();
  await refreshData();
});

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const formData = new FormData(loginForm);
  const payload = {
    email: formData.get('email'),
    password: formData.get('password')
  };
  try {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: payload
    });
    state.user = data.user;
    state.token = data.token;
    persistSession();
    loginDialog.close();
    updateAuthUi();
    await refreshData();
  } catch (err) {
    loginError.textContent = err.message;
  }
});

claimForm.addEventListener('submit', async event => {
  event.preventDefault();
  const formData = new FormData(claimForm);
  const itemId = formData.get('itemId');
  const payload = {
    studentName: formData.get('studentName'),
    studentEmail: formData.get('studentEmail'),
    statement: formData.get('statement')
  };
  const proof = formData.get('proof');
  if (proof && proof.size) {
    payload.proofImageData = await readFileAsDataUrl(proof);
  }
  try {
    await apiFetch(`/api/items/${itemId}/claims`, {
      method: 'POST',
      body: payload
    });
    claimMessage.textContent = 'Claim submitted! Please check your email for updates.';
    await refreshData();
  } catch (err) {
    claimMessage.textContent = err.message;
  }
});

claimDialog.addEventListener('close', () => {
  claimMessage.textContent = '';
});

toggleAdminPanel.addEventListener('click', () => {
  adminPanel.classList.toggle('hidden');
});

closeAdminPanel.addEventListener('click', () => {
  adminPanel.classList.add('hidden');
});

itemForm.addEventListener('submit', async event => {
  event.preventDefault();
  const formData = new FormData(itemForm);
  const file = formData.get('image');
  if (!file || !file.size) {
    alert('Please select an image.');
    return;
  }
  const imageData = await readFileAsDataUrl(file);
  const visibility = formData.get('visibility');
  const payload = {
    title: formData.get('title'),
    description: formData.get('description'),
    category: formData.get('category'),
    foundDate: formData.get('foundDate'),
    visibility,
    imageData
  };
  if (visibility === 'blurred') {
    payload.blurImageData = await buildBlurredImage(file);
  }
  try {
    await apiFetch('/api/items', {
      method: 'POST',
      body: payload
    });
    itemForm.reset();
    await refreshData();
  } catch (err) {
    alert(err.message);
  }
});

filterForm.addEventListener('submit', event => {
  event.preventDefault();
  state.filters = {
    category: categoryFilter.value,
    status: statusFilter.value,
    q: keywordFilter.value,
    fromDate: fromDateFilter.value,
    toDate: toDateFilter.value
  };
  refreshData();
});

resetFiltersButton.addEventListener('click', () => {
  categoryFilter.value = '';
  statusFilter.value = '';
  keywordFilter.value = '';
  fromDateFilter.value = '';
  toDateFilter.value = '';
  state.filters = {
    category: '',
    status: '',
    q: '',
    fromDate: '',
    toDate: ''
  };
  refreshData();
});

restoreSession();
updateAuthUi();
refreshData();

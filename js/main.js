import {
  store,
  escapeHtml,
  setTheme,
  clearSession,
  apiFetch,
  showToast,
  installGlobalErrorTelemetry,
} from './api.js';
import {
  renderGateView,
  renderStaffLoginView,
  renderServicesView,
  renderWorkView,
  renderClientRequestsView,
  renderClientFollowingView,
} from './views/public-client.js';
import {
  renderWorkflowView,
  renderDiscussionView,
  renderNotesView,
  renderEmployeeStatsView,
  renderHeadLeadsView,
  renderHeadAnalyticsView,
  renderHeadTrendsView,
  renderHeadManageView,
  renderDeveloperConsoleView,
} from './views/staff-admin.js';

const STAFF_ROLES = ['employee', 'head', 'developer'];
const ADMIN_ROLES = ['head', 'developer'];

function navigate(hash) {
  if (window.location.hash === hash) {
    routeNow();
  } else {
    window.location.hash = hash;
  }
}

async function openNotificationsDialog() {
  if (!store.user) return;
  const dlg = /** @type {HTMLDialogElement | null} */ (document.getElementById('notif-modal'));
  const body = document.getElementById('notif-body');
  if (!dlg || !body) return;

  const data = await apiFetch('/notifications');
  const items = data.notifications || [];
  body.innerHTML =
    items.length === 0
      ? `<p class="muted" style="margin:0;">All caught up — no notifications.</p>`
      : `<div style="display:grid;gap:10px;">
          ${items
            .map(
              (n) => `
            <div style="padding:11px 13px;border-radius:8px;background:var(--bg-elevated);border:1px solid ${n.read_at ? 'var(--border-subtle)' : 'var(--accent-amber)'};">
              <div class="row-between">
                <strong>${escapeHtml(n.title)}</strong>
                <span class="muted mono" style="font-size:0.73rem;">${new Date(n.created_at).toLocaleDateString()}</span>
              </div>
              <div class="muted" style="font-size:0.86rem;margin-top:4px;">${escapeHtml(n.body)}</div>
              ${n.link_hash ? `<div style="margin-top:6px;"><a href="${escapeHtml(n.link_hash)}" data-close-notif="1" style="font-size:0.82rem;">Open &rarr;</a></div>` : ''}
            </div>
          `
            )
            .join('')}
        </div>`;

  body.querySelectorAll('[data-close-notif]').forEach((a) => {
    a.addEventListener('click', () => dlg.close());
  });

  if (!dlg.open) dlg.showModal();
}

function renderChrome(currentHash) {
  const topbar = document.getElementById('topbar');
  const sidebar = document.getElementById('staff-sidebar');
  const shell = document.getElementById('workspace-shell');
  const footer = document.getElementById('site-footer');
  if (!topbar || !sidebar || !shell || !footer) return;

  const u = store.user;
  const isStaffArea =
    u &&
    STAFF_ROLES.includes(u.role) &&
    (currentHash.startsWith('#/staff/') || currentHash.startsWith('#/dev'));

  topbar.innerHTML = `
    <div class="topbar-inner ${isStaffArea ? 'wide' : ''}">
      <a href="${u && STAFF_ROLES.includes(u.role) ? '#/staff/workflow' : '#/'}" class="brand-mark" id="brand-home-link">
        <span class="brand-glyph">KF</span>
        <span>
          Kotha &amp; Frame
          <span class="brand-sub">London · Dhaka Studio</span>
        </span>
      </a>

      <nav class="top-nav" aria-label="Primary navigation">
        <a href="#/services" class="nav-link ${currentHash === '#/services' ? 'active' : ''}">Our Services</a>
        <a href="#/work" class="nav-link ${currentHash === '#/work' ? 'active' : ''}">Our Work</a>
        ${
          u?.role === 'client'
            ? `
          <a href="#/app/requests" class="nav-link ${currentHash === '#/app/requests' ? 'active' : ''}">My Requests</a>
          <a href="#/app/following" class="nav-link ${currentHash === '#/app/following' ? 'active' : ''}">Following</a>
        `
            : ''
        }
        ${
          u && STAFF_ROLES.includes(u.role)
            ? `<a href="#/staff/workflow" class="nav-link ${currentHash.startsWith('#/staff/') ? 'active' : ''}">Staff Workspace</a>`
            : ''
        }
        ${
          u?.role === 'developer'
            ? `<a href="#/dev" class="nav-link ${currentHash.startsWith('#/dev') ? 'active' : ''}">Dev Console</a>`
            : ''
        }
      </nav>

      <div class="topbar-actions">
        <button type="button" id="theme-toggle-btn" class="btn-icon" aria-label="Toggle dark and light theme" title="Switch theme">
          ${store.theme === 'dark' ? '☀' : '☾'}
        </button>

        ${
          u
            ? `
          <button type="button" id="notif-bell-btn" class="btn-icon" aria-label="Notifications">
            🔔
            ${store.unreadNotifications > 0 ? `<span class="notif-dot">${store.unreadNotifications}</span>` : ''}
          </button>
          <span class="badge badge-amber" title="Signed-in role">
            ${escapeHtml(u.login_id || u.display_name.split(' ')[0])} · ${escapeHtml(u.role)}
          </span>
          <button type="button" id="logout-btn" class="btn btn-ghost btn-sm">Sign Out</button>
        `
            : `
          <a href="#/login" class="btn btn-ghost btn-sm">Client Login</a>
          <a href="#/staff/login" class="btn btn-secondary btn-sm">Staff Portal</a>
        `
        }
      </div>
    </div>
  `;

  topbar.querySelector('#theme-toggle-btn')?.addEventListener('click', () => {
    setTheme(store.theme === 'dark' ? 'light' : 'dark');
    renderChrome(currentHash);
  });

  topbar.querySelector('#notif-bell-btn')?.addEventListener('click', () => {
    openNotificationsDialog();
  });

  topbar.querySelector('#logout-btn')?.addEventListener('click', () => {
    clearSession();
    showToast('Signed out cleanly', 'info');
    navigate('#/');
  });

  if (isStaffArea) {
    sidebar.hidden = false;
    shell.classList.add('has-sidebar');
    sidebar.innerHTML = `
      <div class="sidebar-section-label">Production Crew</div>
      <a href="#/staff/workflow" class="sidebar-link ${currentHash.startsWith('#/staff/workflow') ? 'active' : ''}">
        <span>Workflow Board</span>
      </a>
      <a href="#/staff/discussion" class="sidebar-link ${currentHash.startsWith('#/staff/discussion') ? 'active' : ''}">
        <span>Team Discussion</span>
      </a>
      <a href="#/staff/notes" class="sidebar-link ${currentHash.startsWith('#/staff/notes') ? 'active' : ''}">
        <span>Auto Project Notes</span>
      </a>
      <a href="#/staff/stats" class="sidebar-link ${currentHash === '#/staff/stats' ? 'active' : ''}">
        <span>My Stats</span>
      </a>

      ${
        ADMIN_ROLES.includes(u.role)
          ? `
        <div class="sidebar-section-label">Head / Boss Suite</div>
        <a href="#/staff/admin/leads" class="sidebar-link ${currentHash === '#/staff/admin/leads' ? 'active' : ''}">
          <span>Lead Inbox</span>
          <span class="badge badge-amber">Auto</span>
        </a>
        <a href="#/staff/admin/analytics" class="sidebar-link ${currentHash === '#/staff/admin/analytics' ? 'active' : ''}">
          <span>Business Analytics</span>
        </a>
        <a href="#/staff/admin/trends" class="sidebar-link ${currentHash === '#/staff/admin/trends' ? 'active' : ''}">
          <span>Trends (UK &amp; BD)</span>
        </a>
        <a href="#/staff/admin/manage" class="sidebar-link ${currentHash === '#/staff/admin/manage' ? 'active' : ''}">
          <span>Content &amp; Crew</span>
        </a>
      `
          : ''
      }

      ${
        u.role === 'developer'
          ? `
        <div class="sidebar-section-label">Systems Engineering</div>
        <a href="#/dev" class="sidebar-link ${currentHash.startsWith('#/dev') ? 'active' : ''}">
          <span>Maintenance (/dev)</span>
        </a>
      `
          : ''
      }
    `;
  } else {
    sidebar.hidden = true;
    shell.classList.remove('has-sidebar');
    sidebar.innerHTML = '';
  }

  footer.innerHTML = `
    <div class="footer-inner">
      <span>&copy; 2026 Kotha &amp; Frame Studio · Shoreditch, London &amp; Banani, Dhaka</span>
      <span class="row-gap-sm">
        <span>Secured via HTTPS + CSP + Server-Side RBAC</span>
        <span>·</span>
        <a href="#/services">Services</a>
        <span>·</span>
        <a href="#/work">Our Work</a>
        <span>·</span>
        <a href="#/staff/login">Staff Portal</a>
      </span>
    </div>
  `;
}

async function refreshSessionIfPresent() {
  try {
    store.health = await apiFetch('/health');
    const banner = document.getElementById('maintenance-banner');
    if (banner) banner.hidden = !store.health?.flags?.maintenance_mode;
  } catch {
    // Offline or starting
  }

  if (store.token) {
    try {
      const me = await apiFetch('/me');
      store.user = me.user;
      store.followedServiceIds = me.followedServiceIds || [];
      store.unreadNotifications = me.unreadNotifications || 0;
    } catch {
      clearSession();
    }
  }
}

async function renderMatchedRoute(main, hash) {
  // Close active chat socket when navigating away from discussion
  if (!hash.startsWith('#/staff/discussion') && store.activeChatSocket) {
    try { store.activeChatSocket.close(); } catch { /* ignore */ }
    store.activeChatSocket = null;
  }

  if (hash === '#/' || hash === '' || hash === '#/login') {
    await renderGateView(main, 'login', navigate);
    return;
  }
  if (hash === '#/register') {
    await renderGateView(main, 'register', navigate);
    return;
  }
  if (hash === '#/guest') {
    await renderGateView(main, 'guest', navigate);
    return;
  }
  if (hash === '#/staff/login') {
    renderStaffLoginView(main, navigate);
    return;
  }
  if (hash === '#/services') {
    await renderServicesView(main, navigate);
    return;
  }
  if (hash === '#/work') {
    await renderWorkView(main);
    return;
  }

  // Client-protected routes
  if (hash === '#/app/requests') {
    if (!store.user) { navigate('#/login'); return; }
    await renderClientRequestsView(main);
    return;
  }
  if (hash === '#/app/following') {
    if (!store.user) { navigate('#/login'); return; }
    await renderClientFollowingView(main);
    return;
  }

  // Staff-protected routes
  if (hash.startsWith('#/staff/')) {
    if (!store.user || !STAFF_ROLES.includes(store.user.role)) {
      showToast('Please sign in through the Staff Portal', 'info');
      navigate('#/staff/login');
      return;
    }
    if (hash === '#/staff/workflow' || hash.startsWith('#/staff/workflow/')) {
      const pid = hash.split('/')[3] || '';
      await renderWorkflowView(main, navigate, pid);
      return;
    }
    if (hash === '#/staff/discussion' || hash.startsWith('#/staff/discussion/')) {
      const pid = hash.split('/')[3] || '';
      await renderDiscussionView(main, navigate, pid);
      return;
    }
    if (hash === '#/staff/notes' || hash.startsWith('#/staff/notes/')) {
      const pid = hash.split('/')[3] || '';
      await renderNotesView(main, navigate, pid);
      return;
    }
    if (hash === '#/staff/stats') {
      await renderEmployeeStatsView(main);
      return;
    }

    // Head / Boss Admin routes
    if (hash.startsWith('#/staff/admin/')) {
      if (!ADMIN_ROLES.includes(store.user.role)) {
        showToast('Head or Developer permissions required', 'error');
        navigate('#/staff/workflow');
        return;
      }
      if (hash === '#/staff/admin/leads') {
        await renderHeadLeadsView(main, navigate);
        return;
      }
      if (hash === '#/staff/admin/analytics') {
        await renderHeadAnalyticsView(main);
        return;
      }
      if (hash === '#/staff/admin/trends') {
        await renderHeadTrendsView(main);
        return;
      }
      if (hash === '#/staff/admin/manage') {
        await renderHeadManageView(main);
        return;
      }
    }
  }

  // Developer Maintenance Console
  if (hash === '#/dev' || hash.startsWith('#/dev/')) {
    if (!store.user || store.user.role !== 'developer') {
      showToast('Developer Super-Admin credentials required for /dev', 'error');
      navigate('#/staff/login');
      return;
    }
    await renderDeveloperConsoleView(main);
    return;
  }

  // Fallback
  await renderGateView(main, 'login', navigate);
}

let routingSeq = 0;

async function routeNow() {
  const seq = ++routingSeq;
  const main = document.getElementById('main-content');
  if (!main) return;
  const hash = window.location.hash || '#/';

  if (store.token && !store.user) {
    await refreshSessionIfPresent();
  }
  if (seq !== routingSeq) return;

  const updateDom = async () => {
    renderChrome(hash);
    try {
      await renderMatchedRoute(main, hash);
    } catch (err) {
      main.innerHTML = `
        <div class="panel">
          <h2>Unable to load view</h2>
          <p class="muted">${escapeHtml(err.message || 'Unexpected error')}</p>
          <a href="#/" class="btn btn-secondary btn-sm">Return Home</a>
        </div>
      `;
    }
  };

  if (typeof document.startViewTransition === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const vt = document.startViewTransition(() => updateDom());
    vt.ready?.catch(() => {});
    vt.finished?.catch(() => {});
  } else {
    await updateDom();
  }
}

async function boot() {
  setTheme(store.theme);
  installGlobalErrorTelemetry();

  document.getElementById('modal-close-btn')?.addEventListener('click', () => {
    /** @type {HTMLDialogElement | null} */ (document.getElementById('app-modal'))?.close();
  });
  document.getElementById('notif-close-btn')?.addEventListener('click', () => {
    /** @type {HTMLDialogElement | null} */ (document.getElementById('notif-modal'))?.close();
  });
  document.getElementById('notif-mark-read-btn')?.addEventListener('click', async () => {
    await apiFetch('/notifications/read', { method: 'POST', body: {} });
    store.unreadNotifications = 0;
    renderChrome(window.location.hash || '#/');
    await openNotificationsDialog();
  });

  // Light-dismiss native dialogs on backdrop click
  for (const id of ['app-modal', 'notif-modal']) {
    const dlg = /** @type {HTMLDialogElement | null} */ (document.getElementById(id));
    dlg?.addEventListener('click', (ev) => {
      if (ev.target === dlg) dlg.close();
    });
  }

  await refreshSessionIfPresent();
  window.addEventListener('hashchange', () => routeNow());
  await routeNow();
}

boot();

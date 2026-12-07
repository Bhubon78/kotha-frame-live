import { handleServerlessApi } from './serverless-edge.js';

const TOKEN_KEY = 'kf_agency_jwt';
const THEME_KEY = 'kf_agency_theme';
const CURRENCY_KEY = 'kf_agency_currency';

let serverlessMode =
  typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');

export const store = {
  token: localStorage.getItem(TOKEN_KEY) || null,
  user: null,
  followedServiceIds: [],
  unreadNotifications: 0,
  health: null,
  currency: localStorage.getItem(CURRENCY_KEY) || 'GBP',
  theme: localStorage.getItem(THEME_KEY) || 'dark',
  activeChatSocket: null,
};

export function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatMoney(amountGbp, amountBdt, currency = store.currency) {
  if (currency === 'BDT') {
    const val = amountBdt ?? Math.round((amountGbp || 0) * 155);
    return `৳${Intl.NumberFormat('en-IN').format(val)}`;
  }
  return `£${Intl.NumberFormat('en-GB').format(amountGbp || 0)}`;
}

export function setTheme(nextTheme) {
  store.theme = nextTheme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', store.theme);
  localStorage.setItem(THEME_KEY, store.theme);
}

export function setCurrency(cur) {
  store.currency = cur === 'BDT' ? 'BDT' : 'GBP';
  localStorage.setItem(CURRENCY_KEY, store.currency);
}

export function setSession(token, user) {
  store.token = token;
  store.user = user;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearSession() {
  if (store.activeChatSocket) {
    try { store.activeChatSocket.close(); } catch { /* ignore */ }
    store.activeChatSocket = null;
  }
  setSession(null, null);
  store.followedServiceIds = [];
  store.unreadNotifications = 0;
}

export async function apiFetch(path, { method = 'GET', body = undefined } = {}) {
  if (serverlessMode) {
    return handleServerlessApi(path, { method, body, token: store.token });
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (store.token) headers['Authorization'] = `Bearer ${store.token}`;

  let res;
  try {
    res = await fetch(`./api/v1${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    serverlessMode = true;
    return handleServerlessApi(path, { method, body, token: store.token });
  }

  // Automatic static-host fallback (e.g. GitHub Pages custom domain) when /api/v1/health returns 404 HTML
  const contentType = res.headers.get('content-type') || '';
  if (path === '/health' && (res.status === 404 || !contentType.includes('application/json'))) {
    serverlessMode = true;
    return handleServerlessApi(path, { method, body, token: store.token });
  }

  const payload = await res.json().catch(() => ({ data: null, error: { message: 'Malformed server response' } }));
  if (!res.ok || payload.error) {
    if (res.status === 401 && store.token && !path.startsWith('/auth/')) {
      clearSession();
    }
    const err = new Error(payload.error?.message || `HTTP ${res.status}`);
    err.code = payload.error?.code || 'HTTP_ERROR';
    err.status = res.status;
    throw err;
  }
  return payload.data;
}

export function showToast(message, kind = 'info') {
  const region = document.getElementById('toast-region');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 4200);
}

export function openModal(title, htmlContent, onMount) {
  const dlg = /** @type {HTMLDialogElement | null} */ (document.getElementById('app-modal'));
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  if (!dlg || !titleEl || !bodyEl) return;
  titleEl.textContent = title;
  bodyEl.innerHTML = htmlContent;
  if (!dlg.open) dlg.showModal();
  if (onMount) onMount(bodyEl, () => dlg.close());
}

export function closeModal() {
  const dlg = /** @type {HTMLDialogElement | null} */ (document.getElementById('app-modal'));
  if (dlg?.open) dlg.close();
}

export async function connectProjectChat(projectId, handlers) {
  if (store.activeChatSocket) {
    try { store.activeChatSocket.close(); } catch { /* ignore */ }
    store.activeChatSocket = null;
  }

  if (serverlessMode) {
    const bc = new BroadcastChannel('kf_agency_chat');
    bc.onmessage = (ev) => {
      if (ev.data?.projectId === projectId) {
        handlers.onEvent?.(ev.data);
      }
    };
    const pseudoWs = {
      readyState: WebSocket.OPEN,
      send(raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed.type === 'typing' && store.user) {
            bc.postMessage({
              projectId,
              type: 'typing',
              user: { id: store.user.id, display_name: store.user.display_name },
            });
          }
        } catch { /* ignore */ }
      },
      close() {
        bc.close();
      },
    };
    store.activeChatSocket = pseudoWs;
    setTimeout(() => handlers.onStatus?.('connected'), 20);
    return pseudoWs;
  }

  const { ticket } = await apiFetch('/chat/ticket', {
    method: 'POST',
    body: { projectId },
  });
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${proto}//${window.location.host}/api/v1/chat/${encodeURIComponent(projectId)}?ticket=${encodeURIComponent(ticket)}`;
  const ws = new WebSocket(wsUrl);
  store.activeChatSocket = ws;

  ws.addEventListener('open', () => handlers.onStatus?.('connected'));
  ws.addEventListener('close', () => handlers.onStatus?.('disconnected'));
  ws.addEventListener('message', (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      handlers.onEvent?.(msg);
    } catch { /* ignore */ }
  });
  return ws;
}

export function installGlobalErrorTelemetry() {
  window.addEventListener('error', (ev) => {
    apiFetch('/telemetry/error', {
      method: 'POST',
      body: {
        message: String(ev.message || 'Unhandled window error').slice(0, 450),
        stack: String(ev.error?.stack || '').slice(0, 1800),
        route: window.location.hash || '#/',
      },
    }).catch(() => {});
  });
}

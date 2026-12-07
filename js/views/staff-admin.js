import {
  store,
  escapeHtml,
  formatMoney,
  apiFetch,
  showToast,
  openModal,
  connectProjectChat,
} from '../api.js';
import {
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  renderSafeMarkdown,
} from '../shared/index.js';
import {
  renderComparisonBarChart,
  renderVelocityAreaChart,
  renderDonutChart,
} from '../charts.js';

const STATUS_COLORS = {
  backlog: '#6E7685',
  todo: 'var(--status-todo)',
  doing: 'var(--status-doing)',
  review: 'var(--status-review)',
  done: 'var(--status-done)',
};

/**
 * 1. Workflow Kanban Sprint Board (#/staff/workflow)
 */
export async function renderWorkflowView(container, navigate, initialProjectId = '') {
  document.title = 'Workflow Sprint Board — Kotha & Frame Staff';
  const projData = await apiFetch('/projects');
  const projects = projData.projects || [];

  if (!projects.length) {
    container.innerHTML = `
      <div class="page-header"><h1>Workflow Board</h1></div>
      <div class="panel"><p class="muted" style="margin:0;">No projects assigned to your account yet.</p></div>
    `;
    return;
  }

  let activeProjectId = projects.some((p) => p.id === initialProjectId)
    ? initialProjectId
    : projects[0].id;
  let activeSprintId = 'all';

  async function loadBoard() {
    const project = projects.find((p) => p.id === activeProjectId) || projects[0];
    const q = activeSprintId !== 'all' ? `?sprintId=${encodeURIComponent(activeSprintId)}` : '';
    const taskData = await apiFetch(`/projects/${encodeURIComponent(project.id)}/tasks${q}`);
    const tasks = taskData.tasks || [];
    const isAdmin = store.user?.role === 'head' || store.user?.role === 'developer';

    container.innerHTML = `
      <div class="page-header">
        <div>
          <span class="eyebrow">Trello-Style Automated Sprint Workflow</span>
          <h1>${escapeHtml(project.code)} · ${escapeHtml(project.name)}</h1>
          <div class="row-gap-sm muted" style="font-size:0.85rem;">
            <span>Due: <strong>${escapeHtml(project.due_date)}</strong></span>
            <span>·</span>
            <span>Region: <strong>${escapeHtml(project.region)}</strong></span>
            <span>·</span>
            <span>Crew: ${(project.members || []).map((m) => escapeHtml(m.display_name.split(' ')[0])).join(', ') || 'Admin'}</span>
          </div>
        </div>
        <div class="row-gap-sm">
          <a href="#/staff/discussion/${encodeURIComponent(project.id)}" class="btn btn-secondary btn-sm">Project Discussion</a>
          <a href="#/staff/notes/${encodeURIComponent(project.id)}" class="btn btn-secondary btn-sm">Auto Project Note</a>
          <button type="button" id="new-task-btn" class="btn btn-primary btn-sm">+ Add Task</button>
          ${isAdmin ? `<button type="button" id="new-project-btn" class="btn btn-ghost btn-sm">+ New Project</button>` : ''}
        </div>
      </div>

      <div class="row-between" style="margin-bottom:16px;">
        <div class="row-gap-sm">
          <label for="wf-project-select" class="muted" style="font-size:0.84rem;">Project:</label>
          <select id="wf-project-select" style="padding:7px 11px;border-radius:8px;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-strong);">
            ${projects
              .map(
                (p) => `<option value="${escapeHtml(p.id)}" ${p.id === project.id ? 'selected' : ''}>${escapeHtml(p.code)} — ${escapeHtml(p.name)}</option>`
              )
              .join('')}
          </select>

          <label for="wf-sprint-select" class="muted" style="font-size:0.84rem;margin-left:8px;">Sprint:</label>
          <select id="wf-sprint-select" style="padding:7px 11px;border-radius:8px;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-strong);">
            <option value="all" ${activeSprintId === 'all' ? 'selected' : ''}>All Tasks + Backlog</option>
            ${(project.sprints || [])
              .map(
                (sp) => `<option value="${escapeHtml(sp.id)}" ${activeSprintId === sp.id ? 'selected' : ''}>${escapeHtml(sp.name)}</option>`
              )
              .join('')}
          </select>
        </div>
        <span class="muted" style="font-size:0.8rem;">Drag cards across columns or use ← / → controls (Handover logged on Review/Done)</span>
      </div>

      <div class="kanban-board" role="region" aria-label="Kanban sprint columns">
        ${TASK_STATUSES.map((st) => {
          const colTasks = tasks.filter((t) => t.status === st);
          return `
            <section class="kanban-col" data-col-status="${st}" aria-label="${TASK_STATUS_LABELS[st]} column">
              <div class="kanban-col-header">
                <span><span class="status-dot" style="background:${STATUS_COLORS[st]};"></span>${TASK_STATUS_LABELS[st]}</span>
                <span class="badge mono">${colTasks.length}</span>
              </div>
              ${colTasks
                .map((t) => {
                  const idx = TASK_STATUSES.indexOf(st);
                  const prevSt = idx > 0 ? TASK_STATUSES[idx - 1] : null;
                  const nextSt = idx < TASK_STATUSES.length - 1 ? TASK_STATUSES[idx + 1] : null;
                  const prioBadge =
                    t.priority === 'urgent'
                      ? 'badge-coral'
                      : t.priority === 'high'
                        ? 'badge-amber'
                        : '';
                  return `
                  <article class="kanban-card" draggable="true" data-task-id="${escapeHtml(t.id)}" id="task-card-${escapeHtml(t.id)}">
                    <div class="row-between">
                      <span class="badge ${prioBadge}">${escapeHtml(t.priority)}</span>
                      <span class="badge">${escapeHtml(t.service_tag)}</span>
                    </div>
                    <div class="kanban-card-title">${escapeHtml(t.title)}</div>
                    ${t.description_md ? `<div class="muted" style="font-size:0.8rem;">${escapeHtml(t.description_md.slice(0, 110))}</div>` : ''}
                    ${
                      t.blocked
                        ? `<div class="badge badge-coral" style="margin-top:6px;">Blocked${t.blocked_reason ? `: ${escapeHtml(t.blocked_reason.slice(0, 46))}` : ''}</div>`
                        : ''
                    }
                    <div class="kanban-card-footer">
                      <span>${(t.assignees || []).map((a) => escapeHtml(a.display_name.split(' ')[0])).join(', ') || 'Unassigned'} · ${t.estimate_h}h</span>
                      <span class="row-gap-sm">
                        ${prevSt ? `<button type="button" class="btn-icon" style="width:24px;height:24px;font-size:0.78rem;" title="Move to ${TASK_STATUS_LABELS[prevSt]}" data-move-task="${escapeHtml(t.id)}" data-move-to="${prevSt}" aria-label="Move ${escapeHtml(t.title)} to ${TASK_STATUS_LABELS[prevSt]}">&larr;</button>` : ''}
                        ${nextSt ? `<button type="button" class="btn-icon" style="width:24px;height:24px;font-size:0.78rem;" title="Move to ${TASK_STATUS_LABELS[nextSt]}" data-move-task="${escapeHtml(t.id)}" data-move-to="${nextSt}" aria-label="Move ${escapeHtml(t.title)} to ${TASK_STATUS_LABELS[nextSt]}">&rarr;</button>` : ''}
                      </span>
                    </div>
                  </article>
                `;
                })
                .join('')}
            </section>
          `;
        }).join('')}
      </div>
    `;

    container.querySelector('#wf-project-select')?.addEventListener('change', (e) => {
      activeProjectId = /** @type {HTMLSelectElement} */ (e.currentTarget).value;
      activeSprintId = 'all';
      loadBoard();
    });

    container.querySelector('#wf-sprint-select')?.addEventListener('change', (e) => {
      activeSprintId = /** @type {HTMLSelectElement} */ (e.currentTarget).value;
      loadBoard();
    });

    async function moveTask(taskId, toStatus) {
      try {
        const res = await apiFetch(`/tasks/${encodeURIComponent(taskId)}/move`, {
          method: 'POST',
          body: { toStatus },
        });
        if (toStatus === 'done') {
          showToast('Task completed & handover logged to stats!', 'success');
        } else if (res.handoverRecorded) {
          showToast(`Handover recorded -> ${TASK_STATUS_LABELS[toStatus]}`, 'success');
        }
        await loadBoard();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    container.querySelectorAll('[data-move-task]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const tid = btn.getAttribute('data-move-task');
        const to = btn.getAttribute('data-move-to');
        if (tid && to) moveTask(tid, to);
      });
    });

    // HTML5 Drag & Drop
    let draggedTaskId = null;
    container.querySelectorAll('.kanban-card').forEach((card) => {
      card.addEventListener('dragstart', () => {
        draggedTaskId = card.getAttribute('data-task-id');
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
      });
    });

    container.querySelectorAll('.kanban-col').forEach((col) => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      });
      col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const toStatus = col.getAttribute('data-col-status');
        if (draggedTaskId && toStatus) {
          moveTask(draggedTaskId, toStatus);
        }
      });
    });

    // New Task Modal
    container.querySelector('#new-task-btn')?.addEventListener('click', () => {
      const defaultDue = project.due_date || new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
      openModal(
        `Add Task · ${project.code}`,
        `
          <form id="create-task-form" class="form-grid">
            <div class="field">
              <label for="nt-title">Task Title</label>
              <input id="nt-title" name="title" type="text" required minlength="2" placeholder="e.g. Color grade Padma twilight B-roll" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="nt-status">Column</label>
                <select id="nt-status" name="status">
                  ${TASK_STATUSES.map((s) => `<option value="${s}" ${s === 'todo' ? 'selected' : ''}>${TASK_STATUS_LABELS[s]}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="nt-prio">Priority</label>
                <select id="nt-prio" name="priority">
                  <option value="low">Low</option>
                  <option value="medium" selected>Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="nt-tag">Discipline Tag</label>
                <input id="nt-tag" name="serviceTag" type="text" value="Videography" />
              </div>
              <div class="field">
                <label for="nt-est">Estimate (Hours)</label>
                <input id="nt-est" name="estimateH" type="number" step="0.5" min="0.5" value="4" />
              </div>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="nt-due">Due Date</label>
                <input id="nt-due" name="dueDate" type="date" value="${escapeHtml(defaultDue)}" />
              </div>
              <div class="field">
                <label for="nt-assignee">Assignee</label>
                <select id="nt-assignee" name="assigneeId">
                  ${(project.members || [])
                    .map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.display_name)}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
            <div class="field">
              <label for="nt-desc">Task Notes</label>
              <textarea id="nt-desc" name="descriptionMd" placeholder="Deliverables, aspect ratios, camera notes..."></textarea>
            </div>
            <button type="submit" id="nt-submit-btn" class="btn btn-primary btn-block">Create Sprint Task</button>
          </form>
        `,
        (modalEl, close) => {
          modalEl.querySelector('#create-task-form')?.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const fd = new FormData(/** @type {HTMLFormElement} */ (ev.currentTarget));
            const assigneeId = String(fd.get('assigneeId') || '');
            try {
              await apiFetch(`/projects/${encodeURIComponent(project.id)}/tasks`, {
                method: 'POST',
                body: {
                  title: String(fd.get('title') || ''),
                  status: String(fd.get('status') || 'todo'),
                  priority: String(fd.get('priority') || 'medium'),
                  serviceTag: String(fd.get('serviceTag') || 'Videography'),
                  estimateH: Number(fd.get('estimateH') || 4),
                  dueDate: String(fd.get('dueDate') || ''),
                  descriptionMd: String(fd.get('descriptionMd') || ''),
                  sprintId: project.sprints?.[0]?.id || null,
                  assigneeIds: assigneeId ? [assigneeId] : [],
                },
              });
              close();
              showToast('Task added to board', 'success');
              await loadBoard();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      );
    });

    container.querySelector('#new-project-btn')?.addEventListener('click', async () => {
      const staffRes = await apiFetch('/admin/staff');
      const emps = (staffRes.staff || []).filter((u) => u.role === 'employee');
      const due = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
      openModal(
        'Initialize Studio Project',
        `
          <form id="create-proj-form" class="form-grid">
            <div class="field">
              <label for="cp-name">Project Name</label>
              <input id="cp-name" name="name" type="text" required minlength="3" placeholder="e.g. Dhaka Folk Acoustic Series" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="cp-region">Market</label>
                <select id="cp-region" name="region">
                  <option value="GB">United Kingdom (GB)</option>
                  <option value="BD">Bangladesh (BD)</option>
                </select>
              </div>
              <div class="field">
                <label for="cp-val">Contract Value (GBP £)</label>
                <input id="cp-val" name="valueGbp" type="number" min="0" value="1800" />
              </div>
            </div>
            <div class="field">
              <label for="cp-due">Target Delivery Date</label>
              <input id="cp-due" name="dueDate" type="date" required value="${due}" />
            </div>
            <div class="field">
              <label for="cp-inst">Production Brief &amp; Instructions</label>
              <textarea id="cp-inst" name="instructionsMd" required placeholder="Key creative direction, deliverables, and technical specs..."></textarea>
            </div>
            <button type="submit" class="btn btn-primary btn-block">Create Project &amp; Initial Note</button>
          </form>
        `,
        (modalEl, close) => {
          modalEl.querySelector('#create-proj-form')?.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const fd = new FormData(/** @type {HTMLFormElement} */ (ev.currentTarget));
            try {
              const out = await apiFetch('/projects', {
                method: 'POST',
                body: {
                  name: String(fd.get('name') || ''),
                  region: String(fd.get('region') || 'GB'),
                  valueGbp: Number(fd.get('valueGbp') || 1500),
                  dueDate: String(fd.get('dueDate') || ''),
                  instructionsMd: String(fd.get('instructionsMd') || ''),
                  memberIds: emps.map((e) => e.id),
                },
              });
              close();
              showToast(`Project ${out.code} created`, 'success');
              navigate(`#/staff/workflow/${out.id}`);
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      );
    });
  }

  await loadBoard();
}

/**
 * 2. Project-Threaded Team Discussion (#/staff/discussion/:projectId)
 */
export async function renderDiscussionView(container, navigate, targetProjectId = '') {
  document.title = 'Team Discussion Thread — Kotha & Frame Staff';
  const projData = await apiFetch('/projects');
  const projects = projData.projects || [];
  if (!projects.length) {
    container.innerHTML = `<div class="panel"><p class="muted">No assigned projects.</p></div>`;
    return;
  }
  const project = projects.find((p) => p.id === targetProjectId) || projects[0];
  const [msgData, taskData] = await Promise.all([
    apiFetch(`/projects/${encodeURIComponent(project.id)}/messages`),
    apiFetch(`/projects/${encodeURIComponent(project.id)}/tasks`),
  ]);

  let messages = msgData.messages || [];
  const tasks = taskData.tasks || [];
  let onlineUsers = [{ id: store.user.id, display_name: store.user.display_name, role: store.user.role }];
  let wsStatus = 'connecting';
  let typingText = '';

  function renderFeed() {
    const feed = container.querySelector('#chat-feed');
    if (!feed) return;
    feed.innerHTML = messages
      .map(
        (m) => `
      <div class="chat-msg" data-msg-id="${escapeHtml(m.id)}">
        <div class="chat-msg-head">
          <span class="row-gap-sm">
            <strong>${escapeHtml(m.author_name)}</strong>
            ${m.author_login_id ? `<span class="badge mono">${escapeHtml(m.author_login_id)}</span>` : ''}
            ${m.task_title ? `<span class="badge badge-amber">Task: ${escapeHtml(m.task_title.slice(0, 34))}</span>` : ''}
          </span>
          <span class="muted mono" style="font-size:0.74rem;">${new Date(m.created_at).toLocaleString()}</span>
        </div>
        <div class="prose" style="font-size:0.92rem;">${renderSafeMarkdown(m.body_md)}</div>
        <div class="row-gap-sm" style="margin-top:8px;">
          ${['🔥', '👍', '🎬', '✅']
            .map((em) => {
              const cnt = m.reactions?.[em] || 0;
              return `<button type="button" class="chip" style="padding:2px 8px;font-size:0.76rem;" data-react-msg="${escapeHtml(m.id)}" data-emoji="${em}">${em} ${cnt || ''}</button>`;
            })
            .join('')}
        </div>
      </div>
    `
      )
      .join('');
    feed.scrollTop = feed.scrollHeight;

    feed.querySelectorAll('[data-react-msg]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const mid = btn.getAttribute('data-react-msg');
        const emoji = btn.getAttribute('data-emoji');
        try {
          const out = await apiFetch(`/messages/${encodeURIComponent(mid)}/react`, {
            method: 'POST',
            body: { emoji },
          });
          const target = messages.find((x) => x.id === mid);
          if (target) target.reactions = out.reactions;
          renderFeed();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  function renderPresence() {
    const el = container.querySelector('#chat-presence-box');
    if (!el) return;
    el.innerHTML = `
      <div class="row-between" style="margin-bottom:10px;">
        <strong>Live Room Status</strong>
        <span class="badge ${wsStatus === 'connected' ? 'badge-teal' : 'badge-amber'}">${escapeHtml(wsStatus)}</span>
      </div>
      <div class="muted" style="font-size:0.82rem;margin-bottom:8px;">Project isolation ensures discussions never mix across shoots. Tip: include words like <code>decided</code> or <code>approved</code> so Auto-Notes captures key decisions.</div>
      <div class="sidebar-section-label" style="margin-left:0;">In Thread Now</div>
      <div style="display:grid;gap:6px;">
        ${onlineUsers
          .map(
            (u) => `<div class="row-between" style="font-size:0.86rem;"><span>${escapeHtml(u.display_name)}</span><span class="badge">${escapeHtml(u.role)}</span></div>`
          )
          .join('')}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="eyebrow">Isolated Project Thread · Durable WebSocket Room</span>
        <h1>Discussion · ${escapeHtml(project.code)}</h1>
      </div>
      <div class="row-gap-sm">
        <select id="chat-project-switch" style="padding:7px 11px;border-radius:8px;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-strong);">
          ${projects
            .map(
              (p) => `<option value="${escapeHtml(p.id)}" ${p.id === project.id ? 'selected' : ''}>${escapeHtml(p.code)} — ${escapeHtml(p.name)}</option>`
            )
            .join('')}
        </select>
        <a href="#/staff/workflow/${encodeURIComponent(project.id)}" class="btn btn-secondary btn-sm">Kanban Board</a>
        <a href="#/staff/notes/${encodeURIComponent(project.id)}" class="btn btn-secondary btn-sm">Auto Note</a>
      </div>
    </div>

    <div class="chat-layout">
      <div class="chat-panel">
        <div id="chat-feed" class="chat-feed" aria-live="polite"></div>
        <div id="chat-typing" class="muted" style="padding:0 16px 4px;font-size:0.78rem;min-height:20px;"></div>
        <form id="chat-send-form" class="chat-composer">
          <select id="chat-task-link" aria-label="Link message to task" style="max-width:170px;padding:10px 8px;border-radius:8px;background:var(--bg-elevated);color:var(--text-primary);border:1px solid var(--border-strong);font-size:0.82rem;">
            <option value="">General Thread</option>
            ${tasks.map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.title.slice(0, 28))}</option>`).join('')}
          </select>
          <textarea id="chat-input" rows="1" required placeholder="Write project update, @mention teammate, or record a decision..."></textarea>
          <button type="submit" id="chat-send-btn" class="btn btn-primary">Send</button>
        </form>
      </div>
      <aside id="chat-presence-box" class="panel"></aside>
    </div>
  `;

  renderFeed();
  renderPresence();

  container.querySelector('#chat-project-switch')?.addEventListener('change', (e) => {
    const pid = /** @type {HTMLSelectElement} */ (e.currentTarget).value;
    navigate(`#/staff/discussion/${pid}`);
  });

  let ws = null;
  try {
    ws = await connectProjectChat(project.id, {
      onStatus(st) {
        wsStatus = st;
        renderPresence();
      },
      onEvent(ev) {
        if (ev.type === 'presence') {
          onlineUsers = ev.online || onlineUsers;
          renderPresence();
        } else if (ev.type === 'typing' && ev.user?.id !== store.user.id) {
          typingText = `${ev.user.display_name} is typing...`;
          const tEl = container.querySelector('#chat-typing');
          if (tEl) tEl.textContent = typingText;
          setTimeout(() => {
            if (tEl && tEl.textContent === typingText) tEl.textContent = '';
          }, 2200);
        } else if (ev.type === 'message' && ev.message) {
          if (!messages.some((m) => m.id === ev.message.id)) {
            messages.push(ev.message);
            renderFeed();
          }
        } else if (ev.type === 'reaction') {
          const m = messages.find((x) => x.id === ev.messageId);
          if (m) {
            m.reactions = ev.reactions;
            renderFeed();
          }
        }
      },
    });
  } catch {
    wsStatus = 'REST fallback';
    renderPresence();
  }

  const inputEl = /** @type {HTMLTextAreaElement | null} */ (container.querySelector('#chat-input'));
  inputEl?.addEventListener('input', () => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'typing' }));
    }
  });

  container.querySelector('#chat-send-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!inputEl) return;
    const body = inputEl.value.trim();
    if (!body) return;
    const taskId = /** @type {HTMLSelectElement} */ (container.querySelector('#chat-task-link'))?.value || null;
    inputEl.value = '';

    try {
      const res = await apiFetch(`/projects/${encodeURIComponent(project.id)}/messages`, {
        method: 'POST',
        body: { bodyMd: body, taskId },
      });
      if (!messages.some((m) => m.id === res.message.id)) {
        messages.push(res.message);
        renderFeed();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

/**
 * 3. Automatic Project Notes (#/staff/notes/:projectId)
 */
export async function renderNotesView(container, navigate, targetProjectId = '') {
  document.title = 'Automatic Project Brief & Progress Note — Kotha & Frame';
  const projData = await apiFetch('/projects');
  const projects = projData.projects || [];
  if (!projects.length) {
    container.innerHTML = `<div class="panel"><p class="muted">No assigned projects.</p></div>`;
    return;
  }
  const project = projects.find((p) => p.id === targetProjectId) || projects[0];
  const noteData = await apiFetch(`/projects/${encodeURIComponent(project.id)}/notes`);
  const history = noteData.history || [];
  let selectedNote = noteData.latest || history[0] || null;

  function paint() {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <span class="eyebrow">Automated Project Intelligence · Workers AI + Deterministic Fallback</span>
          <h1>Overall Project Note · ${escapeHtml(project.code)}</h1>
          <p class="muted" style="margin:0;">Synthesized automatically from project instructions, Kanban status transitions, and discussion decisions.</p>
        </div>
        <div class="row-gap-sm">
          <select id="notes-project-switch" style="padding:7px 11px;border-radius:8px;background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border-strong);">
            ${projects
              .map(
                (p) => `<option value="${escapeHtml(p.id)}" ${p.id === project.id ? 'selected' : ''}>${escapeHtml(p.code)} — ${escapeHtml(p.name)}</option>`
              )
              .join('')}
          </select>
          <button type="button" id="regen-note-btn" class="btn btn-primary btn-sm">Regenerate Note Now</button>
        </div>
      </div>

      ${
        history.length > 1
          ? `
        <div class="filter-bar" aria-label="Note version history">
          <span class="muted" style="font-size:0.82rem;">Version History:</span>
          ${history
            .map(
              (n) => `
            <button type="button" class="chip ${selectedNote?.id === n.id ? 'active' : ''}" data-note-ver="${escapeHtml(n.id)}">
              v${n.version} (${escapeHtml(n.generated_by)})
            </button>
          `
            )
            .join('')}
        </div>
      `
          : ''
      }

      ${
        selectedNote
          ? `
        <article class="panel prose">
          <div class="row-between" style="padding-bottom:12px;margin-bottom:12px;border-bottom:1px solid var(--border-subtle);">
            <span class="badge badge-teal">Version v${selectedNote.version} · Engine: ${escapeHtml(selectedNote.generated_by.toUpperCase())}</span>
            <span class="muted mono" style="font-size:0.78rem;">Generated ${new Date(selectedNote.created_at).toLocaleString()}</span>
          </div>
          ${renderSafeMarkdown(selectedNote.content_md)}
        </article>
      `
          : `<div class="panel"><p class="muted">No note generated yet. Click Regenerate Note Now.</p></div>`
      }
    `;

    container.querySelector('#notes-project-switch')?.addEventListener('change', (e) => {
      const pid = /** @type {HTMLSelectElement} */ (e.currentTarget).value;
      navigate(`#/staff/notes/${pid}`);
    });

    container.querySelectorAll('[data-note-ver]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-note-ver');
        selectedNote = history.find((x) => x.id === id) || selectedNote;
        paint();
      });
    });

    container.querySelector('#regen-note-btn')?.addEventListener('click', async () => {
      try {
        await apiFetch(`/projects/${encodeURIComponent(project.id)}/notes/regenerate`, {
          method: 'POST',
          body: {},
        });
        showToast('Project Note regenerated from latest board & chat activity!', 'success');
        await renderNotesView(container, navigate, project.id);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  paint();
}

/**
 * 4. Power BI-Style Employee Performance Stats (#/staff/stats)
 */
export async function renderEmployeeStatsView(container) {
  document.title = 'My Delivery & Handover Analytics — Kotha & Frame';
  let days = 30;

  async function load() {
    const data = await apiFetch(`/stats/me?days=${days}`);
    const st = data.stats;
    const cur = st.current;
    const prev = st.previous;
    const del = st.deltas;

    const deltaTag = (val, suffix = '%') => {
      const cls = val >= 0 ? 'delta-up' : 'delta-down';
      const arrow = val >= 0 ? '▲' : '▼';
      return `<span class="${cls}">${arrow} ${Math.abs(val)}${suffix} vs prev ${days}d</span>`;
    };

    container.innerHTML = `
      <div class="page-header">
        <div>
          <span class="eyebrow">Power BI–Style Personal Analytics · ${escapeHtml(data.employee.login_id || data.employee.role)}</span>
          <h1>My Production Stats</h1>
          <p class="muted" style="margin:0;">Handovers, weighted completion progress, cycle speed, and period-over-period comparison.</p>
        </div>
        <div class="row-gap-sm">
          <button type="button" class="chip ${days === 14 ? 'active' : ''}" data-days="14">14 Days</button>
          <button type="button" class="chip ${days === 30 ? 'active' : ''}" data-days="30">30 Days</button>
          <button type="button" class="chip ${days === 60 ? 'active' : ''}" data-days="60">60 Days</button>
          <button type="button" class="btn btn-secondary btn-sm" id="export-stats-csv">Export CSV</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-box">
          <div class="kpi-title">Tasks Handed Over</div>
          <div class="kpi-num">${cur.handedOver}</div>
          ${deltaTag(del.handedOverPct)}
        </div>
        <div class="kpi-box">
          <div class="kpi-title">Completed Tasks</div>
          <div class="kpi-num">${cur.completed}</div>
          ${deltaTag(del.completedPct)}
        </div>
        <div class="kpi-box">
          <div class="kpi-title">Weighted Progress</div>
          <div class="kpi-num">${cur.progressPct}%</div>
          <span class="muted" style="font-size:0.8rem;">${cur.openTasks} open (${cur.openHours}h active)</span>
        </div>
        <div class="kpi-box">
          <div class="kpi-title">On-Time Rate</div>
          <div class="kpi-num">${cur.onTimeRate}%</div>
          ${deltaTag(del.onTimePts, ' pts')}
        </div>
      </div>

      <div class="charts-row">
        <section class="panel">
          <h3>Current vs Previous ${days}-Day Window</h3>
          ${renderComparisonBarChart([
            { label: 'Assigned', current: cur.assigned, previous: prev.assigned },
            { label: 'Handovers', current: cur.handedOver, previous: prev.handedOver },
            { label: 'Completed', current: cur.completed, previous: prev.completed },
          ])}
        </section>
        <section class="panel">
          <h3>Weekly Delivery Velocity</h3>
          ${renderVelocityAreaChart(st.timeline || [])}
        </section>
      </div>

      <section class="panel">
        <h3>Workload Breakdown by Studio Discipline</h3>
        ${renderDonutChart(
          (st.byService || []).map((s) => ({ label: s.tag, value: Math.round(s.hours) || s.done + s.active })),
          'Hours'
        )}
      </section>
    `;

    container.querySelectorAll('[data-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        days = Number(btn.getAttribute('data-days') || 30);
        load();
      });
    });

    container.querySelector('#export-stats-csv')?.addEventListener('click', () => {
      const rows = [
        ['Metric', `Current_${days}d`, `Previous_${days}d`, 'Delta'],
        ['Assigned', cur.assigned, prev.assigned, `${del.assignedPct}%`],
        ['Handed_Over', cur.handedOver, prev.handedOver, `${del.handedOverPct}%`],
        ['Completed', cur.completed, prev.completed, `${del.completedPct}%`],
        ['On_Time_Rate', `${cur.onTimeRate}%`, `${prev.onTimeRate}%`, `${del.onTimePts}pts`],
      ];
      const csv = rows.map((r) => r.join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `employee-stats-${days}d.csv`;
      a.click();
    });
  }

  await load();
}

/**
 * 5. Head Admin — Automated Lead Inbox (#/staff/admin/leads)
 */
export async function renderHeadLeadsView(container, navigate) {
  document.title = 'Automated Lead Scoring Inbox — Head Admin';
  const data = await apiFetch('/admin/leads');
  const leads = data.leads || [];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="eyebrow">Automated Demand Matching &amp; Scoring Algorithm</span>
        <h1>Client Lead Inbox</h1>
        <p class="muted" style="margin:0;">Every company and creator brief is scored 0–100 on budget fit, market trend velocity, crew capacity, and client history.</p>
      </div>
    </div>

    <div style="display:grid;gap:16px;">
      ${leads
        .map((l) => {
          const scoreBadge =
            l.lead_label === 'hot'
              ? 'badge-coral'
              : l.lead_label === 'warm'
                ? 'badge-amber'
                : '';
          const b = l.score_breakdown || {};
          return `
          <article class="panel" id="lead-card-${escapeHtml(l.id)}">
            <div class="row-between">
              <div class="row-gap-sm">
                <span class="badge ${scoreBadge}">
                  ${l.lead_label === 'hot' ? '🔥 HOT' : l.lead_label.toUpperCase()} · ${l.lead_score}/100
                </span>
                <span class="badge">${l.client_type === 'company' ? `Company · ${escapeHtml(l.company_name || l.client_name)}` : `Individual · ${escapeHtml(l.client_name)}`}</span>
                <span class="badge mono">${escapeHtml(l.country || 'GB')}</span>
                <span class="badge ${l.status === 'accepted' ? 'badge-teal' : ''}">${escapeHtml(l.status.toUpperCase())}</span>
              </div>
              <strong class="mono" style="font-size:1.08rem;">
                ${l.currency === 'BDT' ? '৳' : '£'}${Intl.NumberFormat('en').format(l.budget)}
              </strong>
            </div>

            <h2 style="font-size:1.22rem;margin:10px 0 4px;">${escapeHtml(l.title)}</h2>
            <div class="muted" style="font-size:0.85rem;margin-bottom:8px;">
              Service: <strong>${escapeHtml(l.service_title)}</strong> ${l.plan_name ? `(${escapeHtml(l.plan_name)})` : ''} · Desired delivery: <strong>${escapeHtml(l.desired_date)}</strong> · Contact: ${escapeHtml(l.client_email)}
            </div>
            <p style="font-size:0.92rem;">${escapeHtml(l.details_md)}</p>

            <div class="row-gap-sm muted" style="font-size:0.76rem;margin:10px 0;">
              <span>Algorithm Breakdown:</span>
              <span class="badge">Budget ${b.budgetFit ?? 0}/30</span>
              <span class="badge">Type ${b.clientType ?? 0}/15</span>
              <span class="badge">Trend ${b.trendMatch ?? 0}/15</span>
              <span class="badge">Capacity ${b.timelineFeasibility ?? 0}/15</span>
              <span class="badge">Brief ${b.completeness ?? 0}/10</span>
              <span class="badge">History ${b.returningClient ?? 0}/10</span>
            </div>

            <div class="row-between" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border-subtle);">
              ${
                l.status === 'accepted' && l.project_id
                  ? `<a href="#/staff/workflow/${escapeHtml(l.project_id)}" class="btn btn-teal btn-sm">Open Created Project Board &rarr;</a>`
                  : `
                <div class="row-gap-sm">
                  <button type="button" class="btn btn-primary btn-sm" data-lead-act="accept" data-lead-id="${escapeHtml(l.id)}">Accept &amp; Auto-Create Project</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-lead-act="request_info" data-lead-id="${escapeHtml(l.id)}">Request Info</button>
                  <button type="button" class="btn btn-danger btn-sm" data-lead-act="decline" data-lead-id="${escapeHtml(l.id)}">Decline</button>
                </div>
              `
              }
            </div>
          </article>
        `;
        })
        .join('')}
    </div>
  `;

  container.querySelectorAll('[data-lead-act]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-lead-id');
      const action = btn.getAttribute('data-lead-act');
      const defaultNotes = {
        accept: 'Approved! Our production crew has initialized your sprint board and shooting schedule.',
        request_info: 'Could you confirm preferred filming dates and aspect-ratio deliverables?',
        decline: 'Thank you for reaching out — our studio calendar is full for that window.',
      };
      try {
        const res = await apiFetch(`/admin/leads/${encodeURIComponent(id)}/action`, {
          method: 'POST',
          body: {
            action,
            responseNote: defaultNotes[action],
          },
        });
        if (action === 'accept' && res.project_id) {
          showToast('Lead accepted — Project, Sprint, Kanban tasks & Auto-Note created!', 'success');
          navigate(`#/staff/workflow/${res.project_id}`);
        } else {
          showToast(`Lead marked as ${res.status}`, 'success');
          await renderHeadLeadsView(container, navigate);
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

/**
 * 6. Head Admin — Business Analytics & Team Comparison (#/staff/admin/analytics)
 */
export async function renderHeadAnalyticsView(container) {
  document.title = 'Executive Business & Team Analytics — Head Admin';
  const [analytics, teamData] = await Promise.all([
    apiFetch('/admin/analytics'),
    apiFetch('/admin/stats/team?days=30'),
  ]);
  const k = analytics.kpis;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="eyebrow">Executive Intelligence · Workflow Progress &amp; Revenue</span>
        <h1>Business &amp; Team Analytics</h1>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-title">Booked Studio Revenue</div>
        <div class="kpi-num">${formatMoney(k.bookedRevenueGbp, k.bookedRevenueBdt, 'GBP')}</div>
        <span class="muted" style="font-size:0.8rem;">${formatMoney(k.bookedRevenueGbp, k.bookedRevenueBdt, 'BDT')} equiv.</span>
      </div>
      <div class="kpi-box">
        <div class="kpi-title">Open Lead Pipeline</div>
        <div class="kpi-num">£${Intl.NumberFormat('en-GB').format(k.openPipelineGbp)}</div>
        <span class="muted" style="font-size:0.8rem;">${k.openLeadsCount} unreviewed requests</span>
      </div>
      <div class="kpi-box">
        <div class="kpi-title">Lead Conversion Rate</div>
        <div class="kpi-num">${k.conversionRatePct}%</div>
        <span class="delta-up">Requests &rarr; Active Projects</span>
      </div>
      <div class="kpi-box">
        <div class="kpi-title">Active Productions</div>
        <div class="kpi-num">${k.activeProjectsCount}</div>
        <span class="muted" style="font-size:0.8rem;">London &amp; Dhaka units</span>
      </div>
    </div>

    <div class="charts-row">
      <section class="panel">
        <h3>Client Demand: Company vs Individual</h3>
        ${renderDonutChart(
          [
            { label: 'Business / Brand', value: analytics.splits.clientTypes.company, color: '#F2A92C' },
            { label: 'Individual Creator', value: analytics.splits.clientTypes.individual, color: '#29B29F' },
          ],
          'Leads'
        )}
      </section>
      <section class="panel">
        <h3>Production Footprint: UK vs Bangladesh</h3>
        ${renderDonutChart(
          [
            { label: 'United Kingdom (GB)', value: analytics.splits.regions.GB, color: '#F2A92C' },
            { label: 'Bangladesh (BD)', value: analytics.splits.regions.BD, color: '#29B29F' },
          ],
          'Projects'
        )}
      </section>
    </div>

    <section class="panel" style="margin-bottom:22px;">
      <h3>Active Workflow Health Report</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Project</th>
              <th>Market</th>
              <th>Value</th>
              <th>Due Date</th>
              <th>Completion</th>
              <th>Blockers / Overdue</th>
            </tr>
          </thead>
          <tbody>
            ${(analytics.projectHealth || [])
              .map(
                (p) => `
              <tr>
                <td class="mono"><a href="#/staff/workflow/${escapeHtml(p.id)}">${escapeHtml(p.code)}</a></td>
                <td><strong>${escapeHtml(p.name)}</strong></td>
                <td>${escapeHtml(p.region)}</td>
                <td class="mono">£${Intl.NumberFormat('en-GB').format(p.value_gbp)}</td>
                <td>${escapeHtml(p.due_date)}</td>
                <td>
                  <div class="row-gap-sm">
                    <div style="width:90px;height:7px;background:var(--bg-subtle);border-radius:99px;overflow:hidden;">
                      <div style="height:100%;width:${p.progressPct}%;background:var(--accent-teal);"></div>
                    </div>
                    <span class="mono">${p.progressPct}%</span>
                  </div>
                </td>
                <td>
                  ${p.blockers ? `<span class="badge badge-coral">${p.blockers} Blocked</span>` : ''}
                  ${p.overdueTasks ? `<span class="badge badge-amber">${p.overdueTasks} Overdue</span>` : ''}
                  ${!p.blockers && !p.overdueTasks ? `<span class="badge badge-teal">On Track</span>` : ''}
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <h3>Crew Performance Comparison (Last 30 Days vs Previous 30 Days)</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Crew Member</th>
              <th>Login ID</th>
              <th>Handovers</th>
              <th>Completed</th>
              <th>Period Delta</th>
              <th>On-Time Rate</th>
              <th>Active Hours</th>
            </tr>
          </thead>
          <tbody>
            ${(teamData.team || [])
              .map(({ employee, stats }) => {
                const d = stats.deltas.handedOverPct;
                return `
                <tr>
                  <td><strong>${escapeHtml(employee.display_name)}</strong><div class="muted" style="font-size:0.78rem;">${escapeHtml(employee.job_title || '')}</div></td>
                  <td class="mono">${escapeHtml(employee.login_id)}</td>
                  <td class="mono">${stats.current.handedOver}</td>
                  <td class="mono">${stats.current.completed}</td>
                  <td><span class="${d >= 0 ? 'delta-up' : 'delta-down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}%</span></td>
                  <td class="mono">${stats.current.onTimeRate}%</td>
                  <td class="mono">${stats.current.openHours}h</td>
                </tr>
              `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

/**
 * 7. Head Admin — UK (GB) & Bangladesh (BD) Trend Intelligence (#/staff/admin/trends)
 */
export async function renderHeadTrendsView(container) {
  document.title = 'UK & Bangladesh Social Trend Intelligence — Head Admin';
  const data = await apiFetch('/admin/trends');

  function renderRegionColumn(code, label, items) {
    return `
      <section class="panel">
        <div class="row-between" style="margin-bottom:14px;">
          <h2 style="margin:0;font-size:1.28rem;">${escapeHtml(label)}</h2>
          <span class="badge mono">${code} · ${items.length} signals</span>
        </div>
        <div style="display:grid;gap:12px;">
          ${items
            .map(
              (t) => `
            <article style="padding:12px;border-radius:var(--radius-sm);background:var(--bg-elevated);border:1px solid var(--border-subtle);">
              <div class="row-between" style="margin-bottom:6px;">
                <span class="row-gap-sm">
                  <span class="badge badge-amber">Score ${t.trend_score}</span>
                  <span class="badge mono">${escapeHtml(t.source)} #${t.rank}</span>
                  ${
                    t.velocity > 0
                      ? `<span class="delta-up">▲ +${t.velocity}</span>`
                      : t.velocity < 0
                        ? `<span class="delta-down">▼ ${t.velocity}</span>`
                        : ''
                  }
                </span>
                <span class="muted mono" style="font-size:0.75rem;">${escapeHtml(t.metric_label)}</span>
              </div>
              <strong style="display:block;margin-bottom:4px;">${escapeHtml(t.title)}</strong>
              <div class="muted" style="font-size:0.83rem;margin-bottom:8px;">${escapeHtml(t.content_idea)}</div>
              <div class="row-between">
                <span class="badge badge-teal">Match: ${escapeHtml(t.recommended_service)}</span>
                <a href="${escapeHtml(t.url)}" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem;">Source &nearr;</a>
              </div>
            </article>
          `
            )
            .join('')}
        </div>
      </section>
    `;
  }

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="eyebrow">Automated Regional Trend Algorithm · Google Trends RSS &amp; YouTube Charts</span>
        <h1>UK &amp; Bangladesh Trend Intelligence</h1>
        <p class="muted" style="margin:0;">Side-by-side cultural velocity and ready-to-pitch campaign angles mapped directly to our 6 production studios.</p>
      </div>
      <button type="button" id="refresh-trends-btn" class="btn btn-primary btn-sm">Refresh Live Feeds</button>
    </div>

    <div class="charts-row" style="align-items:start;">
      ${renderRegionColumn('GB', 'United Kingdom (London & Diaspora)', data.GB || [])}
      ${renderRegionColumn('BD', 'Bangladesh (Dhaka & Nationwide)', data.BD || [])}
    </div>

    <section class="panel">
      <h2>Upcoming UK &amp; Bangladesh Cultural Production Calendar</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Date (MM-DD)</th>
              <th>Region</th>
              <th>Cultural Moment</th>
              <th>Recommended Studio</th>
              <th>Campaign Pitch Idea</th>
            </tr>
          </thead>
          <tbody>
            ${(data.culturalCalendar || [])
              .map(
                (c) => `
              <tr>
                <td class="mono">${escapeHtml(c.monthDay)}</td>
                <td><span class="badge mono">${escapeHtml(c.region)}</span></td>
                <td><strong>${escapeHtml(c.title)}</strong></td>
                <td><span class="badge badge-amber">${escapeHtml(c.recommendedService)}</span></td>
                <td class="muted">${escapeHtml(c.pitch)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  container.querySelector('#refresh-trends-btn')?.addEventListener('click', async () => {
    try {
      const out = await apiFetch('/admin/trends/refresh', { method: 'POST', body: {} });
      showToast(`Trend engine synced (${out.fetchedLive || 0} live remote updates, scores refreshed).`, 'success');
      await renderHeadTrendsView(container);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

/**
 * 8. Head Admin — Content & Staff Management (#/staff/admin/manage)
 */
export async function renderHeadManageView(container) {
  document.title = 'Manage Portfolio, Services & Staff — Head Admin';
  const [srvData, staffData] = await Promise.all([apiFetch('/services'), apiFetch('/admin/staff')]);
  const services = srvData.services || [];
  const staff = staffData.staff || [];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="eyebrow">Studio Operations</span>
        <h1>Content &amp; Crew Provisioning</h1>
      </div>
    </div>

    <div class="charts-row" style="align-items:start;">
      <section class="panel">
        <h2>Publish Portfolio Work ("Hyped" Showcase)</h2>
        <p class="muted" style="font-size:0.85rem;">Publishing automatically computes the initial Hype Score and notifies all clients following that service category.</p>
        <form id="pub-portfolio-form" class="form-grid">
          <div class="field">
            <label for="pw-title">Production Title</label>
            <input id="pw-title" name="title" type="text" required placeholder="e.g. Sylhet Monsoon Tea Film" />
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="pw-srv">Service Discipline</label>
              <select id="pw-srv" name="serviceId">
                ${services.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="pw-region">Region</label>
              <select id="pw-region" name="region">
                <option value="GB">United Kingdom (GB)</option>
                <option value="BD">Bangladesh (BD)</option>
              </select>
            </div>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="pw-client">Client Name</label>
              <input id="pw-client" name="clientName" type="text" required placeholder="Sreemangal Estates" />
            </div>
            <div class="field">
              <label for="pw-cover">Cover Artwork</label>
              <select id="pw-cover" name="coverUrl">
                <option value="./assets/videography.jpg">Videography Set</option>
                <option value="./assets/poem-recitation.jpg">Padma Poem Boat</option>
                <option value="./assets/animation-3d.jpg">Sculptural 3D Gold</option>
                <option value="./assets/animation-2d.jpg">Illustrated 2D Collage</option>
                <option value="./assets/cultural-event.jpg">Southbank Gala Stage</option>
                <option value="./assets/hero-showreel.jpg">Studio Spoken Word</option>
              </select>
            </div>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="pw-views">Initial Views</label>
              <input id="pw-views" name="views" type="number" min="0" value="185000" />
            </div>
            <div class="field">
              <label for="pw-shares">Shares</label>
              <input id="pw-shares" name="shares" type="number" min="0" value="9400" />
            </div>
          </div>
          <div class="field">
            <label for="pw-desc">Case Study Summary (Markdown)</label>
            <textarea id="pw-desc" name="descriptionMd" required placeholder="Shot details, creative hook, and campaign outcome..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary">Publish to Our Work &amp; Notify Followers</button>
        </form>
      </section>

      <section class="panel">
        <h2>Provision Staff Account (Company Login ID)</h2>
        <p class="muted" style="font-size:0.85rem;">Generates an official <code>EMP-XXXX</code> Login ID for Staff Portal access.</p>
        <form id="create-staff-form" class="form-grid">
          <div class="field">
            <label for="cs-name">Full Name</label>
            <input id="cs-name" name="displayName" type="text" required placeholder="Zara Hossain" />
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="cs-title">Studio Role / Title</label>
              <input id="cs-title" name="jobTitle" type="text" required placeholder="Motion Designer" />
            </div>
            <div class="field">
              <label for="cs-role">Access Level</label>
              <select id="cs-role" name="role">
                <option value="employee">Employee</option>
                ${store.user?.role === 'developer' ? `<option value="head">Head (Boss)</option>` : ''}
              </select>
            </div>
          </div>
          <div class="field">
            <label for="cs-email">Work Email</label>
            <input id="cs-email" name="email" type="email" required placeholder="zara@kothaframe.studio" />
          </div>
          <div class="field">
            <label for="cs-pw">Temporary Strong Password</label>
            <input id="cs-pw" name="password" type="password" required minlength="10" value="StudioStaff#2026" />
          </div>
          <button type="submit" class="btn btn-secondary">Issue Staff Login ID</button>
        </form>

        <div style="margin-top:20px;">
          <h3>Active Studio Roster</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Login ID</th><th>Name</th><th>Role</th><th>Status</th></tr></thead>
              <tbody>
                ${staff
                  .map(
                    (u) => `
                  <tr>
                    <td class="mono"><strong>${escapeHtml(u.login_id || '—')}</strong></td>
                    <td>${escapeHtml(u.display_name)}<div class="muted" style="font-size:0.75rem;">${escapeHtml(u.job_title || '')}</div></td>
                    <td><span class="badge">${escapeHtml(u.role)}</span></td>
                    <td><span class="badge ${u.status === 'active' ? 'badge-teal' : 'badge-coral'}">${escapeHtml(u.status)}</span></td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  `;

  container.querySelector('#pub-portfolio-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(/** @type {HTMLFormElement} */ (e.currentTarget));
    try {
      const out = await apiFetch('/admin/portfolio', {
        method: 'POST',
        body: {
          serviceId: String(fd.get('serviceId') || ''),
          title: String(fd.get('title') || ''),
          clientName: String(fd.get('clientName') || ''),
          region: String(fd.get('region') || 'GB'),
          coverUrl: String(fd.get('coverUrl') || '/assets/videography.jpg'),
          views: Number(fd.get('views') || 0),
          shares: Number(fd.get('shares') || 0),
          descriptionMd: String(fd.get('descriptionMd') || ''),
          featured: true,
          isPublicTeaser: true,
        },
      });
      showToast(`Published! Notified ${out.notifiedFollowers} category followers.`, 'success');
      /** @type {HTMLFormElement} */ (e.currentTarget).reset();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#create-staff-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(/** @type {HTMLFormElement} */ (e.currentTarget));
    try {
      const out = await apiFetch('/admin/staff', {
        method: 'POST',
        body: {
          displayName: String(fd.get('displayName') || ''),
          jobTitle: String(fd.get('jobTitle') || ''),
          role: String(fd.get('role') || 'employee'),
          email: String(fd.get('email') || ''),
          password: String(fd.get('password') || ''),
        },
      });
      showToast(`Created staff account with Login ID: ${out.login_id}`, 'success');
      await renderHeadManageView(container);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

/**
 * 9. Developer Super-Admin Maintenance Console (#/dev)
 */
export async function renderDeveloperConsoleView(container) {
  document.title = 'Developer Maintenance & Security Console (/dev) — Kotha & Frame';
  const [overview, errData, auditData, usersData] = await Promise.all([
    apiFetch('/dev/overview'),
    apiFetch('/dev/errors'),
    apiFetch('/dev/audit'),
    apiFetch('/dev/users'),
  ]);

  const h = overview.health;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="eyebrow">Developer Super-Admin Console · System Reliability &amp; Security</span>
        <h1>Maintenance, Telemetry &amp; Audit Console</h1>
        <p class="muted" style="margin:0;">Monitor edge health, Cloudflare D1 row usage, cron automation, grouped runtime errors, feature flags, and immutable security audit logs.</p>
      </div>
      <div class="row-gap-sm">
        <button type="button" id="run-all-crons-btn" class="btn btn-primary btn-sm">Run Scheduled Automations Now</button>
        <button type="button" id="sim-client-err-btn" class="btn btn-secondary btn-sm">Test Error Telemetry</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-title">Edge API Status</div>
        <div class="kpi-num" style="color:var(--status-done);">${escapeHtml(h.status.toUpperCase())}</div>
        <span class="muted mono" style="font-size:0.78rem;">Avg latency: ${h.avgLatencyMs} ms</span>
      </div>
      <div class="kpi-box">
        <div class="kpi-title">Requests Handled</div>
        <div class="kpi-num">${h.totalRequests}</div>
        <span class="muted" style="font-size:0.78rem;">5xx errors: ${h.apiErrors}</span>
      </div>
      <div class="kpi-box">
        <div class="kpi-title">D1 Database Rows</div>
        <div class="kpi-num">${h.d1TotalRows}</div>
        <span class="muted" style="font-size:0.78rem;">Free-tier usage: ~${h.d1FreeStorageQuotaPct}%</span>
      </div>
      <div class="kpi-box">
        <div class="kpi-title">Open Error Groups</div>
        <div class="kpi-num">${(errData.errors || []).filter((e) => !e.resolved).length}</div>
        <span class="muted" style="font-size:0.78rem;">Client + Worker boundary</span>
      </div>
    </div>

    <div class="charts-row" style="align-items:start;">
      <section class="panel">
        <h2>Live Feature Flags &amp; Maintenance Switch</h2>
        <div style="display:grid;gap:10px;">
          ${(overview.flags || [])
            .map(
              (f) => `
            <div class="row-between" style="padding:10px 12px;border-radius:var(--radius-sm);background:var(--bg-elevated);border:1px solid var(--border-subtle);">
              <div>
                <strong>${escapeHtml(f.label)}</strong> <span class="mono muted" style="font-size:0.75rem;">(${escapeHtml(f.key)})</span>
                <div class="muted" style="font-size:0.8rem;">${escapeHtml(f.description)}</div>
              </div>
              <button type="button" class="btn ${f.enabled ? 'btn-teal' : 'btn-secondary'} btn-sm" data-toggle-flag="${escapeHtml(f.key)}" data-flag-next="${!f.enabled}">
                ${f.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          `
            )
            .join('')}
        </div>
      </section>

      <section class="panel">
        <h2>Scheduled Cron Jobs</h2>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Job</th><th>Status</th><th>Duration</th><th>Last Run</th></tr></thead>
            <tbody>
              ${(overview.crons || [])
                .map(
                  (c) => `
                <tr>
                  <td class="mono"><strong>${escapeHtml(c.job_name)}</strong></td>
                  <td><span class="badge badge-teal">${escapeHtml(c.last_status)}</span></td>
                  <td class="mono">${c.duration_ms} ms</td>
                  <td class="muted mono" style="font-size:0.76rem;">${new Date(c.last_run_at).toLocaleString()}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <section class="panel" style="margin-bottom:22px;">
      <h2>Grouped Error Telemetry Log</h2>
      ${
        (errData.errors || []).length === 0
          ? `<p class="muted" style="margin:0;">Zero runtime errors recorded across client and server.</p>`
          : `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Source</th><th>Message</th><th>Route</th><th>Count</th><th>State</th><th>Action</th></tr></thead>
            <tbody>
              ${(errData.errors || [])
                .map(
                  (err) => `
                <tr>
                  <td><span class="badge">${escapeHtml(err.source)}</span></td>
                  <td><strong>${escapeHtml(err.message)}</strong></td>
                  <td class="mono muted">${escapeHtml(err.route || '—')}</td>
                  <td class="mono">${err.count}</td>
                  <td><span class="badge ${err.resolved ? 'badge-teal' : 'badge-coral'}">${err.resolved ? 'Resolved' : 'Open'}</span></td>
                  <td>
                    ${
                      err.resolved
                        ? '—'
                        : `<button type="button" class="btn btn-secondary btn-sm" data-resolve-err="${escapeHtml(err.id)}">Mark Fixed</button>`
                    }
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </section>

    <section class="panel" style="margin-bottom:22px;">
      <h2>Account &amp; Session Access Control</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>User</th><th>Email / Login ID</th><th>Role</th><th>Status</th><th>Security Action</th></tr></thead>
          <tbody>
            ${(usersData.users || [])
              .map(
                (u) => `
              <tr>
                <td><strong>${escapeHtml(u.display_name)}</strong></td>
                <td class="mono">${escapeHtml(u.login_id ? `${u.login_id} · ${u.email}` : u.email)}</td>
                <td><span class="badge">${escapeHtml(u.role)}</span></td>
                <td><span class="badge ${u.status === 'active' ? 'badge-teal' : 'badge-coral'}">${escapeHtml(u.status)}</span></td>
                <td>
                  ${
                    u.id === store.user.id
                      ? `<span class="muted" style="font-size:0.78rem;">Current session</span>`
                      : `
                    <button type="button" class="btn btn-secondary btn-sm" data-user-toggle="${escapeHtml(u.id)}" data-next-status="${u.status === 'active' ? 'disabled' : 'active'}">
                      ${u.status === 'active' ? 'Disable & Revoke JWT' : 'Re-Activate'}
                    </button>
                  `
                  }
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <h2>Immutable Security Audit Log (Latest Events)</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Timestamp</th><th>Actor</th><th>Role</th><th>Action</th><th>Target</th><th>IP Hash</th></tr></thead>
          <tbody>
            ${(auditData.logs || [])
              .slice(0, 25)
              .map(
                (a) => `
              <tr>
                <td class="mono muted" style="font-size:0.76rem;">${new Date(a.created_at).toLocaleString()}</td>
                <td>${escapeHtml(a.actor_name || a.actor_login_id || 'Anonymous')}</td>
                <td><span class="badge">${escapeHtml(a.actor_role || 'guest')}</span></td>
                <td class="mono">${escapeHtml(a.action)}</td>
                <td class="mono muted">${escapeHtml(a.target_type)}${a.target_id ? `:${escapeHtml(String(a.target_id).slice(0, 14))}` : ''}</td>
                <td class="mono muted">${escapeHtml(a.ip_hash || '')}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  container.querySelector('#run-all-crons-btn')?.addEventListener('click', async () => {
    try {
      const res = await apiFetch('/dev/cron/run', { method: 'POST', body: { jobType: 'all' } });
      showToast(`Cron suite completed in ${res.durationMs} ms`, 'success');
      await renderDeveloperConsoleView(container);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#sim-client-err-btn')?.addEventListener('click', async () => {
    await apiFetch('/telemetry/error', {
      method: 'POST',
      body: {
        message: 'Diagnostic test probe from Developer Console',
        route: '#/dev',
      },
    });
    showToast('Diagnostic telemetry probe logged', 'info');
    await renderDeveloperConsoleView(container);
  });

  container.querySelectorAll('[data-toggle-flag]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const key = btn.getAttribute('data-toggle-flag');
      const enabled = btn.getAttribute('data-flag-next') === 'true';
      try {
        await apiFetch(`/dev/flags/${encodeURIComponent(key)}`, {
          method: 'PATCH',
          body: { enabled },
        });
        if (key === 'maintenance_mode') {
          const banner = document.getElementById('maintenance-banner');
          if (banner) banner.hidden = !enabled;
        }
        showToast(`Flag "${key}" set to ${enabled}`, 'success');
        await renderDeveloperConsoleView(container);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('[data-resolve-err]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-resolve-err');
      await apiFetch(`/dev/errors/${encodeURIComponent(id)}/resolve`, { method: 'POST', body: {} });
      showToast('Error group marked resolved', 'success');
      await renderDeveloperConsoleView(container);
    });
  });

  container.querySelectorAll('[data-user-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const uid = btn.getAttribute('data-user-toggle');
      const status = btn.getAttribute('data-next-status');
      try {
        await apiFetch(`/dev/users/${encodeURIComponent(uid)}`, {
          method: 'PATCH',
          body: { status, revokeSessions: true },
        });
        showToast(`Account updated (${status})`, 'success');
        await renderDeveloperConsoleView(container);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

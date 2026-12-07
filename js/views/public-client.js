import {
  store,
  escapeHtml,
  formatMoney,
  setCurrency,
  setSession,
  apiFetch,
  showToast,
  openModal,
} from '../api.js';
import {
  evaluatePasswordStrength,
  renderSafeMarkdown,
} from '../shared/index.js';

/**
 * Entry Gate View (#/ or #/login or #/register):
 * Login (private) | Register (private) | Continue as Guest (public) + Staff Portal link.
 */
export async function renderGateView(container, initialTab = 'login', navigate) {
  document.title = 'Kotha & Frame — Studio Entry Gate (Login · Register · Guest)';
  let activeTab = initialTab;

  let teaserItems = [];
  try {
    const workData = await apiFetch('/work?sort=hype');
    teaserItems = (workData.items || []).slice(0, 3);
  } catch {
    teaserItems = [];
  }

  function paint() {
    container.innerHTML = `
      <section class="gate-grid" aria-labelledby="gate-heading">
        <div class="hero-stage">
          <span class="eyebrow">London · Dhaka Creative Production Studio</span>
          <h1 id="gate-heading">Cinema, Spoken Word &amp; Motion Crafted to Trend.</h1>
          <p class="hero-lead">
            Full-service social production house for commercial videography, atmospheric Bengali &amp; English poem recitation films, sculptural 3D/2D animation, editorial photography, and bilingual cultural event hosting.
          </p>

          <div class="showreel-frame">
            <img src="./assets/hero-showreel.jpg" alt="Kotha and Frame studio crew filming a spoken-word performance" fetchpriority="high" />
            <div class="showreel-caption">
              <div>
                <div class="mono" style="font-size:0.74rem;color:#F2A92C;">STUDIO REEL · 2026 SEASON</div>
                <strong style="font-size:1.02rem;">Midnight Microphone &amp; Padma Twilight Sessions</strong>
              </div>
              <a href="#/services" class="btn btn-secondary btn-sm" id="hero-explore-guest-btn">Explore as Guest &rarr;</a>
            </div>
          </div>

          <div class="metric-strip" aria-label="Studio highlights">
            <div>
              <div class="metric-value">4.2M+</div>
              <div class="metric-label">Organic Social Plays (UK &amp; BD)</div>
            </div>
            <div>
              <div class="metric-value">6 Studios</div>
              <div class="metric-label">Video · Poem · 2D · 3D · Photo · Live</div>
            </div>
            <div>
              <div class="metric-value">Automated</div>
              <div class="metric-label">Live Sprint Tracking &amp; Briefs</div>
            </div>
          </div>
        </div>

        <div class="auth-card" aria-label="Portal entry options">
          <div class="row-between" style="margin-bottom:12px;">
            <strong style="font-size:1.05rem;">Client &amp; Guest Access</strong>
            <a href="#/staff/login" class="badge badge-amber" id="go-staff-portal-link">Staff Portal &rarr;</a>
          </div>

          <div class="tab-bar" role="tablist" aria-label="Entry mode">
            <button type="button" role="tab" id="tab-login" class="tab-btn ${activeTab === 'login' ? 'active' : ''}" aria-selected="${activeTab === 'login'}">Login</button>
            <button type="button" role="tab" id="tab-register" class="tab-btn ${activeTab === 'register' ? 'active' : ''}" aria-selected="${activeTab === 'register'}">Register</button>
            <button type="button" role="tab" id="tab-guest" class="tab-btn ${activeTab === 'guest' ? 'active' : ''}" aria-selected="${activeTab === 'guest'}">Guest</button>
          </div>

          ${
            activeTab === 'login'
              ? `
            <form id="client-login-form" class="form-grid" novalidate>
              <div class="field">
                <label for="login-identifier">Client Email (or Login ID)</label>
                <input id="login-identifier" name="identifier" type="text" autocomplete="username" required placeholder="nadia@bricklanetea.co.uk" />
              </div>
              <div class="field">
                <label for="login-password">Password</label>
                <input id="login-password" name="password" type="password" autocomplete="current-password" required placeholder="••••••••••" />
              </div>
              <button type="submit" id="client-login-submit" class="btn btn-primary btn-block">Sign In to Studio</button>
            </form>
          `
              : activeTab === 'register'
                ? `
            <form id="client-register-form" class="form-grid">
              <div class="form-row-2">
                <div class="field">
                  <label for="reg-name">Your Name</label>
                  <input id="reg-name" name="displayName" type="text" required minlength="2" placeholder="Amina Chowdhury" />
                </div>
                <div class="field">
                  <label for="reg-type">Account Type</label>
                  <select id="reg-type" name="clientType">
                    <option value="individual">Individual Creator</option>
                    <option value="company">Business / Brand</option>
                  </select>
                </div>
              </div>
              <div class="form-row-2">
                <div class="field">
                  <label for="reg-company">Company / Channel (optional)</label>
                  <input id="reg-company" name="companyName" type="text" placeholder="Sylhet Craft House" />
                </div>
                <div class="field">
                  <label for="reg-country">Primary Market</label>
                  <select id="reg-country" name="country">
                    <option value="GB">United Kingdom (GBP £)</option>
                    <option value="BD">Bangladesh (BDT ৳)</option>
                    <option value="OTHER">International</option>
                  </select>
                </div>
              </div>
              <div class="field">
                <label for="reg-email">Email Address</label>
                <input id="reg-email" name="email" type="email" autocomplete="email" required placeholder="amina@example.co.uk" />
              </div>
              <div class="field">
                <label for="reg-password">Password (min 10 characters)</label>
                <input id="reg-password" name="password" type="password" autocomplete="new-password" required minlength="10" placeholder="Create a strong password" />
                <div class="pw-meter"><div id="pw-meter-bar" class="pw-meter-bar"></div></div>
                <small id="pw-meter-hint" class="muted">Use 10+ chars with upper/lowercase, numbers &amp; symbols.</small>
              </div>
              <button type="submit" id="client-register-submit" class="btn btn-primary btn-block">Create Client Account &amp; Unlock Plans</button>
            </form>
          `
                : `
            <div class="form-grid">
              <p class="muted" style="margin:0;">
                Browse our public <strong>Our Services</strong> catalog and top hyped showcase teasers without an account. Register anytime to unlock GBP/BDT plans, category following, and project booking.
              </p>
              <a href="#/services" id="continue-guest-btn" class="btn btn-primary btn-block">Enter Public Services Catalog &rarr;</a>
              <a href="#/work" id="guest-teaser-work-btn" class="btn btn-secondary btn-block">Preview Top 3 Hyped Works</a>
            </div>
          `
          }

          <details class="demo-drawer" id="quick-demo-drawer">
            <summary>Quick Demo Sign-In (Test All 4 Roles)</summary>
            <p class="muted" style="margin:6px 0;">One-click sign-in for reviewing every portal and RBAC role:</p>
            <div class="demo-chip-grid">
              <button type="button" class="chip" data-demo-id="nadia@bricklanetea.co.uk" data-demo-pw="ClientPass#2026" data-demo-portal="client">Client (UK Brand)</button>
              <button type="button" class="chip" data-demo-id="tanvir@dhakapoetry.com" data-demo-pw="ClientPass#2026" data-demo-portal="client">Client (BD Poet)</button>
              <button type="button" class="chip" data-demo-id="EMP-0001" data-demo-pw="StudioStaff#2026" data-demo-portal="staff">Employee (EMP-0001)</button>
              <button type="button" class="chip" data-demo-id="HEAD-0001" data-demo-pw="StudioHead#2026" data-demo-portal="staff">Head / Boss (HEAD-0001)</button>
              <button type="button" class="chip" data-demo-id="DEV-0001" data-demo-pw="StudioDev#2026" data-demo-portal="staff">Developer (DEV-0001)</button>
            </div>
          </details>
        </div>
      </section>

      ${
        teaserItems.length
          ? `
        <section style="margin-top:16px;" aria-labelledby="teaser-heading">
          <div class="row-between" style="margin-bottom:14px;">
            <div>
              <span class="eyebrow">Hyped First · Public Teaser</span>
              <h2 id="teaser-heading" style="margin:0;">Most Hyped Recent Productions</h2>
            </div>
            <a href="#/work" class="btn btn-ghost btn-sm">View Our Work &rarr;</a>
          </div>
          <div class="cards-grid">
            ${teaserItems
              .map(
                (w) => `
              <article class="media-card">
                <div class="media-thumb">
                  <img src="${escapeHtml(w.cover_url)}" alt="${escapeHtml(w.title)}" loading="lazy" />
                  <span class="hype-pill">🔥 Hype ${w.hype_badge}</span>
                  <span class="region-pill">${escapeHtml(w.region)}</span>
                </div>
                <div class="media-body">
                  <div class="media-meta">
                    <span>${escapeHtml(w.service_title)}</span>
                    <span>${escapeHtml(w.client_name)}</span>
                  </div>
                  <h3>${escapeHtml(w.title)}</h3>
                  <p class="muted" style="font-size:0.88rem;">${escapeHtml(w.metrics_note || '')}</p>
                </div>
              </article>
            `
              )
              .join('')}
          </div>
        </section>
      `
          : ''
      }
    `;

    container.querySelector('#tab-login')?.addEventListener('click', () => {
      activeTab = 'login';
      paint();
    });
    container.querySelector('#tab-register')?.addEventListener('click', () => {
      activeTab = 'register';
      paint();
    });
    container.querySelector('#tab-guest')?.addEventListener('click', () => {
      activeTab = 'guest';
      paint();
    });

    const pwInput = /** @type {HTMLInputElement | null} */ (container.querySelector('#reg-password'));
    if (pwInput) {
      pwInput.addEventListener('input', () => {
        const res = evaluatePasswordStrength(pwInput.value);
        const bar = container.querySelector('#pw-meter-bar');
        const hint = container.querySelector('#pw-meter-hint');
        if (bar) {
          bar.style.width = `${res.score * 25}%`;
          bar.style.background = res.valid ? 'var(--status-done)' : 'var(--accent-amber)';
        }
        if (hint) hint.textContent = res.reason;
      });
    }

    container.querySelector('#client-login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(/** @type {HTMLFormElement} */ (e.currentTarget));
      try {
        const res = await apiFetch('/auth/login', {
          method: 'POST',
          body: {
            identifier: String(fd.get('identifier') || ''),
            password: String(fd.get('password') || ''),
            portal: 'client',
          },
        });
        setSession(res.token, res.user);
        showToast(`Welcome back, ${res.user.display_name}`, 'success');
        if (res.user.role === 'client') navigate('#/services');
        else navigate('#/staff/workflow');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    container.querySelector('#client-register-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(/** @type {HTMLFormElement} */ (e.currentTarget));
      try {
        const country = String(fd.get('country') || 'GB');
        const res = await apiFetch('/auth/register', {
          method: 'POST',
          body: {
            displayName: String(fd.get('displayName') || ''),
            email: String(fd.get('email') || ''),
            password: String(fd.get('password') || ''),
            clientType: String(fd.get('clientType') || 'individual'),
            companyName: String(fd.get('companyName') || ''),
            country,
          },
        });
        setSession(res.token, res.user);
        if (country === 'BD') setCurrency('BDT');
        else setCurrency('GBP');
        showToast('Account created — service plans and booking unlocked!', 'success');
        navigate('#/services');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    container.querySelectorAll('[data-demo-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const identifier = btn.getAttribute('data-demo-id');
        const password = btn.getAttribute('data-demo-pw');
        const portal = btn.getAttribute('data-demo-portal') || 'client';
        try {
          const res = await apiFetch('/auth/login', {
            method: 'POST',
            body: { identifier, password, portal },
          });
          setSession(res.token, res.user);
          showToast(`Signed in as ${res.user.display_name} (${res.user.role})`, 'success');
          if (res.user.role === 'developer') navigate('#/dev');
          else if (res.user.role === 'head') navigate('#/staff/admin/leads');
          else if (res.user.role === 'employee') navigate('#/staff/workflow');
          else navigate('#/services');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  paint();
}

/**
 * Dedicated Staff Portal Login (#/staff/login) — Login ID (EMP-XXXX / HEAD-XXXX / DEV-XXXX) + Password.
 */
export function renderStaffLoginView(container, navigate) {
  document.title = 'Staff & Admin Portal Login — Kotha & Frame';
  container.innerHTML = `
    <section style="max-width:460px;margin:28px auto;" aria-labelledby="staff-login-heading">
      <div class="auth-card">
        <span class="eyebrow">Internal Operations &amp; Admin</span>
        <h1 id="staff-login-heading" style="font-size:1.7rem;">Staff Portal Sign In</h1>
        <p class="muted" style="font-size:0.9rem;">
          Sign in with your company-issued <strong>Login ID</strong> (Employee, Head Director, or Systems Developer). Staff accounts cannot self-register.
        </p>

        <form id="staff-login-form" class="form-grid" style="margin-top:16px;">
          <div class="field">
            <label for="staff-login-id">Company Login ID</label>
            <input id="staff-login-id" name="identifier" type="text" required placeholder="EMP-0001 · HEAD-0001 · DEV-0001" autocomplete="username" />
          </div>
          <div class="field">
            <label for="staff-password">Password</label>
            <input id="staff-password" name="password" type="password" required placeholder="••••••••••" autocomplete="current-password" />
          </div>
          <button type="submit" id="staff-login-submit" class="btn btn-primary btn-block">Authenticate Staff Token</button>
        </form>

        <div class="demo-drawer">
          <div class="muted" style="margin-bottom:8px;">Demo Staff Credentials:</div>
          <div class="demo-chip-grid">
            <button type="button" class="chip" data-fill-id="EMP-0001" data-fill-pw="StudioStaff#2026">Employee · EMP-0001</button>
            <button type="button" class="chip" data-fill-id="HEAD-0001" data-fill-pw="StudioHead#2026">Boss/Head · HEAD-0001</button>
            <button type="button" class="chip" data-fill-id="DEV-0001" data-fill-pw="StudioDev#2026">Developer · DEV-0001</button>
          </div>
        </div>

        <div style="margin-top:16px;text-align:center;font-size:0.85rem;">
          <a href="#/">← Back to Client &amp; Guest Gate</a>
        </div>
      </div>
    </section>
  `;

  container.querySelectorAll('[data-fill-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idEl = /** @type {HTMLInputElement} */ (container.querySelector('#staff-login-id'));
      const pwEl = /** @type {HTMLInputElement} */ (container.querySelector('#staff-password'));
      idEl.value = btn.getAttribute('data-fill-id') || '';
      pwEl.value = btn.getAttribute('data-fill-pw') || '';
    });
  });

  container.querySelector('#staff-login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(/** @type {HTMLFormElement} */ (e.currentTarget));
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: {
          identifier: String(fd.get('identifier') || ''),
          password: String(fd.get('password') || ''),
          portal: 'staff',
        },
      });
      setSession(res.token, res.user);
      showToast(`Authenticated as ${res.user.login_id || res.user.display_name}`, 'success');
      if (res.user.role === 'developer') navigate('#/dev');
      else if (res.user.role === 'head') navigate('#/staff/admin/leads');
      else navigate('#/staff/workflow');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

/**
 * Our Services Panel (#/services) — Public catalog for Guests; unlocks Plans, Follow & Booking for Registered users.
 */
export async function renderServicesView(container, navigate) {
  document.title = 'Our Services & Production Plans — Kotha & Frame';
  const data = await apiFetch('/services');
  const services = data.services || [];
  let selectedCategory = 'All';
  const categories = ['All', ...new Set(services.map((s) => s.category))];

  function openServiceRequestModal(service, preselectedPlanId = '') {
    if (!store.user) {
      navigate('#/register');
      return;
    }
    const plans = service.plans || [];
    const chosenPlan = plans.find((p) => p.id === preselectedPlanId) || plans[1] || plans[0];
    const defaultBudget =
      store.currency === 'BDT' ? chosenPlan?.price_bdt || 135000 : chosenPlan?.price_gbp || 890;
    const defaultDate = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);

    openModal(
      `Request Service · ${service.title}`,
      `
        <form id="service-request-form" class="form-grid">
          <div class="field">
            <label for="req-title">Project / Campaign Title</label>
            <input id="req-title" name="title" type="text" required minlength="4" placeholder="e.g. Winter Spoken-Word Brand Film" />
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="req-plan">Plan Tier</label>
              <select id="req-plan" name="planId">
                <option value="">Custom Scope</option>
                ${plans
                  .map(
                    (p) => `
                  <option value="${escapeHtml(p.id)}" ${p.id === (chosenPlan?.id || '') ? 'selected' : ''}>
                    ${escapeHtml(p.tier)} · ${escapeHtml(p.name)} (${formatMoney(p.price_gbp, p.price_bdt)})
                  </option>
                `
                  )
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="req-date">Target Delivery Date</label>
              <input id="req-date" name="desiredDate" type="date" required value="${defaultDate}" />
            </div>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="req-budget">Estimated Budget</label>
              <input id="req-budget" name="budget" type="number" required min="50" value="${defaultBudget}" />
            </div>
            <div class="field">
              <label for="req-currency">Currency</label>
              <select id="req-currency" name="currency">
                <option value="GBP" ${store.currency === 'GBP' ? 'selected' : ''}>GBP (£)</option>
                <option value="BDT" ${store.currency === 'BDT' ? 'selected' : ''}>BDT (৳)</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="req-details">Creative Brief, Locations &amp; Social Channels</label>
            <textarea id="req-details" name="detailsMd" required minlength="15" placeholder="Describe your creative goals, shoot city (London / Dhaka / remote), aspect ratios, and references..."></textarea>
          </div>
          <button type="submit" id="submit-service-request-btn" class="btn btn-primary btn-block">Submit Brief to Studio Producer</button>
        </form>
      `,
      (modalEl, close) => {
        modalEl.querySelector('#service-request-form')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(/** @type {HTMLFormElement} */ (e.currentTarget));
          try {
            const out = await apiFetch('/requests', {
              method: 'POST',
              body: {
                serviceId: service.id,
                planId: String(fd.get('planId') || '') || null,
                title: String(fd.get('title') || ''),
                budget: Number(fd.get('budget') || 0),
                currency: String(fd.get('currency') || 'GBP'),
                desiredDate: String(fd.get('desiredDate') || ''),
                detailsMd: String(fd.get('detailsMd') || ''),
              },
            });
            close();
            showToast(`Request received & prioritized (Score ${out.lead_score}/100)!`, 'success');
            navigate('#/app/requests');
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    );
  }

  function paint() {
    const filtered =
      selectedCategory === 'All'
        ? services
        : services.filter((s) => s.category === selectedCategory);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <span class="eyebrow">${store.user ? 'Registered Studio Catalog & Plans' : 'Public Guest Catalog'}</span>
          <h1>Our Services</h1>
          <p class="muted" style="margin:0;max-width:65ch;">
            ${
              store.user
                ? 'Compare transparent production tiers in GBP (£) or BDT (৳), follow categories you love, or submit a brief directly into our automated workflow.'
                : 'Viewing as Public Guest. Register or sign in to unlock service plans, pricing in GBP & BDT, and direct project booking.'
            }
          </p>
        </div>
        <div class="row-gap-sm">
          ${
            store.user
              ? `
            <div class="row-gap-sm" role="group" aria-label="Currency selector">
              <button type="button" class="chip ${store.currency === 'GBP' ? 'active' : ''}" id="cur-gbp-btn">GBP (£)</button>
              <button type="button" class="chip ${store.currency === 'BDT' ? 'active' : ''}" id="cur-bdt-btn">BDT (৳)</button>
            </div>
          `
              : `<a href="#/register" class="btn btn-primary" id="unlock-plans-cta">Register to Unlock Plans &amp; Pricing</a>`
          }
        </div>
      </div>

      <div class="filter-bar" role="toolbar" aria-label="Filter services by category">
        ${categories
          .map(
            (cat) => `
          <button type="button" class="chip ${selectedCategory === cat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>
        `
          )
          .join('')}
      </div>

      <div style="display:grid;gap:26px;">
        ${filtered
          .map((s) => {
            const isFollowed = store.followedServiceIds.includes(s.id);
            return `
            <article class="panel" id="service-card-${escapeHtml(s.slug)}">
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:22px;align-items:start;">
                <div class="media-thumb" style="border-radius:var(--radius-md);">
                  <img src="${escapeHtml(s.cover_url)}" alt="${escapeHtml(s.title)}" loading="lazy" />
                  <span class="region-pill">${escapeHtml(s.category)}</span>
                </div>
                <div>
                  <div class="row-between">
                    <h2 style="margin:0;">${escapeHtml(s.title)}</h2>
                    ${
                      store.user
                        ? `<button type="button" class="btn ${isFollowed ? 'btn-secondary' : 'btn-ghost'} btn-sm" data-follow-srv="${escapeHtml(s.id)}">
                            ${isFollowed ? '✓ Following Work' : '+ Follow Work'}
                          </button>`
                        : ''
                    }
                  </div>
                  <p style="color:var(--accent-amber);font-weight:600;margin:6px 0;">${escapeHtml(s.tagline)}</p>
                  <p class="muted">${escapeHtml(s.summary)}</p>
                  <div class="row-gap-sm" style="margin-top:10px;">
                    ${(s.deliverables_preview || [])
                      .map((d) => `<span class="badge">${escapeHtml(d)}</span>`)
                      .join('')}
                  </div>
                </div>
              </div>

              ${
                s.plansLocked
                  ? `
                <div style="margin-top:18px;padding:14px 16px;border-radius:var(--radius-sm);background:var(--bg-elevated);border:1px solid var(--border-subtle);" class="row-between">
                  <span class="muted">Production plans (Basic · Standard · Premium) &amp; instant booking are private to registered clients.</span>
                  <a href="#/register" class="btn btn-secondary btn-sm">Sign Up Free to View Plans &rarr;</a>
                </div>
              `
                  : `
                <div class="plans-strip">
                  ${(s.plans || [])
                    .map(
                      (p) => `
                    <div class="plan-box ${p.is_popular ? 'popular' : ''}">
                      <div class="row-between">
                        <span class="mono" style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(p.tier.toUpperCase())}</span>
                        ${p.is_popular ? `<span class="badge badge-amber">Most Booked</span>` : ''}
                      </div>
                      <strong style="margin-top:4px;">${escapeHtml(p.name)}</strong>
                      <div class="plan-price">${formatMoney(p.price_gbp, p.price_bdt)}</div>
                      <div class="muted" style="font-size:0.78rem;">Turnaround: ~${p.turnaround_days} days</div>
                      <ul class="plan-list">
                        ${(p.deliverables || []).map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
                      </ul>
                      ${
                        store.user?.role === 'client'
                          ? `<button type="button" class="btn ${p.is_popular ? 'btn-primary' : 'btn-secondary'} btn-sm" style="margin-top:auto;" data-book-srv="${escapeHtml(s.id)}" data-book-plan="${escapeHtml(p.id)}">Request ${escapeHtml(p.tier)}</button>`
                          : `<span class="muted" style="font-size:0.78rem;margin-top:auto;">Client booking tier</span>`
                      }
                    </div>
                  `
                    )
                    .join('')}
                </div>
              `
              }
            </article>
          `;
          })
          .join('')}
      </div>
    `;

    container.querySelector('#cur-gbp-btn')?.addEventListener('click', () => {
      setCurrency('GBP');
      paint();
    });
    container.querySelector('#cur-bdt-btn')?.addEventListener('click', () => {
      setCurrency('BDT');
      paint();
    });

    container.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCategory = btn.getAttribute('data-cat') || 'All';
        paint();
      });
    });

    container.querySelectorAll('[data-follow-srv]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sid = btn.getAttribute('data-follow-srv');
        const followed = store.followedServiceIds.includes(sid);
        try {
          const res = await apiFetch(`/follows/${encodeURIComponent(sid)}`, {
            method: followed ? 'DELETE' : 'POST',
          });
          store.followedServiceIds = res.followedServiceIds || [];
          showToast(
            followed ? 'Unfollowed category' : 'Following! You will be notified when new work drops.',
            'success'
          );
          paint();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-book-srv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.getAttribute('data-book-srv');
        const pid = btn.getAttribute('data-book-plan') || '';
        const srv = services.find((x) => x.id === sid);
        if (srv) openServiceRequestModal(srv, pid);
      });
    });
  }

  paint();
}

/**
 * Our Work Panel (#/work) — Portfolio sorted by Hype Score ("Hyped first") + Case Study modal.
 */
export async function renderWorkView(container) {
  document.title = 'Our Work (Hyped First) — Kotha & Frame';
  let sort = 'hype';
  let serviceSlug = '';

  const srvData = await apiFetch('/services');
  const services = srvData.services || [];

  async function loadAndPaint() {
    const q = new URLSearchParams({ sort });
    if (serviceSlug) q.set('service', serviceSlug);
    const data = await apiFetch(`/work?${q.toString()}`);
    const items = data.items || [];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <span class="eyebrow">Portfolio · Ranked by Real Engagement Velocity</span>
          <h1>Our Work</h1>
          <p class="muted" style="margin:0;">
            Automatically ranked by our studio <strong>Hype Score</strong> (views, likes, shares, comment depth &amp; recency decay) so breakout campaigns surface first.
          </p>
        </div>
        <div class="row-gap-sm">
          <button type="button" class="chip ${sort === 'hype' ? 'active' : ''}" id="sort-hype-btn">🔥 Most Hyped First</button>
          <button type="button" class="chip ${sort === 'new' ? 'active' : ''}" id="sort-new-btn">Newest Releases</button>
        </div>
      </div>

      ${
        data.isTeaserOnly
          ? `
        <div class="panel" style="margin-bottom:20px;border-color:var(--accent-amber);" role="region" aria-label="Guest preview notice">
          <div class="row-between">
            <div>
              <strong>Guest Teaser Mode (Showing Top ${items.length} of ${data.totalAvailable} Works)</strong>
              <p class="muted" style="margin:4px 0 0;font-size:0.88rem;">Sign in or register a free client account to unlock the complete case-study archive and follow categories.</p>
            </div>
            <a href="#/register" class="btn btn-primary btn-sm">Unlock Full Archive</a>
          </div>
        </div>
      `
          : ''
      }

      <div class="filter-bar">
        <button type="button" class="chip ${serviceSlug === '' ? 'active' : ''}" data-work-srv="">All Disciplines</button>
        ${services
          .map(
            (s) => `
          <button type="button" class="chip ${serviceSlug === s.slug ? 'active' : ''}" data-work-srv="${escapeHtml(s.slug)}">${escapeHtml(s.title)}</button>
        `
          )
          .join('')}
      </div>

      <div class="cards-grid">
        ${items
          .map(
            (w) => `
          <article class="media-card" data-open-work="${escapeHtml(w.id)}">
            <div class="media-thumb">
              <img src="${escapeHtml(w.cover_url)}" alt="${escapeHtml(w.title)}" loading="lazy" />
              <span class="hype-pill">🔥 Hype ${w.hype_badge}</span>
              <span class="region-pill">${w.region === 'BD' ? 'BD · Dhaka' : 'GB · London'}</span>
            </div>
            <div class="media-body">
              <div class="media-meta">
                <span>${escapeHtml(w.service_title)}</span>
                <span>${escapeHtml(w.client_name)}</span>
              </div>
              <h3>${escapeHtml(w.title)}</h3>
              <p class="muted" style="font-size:0.88rem;">${escapeHtml(w.metrics_note || '')}</p>
              <div class="media-actions">
                <span class="mono muted" style="font-size:0.76rem;">
                  ${Intl.NumberFormat('en', { notation: 'compact' }).format(w.views)} views ·
                  ${Intl.NumberFormat('en', { notation: 'compact' }).format(w.shares)} shares
                </span>
                <button type="button" class="btn btn-ghost btn-sm" data-case-btn="${escapeHtml(w.id)}">Case Study &rarr;</button>
              </div>
            </div>
          </article>
        `
          )
          .join('')}
      </div>
    `;

    container.querySelector('#sort-hype-btn')?.addEventListener('click', () => {
      sort = 'hype';
      loadAndPaint();
    });
    container.querySelector('#sort-new-btn')?.addEventListener('click', () => {
      sort = 'new';
      loadAndPaint();
    });
    container.querySelectorAll('[data-work-srv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        serviceSlug = btn.getAttribute('data-work-srv') || '';
        loadAndPaint();
      });
    });

    container.querySelectorAll('[data-case-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-case-btn');
        const item = items.find((x) => x.id === id);
        if (!item) return;
        openModal(
          item.title,
          `
            <div class="media-thumb" style="border-radius:var(--radius-sm);margin-bottom:16px;">
              <img src="${escapeHtml(item.cover_url)}" alt="${escapeHtml(item.title)}" />
              <span class="hype-pill">🔥 Hype ${item.hype_badge} (Raw ${Math.round(item.hype_score)})</span>
            </div>
            <div class="row-between" style="margin-bottom:12px;">
              <span class="badge badge-amber">${escapeHtml(item.service_title)}</span>
              <span class="muted">Client: <strong>${escapeHtml(item.client_name)}</strong> (${escapeHtml(item.region)})</span>
            </div>
            <div class="prose">${renderSafeMarkdown(item.description_md)}</div>
            <div class="kpi-grid" style="margin-top:16px;margin-bottom:0;">
              <div class="kpi-box"><div class="kpi-title">Views</div><div class="kpi-num">${Intl.NumberFormat('en').format(item.views)}</div></div>
              <div class="kpi-box"><div class="kpi-title">Likes</div><div class="kpi-num">${Intl.NumberFormat('en').format(item.likes)}</div></div>
              <div class="kpi-box"><div class="kpi-title">Shares</div><div class="kpi-num">${Intl.NumberFormat('en').format(item.shares)}</div></div>
            </div>
          `
        );
      });
    });
  }

  await loadAndPaint();
}

/**
 * Client My Requests & Active Project Tracker (#/app/requests)
 */
export async function renderClientRequestsView(container) {
  document.title = 'My Service Requests & Live Project Progress — Kotha & Frame';
  const data = await apiFetch('/requests/mine');
  const requests = data.requests || [];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="eyebrow">Client Workspace</span>
        <h1>My Requests &amp; Project Timeline</h1>
        <p class="muted" style="margin:0;">Track submitted production briefs and live studio completion progress once accepted.</p>
      </div>
      <a href="#/services" class="btn btn-primary">+ New Service Request</a>
    </div>

    ${
      requests.length === 0
        ? `<div class="panel"><p class="muted" style="margin:0;">You have not submitted a service request yet. Browse <a href="#/services">Our Services</a> to choose a plan.</p></div>`
        : `
      <div style="display:grid;gap:16px;">
        ${requests
          .map((r) => {
            const statusBadge =
              r.status === 'accepted'
                ? 'badge-teal'
                : r.status === 'declined'
                  ? 'badge-coral'
                  : 'badge-amber';
            return `
            <article class="panel">
              <div class="row-between">
                <div>
                  <span class="badge ${statusBadge}">${escapeHtml(r.status.replace('_', ' ').toUpperCase())}</span>
                  ${r.project_code ? `<span class="badge mono">${escapeHtml(r.project_code)}</span>` : ''}
                  <h2 style="margin:8px 0 4px;font-size:1.2rem;">${escapeHtml(r.title)}</h2>
                  <div class="muted" style="font-size:0.86rem;">
                    ${escapeHtml(r.service_title)} ${r.plan_name ? `· ${escapeHtml(r.plan_name)}` : ''} ·
                    Budget: <strong>${r.currency === 'BDT' ? '৳' : '£'}${Intl.NumberFormat('en').format(r.budget)}</strong> ·
                    Target date: ${escapeHtml(r.desired_date)}
                  </div>
                </div>
                ${
                  r.project_progress_pct !== null
                    ? `
                  <div style="min-width:190px;text-align:right;">
                    <div class="mono" style="font-size:0.82rem;color:var(--accent-teal);">Studio Progress: ${r.project_progress_pct}%</div>
                    <div style="height:8px;background:var(--bg-subtle);border-radius:99px;overflow:hidden;margin-top:6px;">
                      <div style="height:100%;width:${r.project_progress_pct}%;background:var(--accent-teal);"></div>
                    </div>
                  </div>
                `
                    : ''
                }
              </div>
              <p class="muted" style="margin:12px 0 0;font-size:0.9rem;">${escapeHtml(r.details_md)}</p>
              ${
                r.admin_response
                  ? `<div style="margin-top:12px;padding:10px 12px;border-radius:var(--radius-sm);background:var(--bg-elevated);font-size:0.87rem;">
                      <strong>Studio Producer Note:</strong> ${escapeHtml(r.admin_response)}
                    </div>`
                  : ''
              }
            </article>
          `;
          })
          .join('')}
      </div>
    `
    }
  `;
}

/**
 * Client Following Feed ("Our Work Follow" — #/app/following)
 */
export async function renderClientFollowingView(container) {
  document.title = 'Followed Work Feed — Kotha & Frame';
  const [srvData, feedData] = await Promise.all([apiFetch('/services'), apiFetch('/following/feed')]);
  const services = srvData.services || [];
  const items = feedData.items || [];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <span class="eyebrow">Our Work Follow</span>
        <h1>Followed Disciplines &amp; Drops</h1>
        <p class="muted" style="margin:0;">Toggle disciplines below to receive instant notifications whenever our studio publishes new work.</p>
      </div>
    </div>

    <div class="filter-bar">
      ${services
        .map((s) => {
          const on = store.followedServiceIds.includes(s.id);
          return `<button type="button" class="chip ${on ? 'active' : ''}" data-toggle-follow="${escapeHtml(s.id)}">${on ? '✓ ' : '+ '}${escapeHtml(s.title)}</button>`;
        })
        .join('')}
    </div>

    ${
      items.length === 0
        ? `<div class="panel"><p class="muted" style="margin:0;">Follow one or more service categories above to populate your custom showcase feed.</p></div>`
        : `
      <div class="cards-grid">
        ${items
          .map(
            (w) => `
          <article class="media-card">
            <div class="media-thumb">
              <img src="${escapeHtml(w.cover_url)}" alt="${escapeHtml(w.title)}" loading="lazy" />
              <span class="region-pill">${escapeHtml(w.service_title)}</span>
            </div>
            <div class="media-body">
              <h3>${escapeHtml(w.title)}</h3>
              <p class="muted" style="font-size:0.88rem;">${escapeHtml(w.metrics_note || '')}</p>
            </div>
          </article>
        `
          )
          .join('')}
      </div>
    `
    }
  `;

  container.querySelectorAll('[data-toggle-follow]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sid = btn.getAttribute('data-toggle-follow');
      const on = store.followedServiceIds.includes(sid);
      const res = await apiFetch(`/follows/${encodeURIComponent(sid)}`, {
        method: on ? 'DELETE' : 'POST',
      });
      store.followedServiceIds = res.followedServiceIds || [];
      await renderClientFollowingView(container);
    });
  });
}

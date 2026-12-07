/**
 * Hype Score calculation per Design Report Section 8.3:
 * hype = ((views/100 + 3*likes + 5*shares + 4*comments) / (ageDays + 2)^1.3) * 100 + 500 * featured
 */
export function computeRawHypeScore({
  views = 0,
  likes = 0,
  shares = 0,
  comments = 0,
  featured = false,
  publishedAt,
  nowMs = Date.now(),
}) {
  const pubMs = publishedAt ? new Date(publishedAt).getTime() : nowMs;
  const ageDays = Math.max(0, (nowMs - (Number.isFinite(pubMs) ? pubMs : nowMs)) / 86_400_000);
  const engagement = views / 100 + 3 * likes + 5 * shares + 4 * comments;
  const decay = Math.pow(ageDays + 2, 1.3);
  const featuredBoost = featured ? 500 : 0;
  const raw = (engagement / decay) * 100 + featuredBoost;
  return Math.round(raw * 100) / 100;
}

/**
 * Normalizes a list of portfolio items so each gets a 0-100 display Hype Badge score.
 * @param {Array<{id: string, hype_score: number}>} items
 */
export function normalizeHypeBadges(items) {
  if (!items.length) return new Map();
  const scores = items.map((i) => Number(i.hype_score) || 0);
  const max = Math.max(...scores, 1);
  const min = Math.min(...scores, 0);
  const span = Math.max(1, max - min);
  const sorted = [...scores].sort((a, b) => a - b);
  const out = new Map();
  for (const item of items) {
    const s = Number(item.hype_score) || 0;
    const rankIdx = sorted.findIndex((v) => v >= s);
    const percentile = items.length === 1 ? 95 : (rankIdx / (items.length - 1)) * 100;
    const linear = ((s - min) / span) * 100;
    const badge = Math.round(Math.min(99, Math.max(42, 0.55 * percentile + 0.45 * linear)));
    out.set(item.id, badge);
  }
  return out;
}

/**
 * Automated Lead Score (0-100) per Design Report Section 8.8.
 */
export function computeLeadScore({
  budget = 0,
  currency = 'GBP',
  planPriceGbp = 500,
  clientType = 'individual',
  serviceTrendRelevance = 0.7, // 0..1
  desiredDaysFromNow = 14,
  openTeamTasks = 8,
  detailsLength = 0,
  hasPlanSelected = false,
  isReturningClient = false,
  country = 'GB',
}) {
  // Normalize BDT to GBP roughly (1 GBP ~ 155 BDT)
  const budgetGbp = currency === 'BDT' ? budget / 155 : budget;
  const refPrice = Math.max(100, planPriceGbp || 500);
  const budgetRatio = budgetGbp / refPrice;
  const budgetPoints = Math.min(30, Math.max(4, Math.round(Math.min(1.25, budgetRatio) * 24)));

  const clientTypePoints = clientType === 'company' ? 15 : 8;
  const trendPoints = Math.round(Math.min(1, Math.max(0, serviceTrendRelevance)) * 15);

  // Timeline feasibility vs current workload
  const workloadPressure = Math.min(1, openTeamTasks / 25);
  const urgencyFactor = desiredDaysFromNow >= 14 ? 1 : desiredDaysFromNow >= 7 ? 0.75 : 0.45;
  const feasibilityPoints = Math.max(3, Math.round(15 * urgencyFactor * (1 - 0.35 * workloadPressure)));

  let completenessPoints = 0;
  if (detailsLength >= 120) completenessPoints += 6;
  else if (detailsLength >= 40) completenessPoints += 3;
  if (hasPlanSelected) completenessPoints += 2;
  if (budget > 0) completenessPoints += 2;
  completenessPoints = Math.min(10, completenessPoints);

  const returningPoints = isReturningClient ? 10 : 0;
  const countryUpper = String(country || '').toUpperCase();
  const countryPoints = countryUpper === 'GB' || countryUpper === 'UK' || countryUpper === 'BD' ? 5 : 3;

  const score = Math.min(
    100,
    budgetPoints +
      clientTypePoints +
      trendPoints +
      feasibilityPoints +
      completenessPoints +
      returningPoints +
      countryPoints
  );

  const label = score >= 70 ? 'hot' : score >= 40 ? 'warm' : 'cold';

  return {
    score,
    label,
    breakdown: {
      budgetFit: budgetPoints,
      clientType: clientTypePoints,
      trendMatch: trendPoints,
      timelineFeasibility: feasibilityPoints,
      completeness: completenessPoints,
      returningClient: returningPoints,
      regionPriority: countryPoints,
    },
  };
}

/**
 * Trend Score (0-100) per Design Report Section 8.10:
 * 0.5 * rankScore + 0.3 * velocity + 0.2 * serviceRelevance
 */
export function computeTrendScore({ rank = 1, maxRank = 25, previousRank = null, serviceRelevance = 0.7 }) {
  const clampedRank = Math.max(1, Math.min(maxRank, rank));
  const rankScore = ((maxRank - clampedRank + 1) / maxRank) * 100;
  let velocity = 55;
  if (previousRank !== null && previousRank !== undefined) {
    const delta = previousRank - clampedRank; // positive = climbed up
    velocity = Math.max(10, Math.min(100, 55 + delta * 9));
  }
  const relevance = Math.max(0, Math.min(1, serviceRelevance)) * 100;
  return Math.round(0.5 * rankScore + 0.3 * velocity + 0.2 * relevance);
}

/**
 * Fractional lexicographical index generator for Kanban ordering without shifting rows.
 * @param {string | null | undefined} before
 * @param {string | null | undefined} after
 */
export function betweenPositions(before, after) {
  const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const a = before || '';
  const b = after || '';
  let res = '';
  let i = 0;
  while (true) {
    const ca = i < a.length ? ALPHABET.indexOf(a[i]) : 0;
    const cb = i < b.length ? ALPHABET.indexOf(b[i]) : ALPHABET.length;
    const safeA = ca < 0 ? 0 : ca;
    const safeB = cb < 0 ? ALPHABET.length : cb;
    if (safeB - safeA > 1) {
      const mid = Math.floor((safeA + safeB) / 2);
      res += ALPHABET[mid];
      return res;
    }
    res += ALPHABET[safeA];
    i++;
    if (i > 32) {
      return `${a || 'M'}V`;
    }
  }
}

/**
 * Escapes all raw HTML characters, then converts a safe subset of Markdown to clean HTML.
 * Guaranteed XSS-safe: never passes raw HTML tags or javascript: URLs through.
 * @param {string} md
 */
export function renderSafeMarkdown(md) {
  if (!md || typeof md !== 'string') return '';
  const escaped = md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const lines = escaped.split(/\r?\n/);
  const html = [];
  let inList = false;

  const formatInline = (text) =>
    text
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/@([A-Za-z0-9_-]{2,24})/g, '<span class="mention">@$1</span>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
      continue;
    }
    if (line.startsWith('### ')) {
      if (inList) { html.push('</ul>'); inList = false; }
      html.push(`<h4>${formatInline(line.slice(4))}</h4>`);
    } else if (line.startsWith('## ')) {
      if (inList) { html.push('</ul>'); inList = false; }
      html.push(`<h3>${formatInline(line.slice(3))}</h3>`);
    } else if (line.startsWith('# ')) {
      if (inList) { html.push('</ul>'); inList = false; }
      html.push(`<h2>${formatInline(line.slice(2))}</h2>`);
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!inList) {
        html.push('<ul>');
        inList = true;
      }
      html.push(`<li>${formatInline(line.slice(2))}</li>`);
    } else {
      if (inList) { html.push('</ul>'); inList = false; }
      html.push(`<p>${formatInline(line)}</p>`);
    }
  }
  if (inList) html.push('</ul>');
  return html.join('\n');
}

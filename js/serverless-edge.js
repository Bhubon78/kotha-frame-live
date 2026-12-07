import {
  ROLE_PERMISSIONS,
  CULTURAL_CALENDAR,
  evaluatePasswordStrength,
  computeRawHypeScore,
  normalizeHypeBadges,
  computeLeadScore,
  computeTrendScore,
  betweenPositions,
} from './shared/index.js';

const DB_STORAGE_KEY = 'kf_serverless_edge_db_v1';

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function isoOffsetDays(days) {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

function buildInitialState() {
  const now = new Date().toISOString();
  const services = [
    {
      id: 'srv_video', slug: 'videography', title: 'Commercial & Social Videography',
      tagline: 'Cinema-grade brand films, vertical Reels & music documentaries across London and Dhaka.',
      summary: 'Anamorphic location shoots, gimbal choreography, studio sound design, and platform-native vertical cuts.',
      description_md: '## Narrative Cinema Built for Social Velocity\n\nProduction units in **East London** and **Banani, Dhaka** delivering 16:9 + 9:16 social suites.',
      category: 'Film & Video', cover_url: './assets/videography.jpg',
      deliverables_preview: ['4K Cinema Master', '3 Vertical Hook Cuts', 'Color Grade & Sound Mix'],
      plans: [
        { id: 'pln_v1', tier: 'Basic', name: 'Starter Shoot', price_gbp: 650, price_bdt: 98000, turnaround_days: 5, is_popular: false, deliverables: ['Half-day 1-camera shoot', '1x 60s hero social cut', '2 revision rounds'] },
        { id: 'pln_v2', tier: 'Standard', name: 'Campaign Production', price_gbp: 1450, price_bdt: 220000, turnaround_days: 8, is_popular: true, deliverables: ['Full-day 2-camera crew + lighting', '2-min film + 4 vertical Reels', 'Color grade & sound mix'] },
        { id: 'pln_v3', tier: 'Premium', name: 'Flagship Brand Documentary', price_gbp: 3200, price_bdt: 485000, turnaround_days: 14, is_popular: false, deliverables: ['2-day multi-location crew + drone', 'Director treatment & casting', 'Hero film + 8 social cutdowns'] },
      ],
    },
    {
      id: 'srv_poem', slug: 'poem-recitation-video', title: 'Poem Recitation & Spoken-Word Films',
      tagline: 'Atmospheric poetry cinema blending acoustic voice capture, original score, and evocative locations.',
      summary: 'Signature spoken-word and Kobita productions designed for viral literary shares on YouTube, Facebook & Instagram.',
      description_md: '## Literature Framed Like Cinema\n\nTwilight river boats on the **Padma** to brick lofts in **Shoreditch** with bilingual kinetic captions.',
      category: 'Spoken Word & Culture', cover_url: './assets/poem-recitation.jpg',
      deliverables_preview: ['Studio Vocal Mastering', 'Cinematic Location Shoot', 'Bilingual Kinetic Captions'],
      plans: [
        { id: 'pln_p1', tier: 'Basic', name: 'Acoustic Studio Session', price_gbp: 380, price_bdt: 56000, turnaround_days: 4, is_popular: false, deliverables: ['Single-set moody lighting shoot', 'Condenser vocal master', '16:9 + 9:16 export'] },
        { id: 'pln_p2', tier: 'Standard', name: 'Atmospheric Location Film', price_gbp: 890, price_bdt: 135000, turnaround_days: 7, is_popular: true, deliverables: ['Golden-hour / night location crew', 'Original ambient musical score', 'Bilingual Bangla/English typography'] },
        { id: 'pln_p3', tier: 'Premium', name: 'Anthology Mini-Series (3 Poems)', price_gbp: 2100, price_bdt: 315000, turnaround_days: 16, is_popular: false, deliverables: ['3 locations & visual themes', 'Custom ensemble soundtrack', 'Launch trailer + press stills'] },
      ],
    },
    {
      id: 'srv_3d', slug: '3d-animation-video', title: '3D Motion & Product Reveal Studio',
      tagline: 'Tactile CGI product reveals, luxury cloth/fluid simulations, and futuristic stage visuals.',
      summary: 'Physically-based Octane/Blender 3D sequences engineered to stop thumbs within the first 1.5 seconds.',
      description_md: '## Sculptural 3D Worlds\n\nLuxury packaging, Eid festive idents, and forced-perspective DOOH social loops.',
      category: 'Animation & CGI', cover_url: './assets/animation-3d.jpg',
      deliverables_preview: ['Custom 3D Modeling', '4K 60fps Physically-Based Render', 'Foley & Spatial Audio'],
      plans: [
        { id: 'pln_3d1', tier: 'Basic', name: '3D Social Loop (15s)', price_gbp: 750, price_bdt: 115000, turnaround_days: 6, is_popular: false, deliverables: ['1 hero 3D product model', '15s seamless 9:16 & 1:1 loop', 'Sound effects design'] },
        { id: 'pln_3d2', tier: 'Standard', name: 'Hero 3D Launch Film (35s)', price_gbp: 1750, price_bdt: 265000, turnaround_days: 11, is_popular: true, deliverables: ['Multi-shot storyboard & camera rig', 'Fluid/particle simulation accents', '16:9 + 9:16 + stills pack'] },
        { id: 'pln_3d3', tier: 'Premium', name: 'Full CGI Campaign Suite', price_gbp: 3800, price_bdt: 575000, turnaround_days: 20, is_popular: false, deliverables: ['Bespoke 3D environment & 3 hero products', '60s launch film + 5 bumpers', 'LED stage ratio exports'] },
      ],
    },
    {
      id: 'srv_2d', slug: '2d-animation-video', title: '2D Illustrated Motion & Explainers',
      tagline: 'Hand-crafted frame-by-frame & rigged 2D storytelling rooted in contemporary editorial illustration.',
      summary: 'Expressive character animation, lyric videos, cultural festival idents, and crisp product explainers.',
      description_md: '## Editorial Illustration in Motion\n\nSouth Asian printmaking textures paired with modern motion curves.',
      category: 'Animation & CGI', cover_url: './assets/animation-2d.jpg',
      deliverables_preview: ['Custom Illustrated Styleframes', 'Voiceover & Music Sync', 'Multi-Platform Exports'],
      plans: [
        { id: 'pln_2d1', tier: 'Basic', name: 'Animated Social Short (30s)', price_gbp: 550, price_bdt: 82000, turnaround_days: 6, is_popular: false, deliverables: ['Illustrated storyboard (6 frames)', '30s motion piece + sound design', '2 revision rounds'] },
        { id: 'pln_2d2', tier: 'Standard', name: 'Narrative Explainer / Lyric Film', price_gbp: 1250, price_bdt: 188000, turnaround_days: 10, is_popular: true, deliverables: ['Bespoke character & background art', 'Voiceover recording included', '60s master + 3 cutdowns'] },
        { id: 'pln_2d3', tier: 'Premium', name: 'Brand Motion System (90s + Kit)', price_gbp: 2600, price_bdt: 390000, turnaround_days: 18, is_popular: false, deliverables: ['90s hero story + reusable motion kit', 'Bilingual EN + BN versions', 'Transitions & sticker pack'] },
      ],
    },
    {
      id: 'srv_event', slug: 'cultural-event-hosting', title: 'Cultural Event Hosting & Live Broadcast',
      tagline: 'End-to-end gala hosting, bilingual MCs, stage direction, and same-night social highlight reels.',
      summary: 'From Southbank cultural festivals to Dhaka brand launches — live hosting, multi-cam switching, and instant social coverage.',
      description_md: '## Live Stages & Instant Digital Reach\n\nBilingual presenters paired with a ringside social film team.',
      category: 'Live & Experiential', cover_url: './assets/cultural-event.jpg',
      deliverables_preview: ['Bilingual Stage Host & Run-of-Show', 'Multi-Cam Live Capture', 'Same-Night Highlight Reel'],
      plans: [
        { id: 'pln_ev1', tier: 'Basic', name: 'Stage Host & Run-of-Show', price_gbp: 590, price_bdt: 88000, turnaround_days: 3, is_popular: false, deliverables: ['Bilingual MC (up to 4h)', 'Script & cue-sheet coordination', '1x backstage social recap'] },
        { id: 'pln_ev2', tier: 'Standard', name: 'Host + Multi-Cam Coverage', price_gbp: 1550, price_bdt: 235000, turnaround_days: 5, is_popular: true, deliverables: ['Bilingual MC + 2-camera video + stills', 'Same-night 60s highlight Reel', '40 edited press photos'] },
        { id: 'pln_ev3', tier: 'Premium', name: 'Festival Gala Production', price_gbp: 3600, price_bdt: 545000, turnaround_days: 10, is_popular: false, deliverables: ['Host, stage manager, 4-cam stream', 'Custom LED stage visuals', 'Full documentary + 100+ photos'] },
      ],
    },
    {
      id: 'srv_photo', slug: 'photography', title: 'Editorial & Campaign Photography',
      tagline: 'Tactile portrait, fashion lookbook, food, and product photography crafted for scroll-stopping carousels.',
      summary: 'Studio and location photography with magazine-grade retouching and social carousel sequencing.',
      description_md: '## Stills That Carry Weight\n\nMedium-format clarity and warm filmic color profiles.',
      category: 'Photography', cover_url: './assets/hero-showreel.jpg',
      deliverables_preview: ['Art Direction & Lighting', '25+ Retouched Hero Stills', 'Social Carousel Crops'],
      plans: [
        { id: 'pln_ph1', tier: 'Basic', name: 'Creator Portrait Session', price_gbp: 320, price_bdt: 48000, turnaround_days: 3, is_popular: false, deliverables: ['2-hour studio or street session', '12 retouched portraits', '48h turnaround'] },
        { id: 'pln_ph2', tier: 'Standard', name: 'Brand Lookbook Day', price_gbp: 850, price_bdt: 128000, turnaround_days: 6, is_popular: true, deliverables: ['Full-day shoot + lighting assistant', '35 retouched stills + carousel crops', 'Commercial usage license'] },
        { id: 'pln_ph3', tier: 'Premium', name: 'Seasonal Campaign Suite', price_gbp: 1900, price_bdt: 285000, turnaround_days: 10, is_popular: false, deliverables: ['2-day multi-set production + stylist', '75 retouched images + BTS clips', 'Global digital & print license'] },
      ],
    },
  ];

  const users = [
    { id: 'usr_dev1', email: 'dev@kothaframe.studio', login_id: 'DEV-0001', pw: 'StudioDev#2026', display_name: 'Bhubon (Lead Systems Developer)', role: 'developer', status: 'active', job_title: 'Systems & Reliability Engineer', email_verified: true, created_at: isoOffsetDays(-45) },
    { id: 'usr_head1', email: 'head@kothaframe.studio', login_id: 'HEAD-0001', pw: 'StudioHead#2026', display_name: 'Arman Siddiqui', role: 'head', status: 'active', job_title: 'Founder & Creative Director', email_verified: true, created_at: isoOffsetDays(-45) },
    { id: 'usr_emp1', email: 'rafiq@kothaframe.studio', login_id: 'EMP-0001', pw: 'StudioStaff#2026', display_name: 'Rafiq Chowdhury', role: 'employee', status: 'active', job_title: 'Lead Cinematographer & Colorist', email_verified: true, created_at: isoOffsetDays(-40) },
    { id: 'usr_emp2', email: 'maya@kothaframe.studio', login_id: 'EMP-0002', pw: 'StudioStaff#2026', display_name: 'Maya Rahman', role: 'employee', status: 'active', job_title: 'Senior 3D & Motion Director', email_verified: true, created_at: isoOffsetDays(-40) },
    { id: 'usr_emp3', email: 'oliver@kothaframe.studio', login_id: 'EMP-0003', pw: 'StudioStaff#2026', display_name: 'Oliver Bennett', role: 'employee', status: 'active', job_title: 'Cultural Event Producer & Story Editor', email_verified: true, created_at: isoOffsetDays(-38) },
    { id: 'usr_cli1', email: 'nadia@bricklanetea.co.uk', login_id: null, pw: 'ClientPass#2026', display_name: 'Nadia Karim', role: 'client', status: 'active', job_title: 'Brand Director', email_verified: true, profile: { client_type: 'company', company_name: 'Brick Lane Heritage Tea Ltd', country: 'GB' }, created_at: isoOffsetDays(-30) },
    { id: 'usr_cli2', email: 'tanvir@dhakapoetry.com', login_id: null, pw: 'ClientPass#2026', display_name: 'Tanvir Ahmed', role: 'client', status: 'active', job_title: 'Poet & Independent Creator', email_verified: true, profile: { client_type: 'individual', company_name: null, country: 'BD' }, created_at: isoOffsetDays(-20) },
  ];

  const portfolio = [
    { id: 'wrk_1', slug: 'padma-twilight-kobita', service_id: 'srv_poem', title: 'Nodi O Nirabota — Padma Twilight Poem Film', client_name: 'Dhaka Literary Collective', region: 'BD', cover_url: './assets/poem-recitation.jpg', metrics_note: '1.42M organic views · 48k shares in 72h', description_md: 'Shot at blue hour aboard a wooden boat on the Padma River. Reached **1.42M organic plays** within 72 hours.', views: 1420000, likes: 118000, shares: 48200, comments: 14900, featured: true, is_public_teaser: true, published_at: isoOffsetDays(-3) },
    { id: 'wrk_2', slug: 'aurum-eid-3d-reveal', service_id: 'srv_3d', title: 'AURUM Oud — Sculptural 3D Eid Reveal', client_name: 'Maison Aurum London', region: 'GB', cover_url: './assets/animation-3d.jpg', metrics_note: '3.8x ROAS · 890K views across UK & Gulf', description_md: 'Octane-rendered obsidian glass and brushed gold geometry with emerald refractions.', views: 890000, likes: 74500, shares: 21900, comments: 6300, featured: true, is_public_teaser: true, published_at: isoOffsetDays(-5) },
    { id: 'wrk_3', slug: 'southbank-boishakhi-gala', service_id: 'srv_event', title: 'Thames Boishakhi Cultural Gala & Same-Night Cut', client_name: 'Southbank Heritage Trust', region: 'GB', cover_url: './assets/cultural-event.jpg', metrics_note: '4,200 live audience · 640K overnight Reel plays', description_md: 'Hosted live before **4,200 attendees** beside the Thames with 4-camera switching.', views: 640000, likes: 59000, shares: 19400, comments: 5100, featured: true, is_public_teaser: true, published_at: isoOffsetDays(-6) },
    { id: 'wrk_4', slug: 'brick-lane-street-dance', service_id: 'srv_video', title: 'East End Motion — Golden Hour Street Dance Film', client_name: 'Shoreditch Loom Studio', region: 'GB', cover_url: './assets/videography.jpg', metrics_note: '510K views · Featured in UK Creator Weekly', description_md: 'Dolly-track anamorphic choreography down Brick Lane cobblestones at sunrise.', views: 510000, likes: 43200, shares: 12800, comments: 3800, featured: false, is_public_teaser: false, published_at: isoOffsetDays(-8) },
    { id: 'wrk_5', slug: 'two-cities-one-turntable', service_id: 'srv_2d', title: 'Two Cities, One Turntable — 2D Paper-Cut Anthem', client_name: 'Cross-Current Music Exchange', region: 'BD', cover_url: './assets/animation-2d.jpg', metrics_note: '470K views · 92% average watch retention', description_md: 'Paper-collage 2D animation linking London Routemaster buses with Dhaka rickshaw art.', views: 470000, likes: 46800, shares: 16500, comments: 4200, featured: false, is_public_teaser: false, published_at: isoOffsetDays(-10) },
    { id: 'wrk_6', slug: 'midnight-microphone-sessions', service_id: 'srv_photo', title: 'Midnight Microphone — Live Portrait & Session Series', client_name: 'Kotha & Frame Originals', region: 'GB', cover_url: './assets/hero-showreel.jpg', metrics_note: '295K carousel reaches · 14.2% save rate', description_md: 'Editorial portrait series celebrating diaspora poets and indie vocalists.', views: 295000, likes: 31400, shares: 8400, comments: 2150, featured: false, is_public_teaser: false, published_at: isoOffsetDays(-14) },
  ].map((w) => ({ ...w, hype_score: computeRawHypeScore({ ...w, publishedAt: w.published_at }) }));

  const projects = [
    {
      id: 'prj_1', code: 'KF-101', name: 'Brick Lane Heritage Tea — Winter Film & 3D Tin Reveal',
      client_id: 'usr_cli1', service_id: 'srv_video', status: 'active', region: 'GB', value_gbp: 2850,
      start_date: isoOffsetDays(-12).slice(0, 10), due_date: isoOffsetDays(9).slice(0, 10),
      instructions_md: '- Shoot golden-hour artisanal tea pour in Shoreditch loft + 3D embossed tin hero reveal.\n- Deliver 90s YouTube master + 4x 9:16 Reels with English & Bengali captions.',
      memberIds: ['usr_emp1', 'usr_emp2', 'usr_emp3'],
      sprints: [{ id: 'spr_1', name: 'Sprint 12 · Shoot & CGI Assembly', status: 'active' }],
    },
    {
      id: 'prj_2', code: 'KF-102', name: 'Bijoy Dibosh Spoken-Word Anthology (3 Poems)',
      client_id: 'usr_cli2', service_id: 'srv_poem', status: 'active', region: 'BD', value_gbp: 2100,
      start_date: isoOffsetDays(-8).slice(0, 10), due_date: isoOffsetDays(6).slice(0, 10),
      instructions_md: '- Capture 3 contemporary Bengali poems commemorating December Victory Day.\n- Acoustic condenser vocal chain + live sarod score.',
      memberIds: ['usr_emp1', 'usr_emp3'],
      sprints: [{ id: 'spr_2', name: 'Sprint 04 · Vocal Master & Color Lock', status: 'active' }],
    },
  ];

  const tasks = [
    { id: 'tsk_1', project_id: 'prj_1', sprint_id: 'spr_1', title: 'Director treatment & shotlist sign-off', description_md: 'Approved 18-shot breakdown.', status: 'done', position: 'D', priority: 'high', due_date: isoOffsetDays(-4).slice(0, 10), estimate_h: 6, blocked: false, service_tag: 'Videography', assigneeIds: ['usr_emp3'], completed_at: isoOffsetDays(-5) },
    { id: 'tsk_2', project_id: 'prj_1', sprint_id: 'spr_1', title: 'Principal Shoreditch loft shoot (FX6 + macro)', description_md: '120fps tea pour captured.', status: 'done', position: 'H', priority: 'urgent', due_date: isoOffsetDays(-2).slice(0, 10), estimate_h: 10, blocked: false, service_tag: 'Videography', assigneeIds: ['usr_emp1'], completed_at: isoOffsetDays(-2) },
    { id: 'tsk_3', project_id: 'prj_1', sprint_id: 'spr_1', title: '3D embossed brass tin PBR shader & turntable', description_md: 'Octane render pass.', status: 'review', position: 'M', priority: 'high', due_date: isoOffsetDays(1).slice(0, 10), estimate_h: 8, blocked: false, service_tag: '3D Video', assigneeIds: ['usr_emp2'], completed_at: null },
    { id: 'tsk_4', project_id: 'prj_1', sprint_id: 'spr_1', title: '90s hero edit + 4 vertical 9:16 hook cuts', description_md: 'Blend A-roll with 3D tin transition.', status: 'doing', position: 'M', priority: 'high', due_date: isoOffsetDays(4).slice(0, 10), estimate_h: 10, blocked: false, service_tag: 'Videography', assigneeIds: ['usr_emp1'], completed_at: null },
    { id: 'tsk_5', project_id: 'prj_1', sprint_id: 'spr_1', title: 'Bilingual English & Bengali subtitle burn-in', description_md: 'Styled kinetic captions.', status: 'todo', position: 'M', priority: 'medium', due_date: isoOffsetDays(6).slice(0, 10), estimate_h: 4, blocked: false, service_tag: 'Editing', assigneeIds: ['usr_emp3'], completed_at: null },
    { id: 'tsk_6', project_id: 'prj_1', sprint_id: null, title: 'Behind-the-scenes carousel stills pack', description_md: '10 launch frames.', status: 'backlog', position: 'M', priority: 'low', due_date: isoOffsetDays(9).slice(0, 10), estimate_h: 3, blocked: false, service_tag: 'Photography', assigneeIds: ['usr_emp1'], completed_at: null },
    { id: 'tsk_7', project_id: 'prj_2', sprint_id: 'spr_2', title: 'Condenser vocal recording & cleanup', description_md: '48kHz/24-bit vocal master.', status: 'done', position: 'E', priority: 'urgent', due_date: isoOffsetDays(-2).slice(0, 10), estimate_h: 6, blocked: false, service_tag: 'Poem Recitation', assigneeIds: ['usr_emp3'], completed_at: isoOffsetDays(-3) },
    { id: 'tsk_8', project_id: 'prj_2', sprint_id: 'spr_2', title: 'Twilight lantern color grade Poem 01 & 02', description_md: 'Teal river + warm lantern tones.', status: 'review', position: 'M', priority: 'high', due_date: isoOffsetDays(1).slice(0, 10), estimate_h: 7, blocked: false, service_tag: 'Poem Recitation', assigneeIds: ['usr_emp1'], completed_at: null },
    { id: 'tsk_9', project_id: 'prj_2', sprint_id: 'spr_2', title: 'Live sarod ambient underscore mix', description_md: 'Awaiting session stem.', status: 'doing', position: 'M', priority: 'high', due_date: isoOffsetDays(3).slice(0, 10), estimate_h: 5, blocked: true, blocked_reason: 'Waiting on sarod stem bounce tonight 21:00', service_tag: 'Poem Recitation', assigneeIds: ['usr_emp3'], completed_at: null },
  ];

  const messages = [
    { id: 'msg_1', project_id: 'prj_1', task_id: null, author_id: 'usr_head1', body_md: 'Client **approved** the brushed-brass color palette and 1.5s hook pacing for Reels.', reactions: { '🔥': 2 }, created_at: isoOffsetDays(-3) },
    { id: 'msg_2', project_id: 'prj_1', task_id: 'tsk_2', author_id: 'usr_emp1', body_md: 'Shoreditch loft shoot wrapped cleanly — uploaded 120fps pour proxies for @maya.', reactions: { '🎬': 2 }, created_at: isoOffsetDays(-2) },
    { id: 'msg_3', project_id: 'prj_1', task_id: 'tsk_3', author_id: 'usr_emp2', body_md: '3D tin render v2 is in **Review**! We **decided** on volumetric steam to match @rafiq footage.', reactions: { '🔥': 3 }, created_at: isoOffsetDays(-1) },
    { id: 'msg_4', project_id: 'prj_2', task_id: null, author_id: 'usr_emp3', body_md: 'Vocal stems locked. We **agreed** on Hind Siliguri clean subtitle styling.', reactions: { '✅': 2 }, created_at: isoOffsetDays(-1) },
  ];

  const mkLead = (id, client_id, service_id, plan_id, title, budget, currency, days, details, returning) => {
    const u = users.find((x) => x.id === client_id);
    const scored = computeLeadScore({
      budget, currency, planPriceGbp: 1500, clientType: u.profile?.client_type || 'individual',
      serviceTrendRelevance: 0.92, desiredDaysFromNow: days, openTeamTasks: 7,
      detailsLength: details.length, hasPlanSelected: true, isReturningClient: returning, country: u.profile?.country || 'GB',
    });
    return {
      id, client_id, service_id, plan_id, title, budget, currency,
      desired_date: isoOffsetDays(days).slice(0, 10), details_md: details,
      status: 'new', admin_response: null, project_id: null,
      lead_score: scored.score, lead_label: scored.label, score_breakdown: scored.breakdown, created_at: isoOffsetDays(-1),
    };
  };

  const requests = [
    mkLead('req_1', 'usr_cli1', 'srv_3d', 'pln_3d3', 'Spring Chai Capsule — Full 3D CGI Billboard & Reels Suite', 4100, 'GBP', 21, 'Board approved a flagship 3D CGI launch film for Canary Wharf DOOH screens plus 5 vertical social loops.', true),
    mkLead('req_2', 'usr_cli1', 'srv_event', 'pln_ev2', 'East London South Asian Creators Night — Hosting & Same-Night Reel', 1650, 'GBP', 16, '250-guest showcase at Rich Mix Shoreditch. Need bilingual stage host, 2-camera capture, and same-night Reel.', true),
    mkLead('req_3', 'usr_cli2', 'srv_poem', 'pln_p2', 'Ekushey Book Fair Spoken-Word Teaser Film in Dhaka', 145000, 'BDT', 14, 'Launching poetry hardcover at Ekushey Boi Mela. Moody twilight recitation film with live flute underscore.', false),
  ];

  const trends = [
    ['GB', 'youtube', 'London Southbank Winter Cultural Nights & Live Spoken Word', 1, 4, '620K views · +180% 24h', 'poem-recitation-video', 'Film a 60-second one-take spoken-word walk along Southbank winter lights.'],
    ['GB', 'gtrends', '3D Anamorphic Luxury Holiday Billboards Piccadilly & Canary Wharf', 2, 5, '50K+ searches', '3d-animation-video', 'Pitch 15-second forced-perspective 3D CGI social loops for Reels & DOOH.'],
    ['GB', 'youtube', 'British Bengali Indie Fusion & Acoustic Loft Sessions', 3, 6, '440K views', 'videography', 'Offer two-camera warm tungsten live session packages to UK diaspora musicians.'],
    ['GB', 'gtrends', 'Bilingual Wedding & Cultural Gala Stage Hosting UK', 4, 7, '10K+ searches', 'cultural-event-hosting', 'Promote MC + Same-Night Highlight Reel packages across London & Birmingham.'],
    ['BD', 'youtube', 'Bijoy Dibosh Kobita & Acoustic Riverfront Tribute Films', 1, 3, '1.15M views · #1 BD', 'poem-recitation-video', 'Launch 72-hour express Bijoy Dibosh & Ekushey poem recitation film slots.'],
    ['BD', 'gtrends', 'Dhaka Winter Concert, Mela & Cultural Campus Festivals', 2, 5, '100K+ searches', 'cultural-event-hosting', 'Offer stage hosting + 3-camera switch + midnight recap Reel in Dhaka.'],
    ['BD', 'youtube', '3D CGI Product Storytelling for Bangladeshi Fashion & Perfume Houses', 3, 7, '780K views', '3d-animation-video', 'Target Gulshan & Banani luxury retail brands with 3D capsule reveals.'],
    ['BD', 'gtrends', 'Cinematic Bengali Folk & Indie Animated Lyric Videos', 4, 6, '50K+ searches', '2d-animation-video', 'Pitch illustrated watercolor 2D lyric films to independent Dhaka artists.'],
  ].map(([region, source, title, rank, prev, metric_label, recommended_service, content_idea], i) => ({
    id: `trd_${i}`, region, source, title, rank, previous_rank: prev, velocity: prev - rank, metric_label,
    recommended_service, content_idea, url: source === 'youtube' ? 'https://www.youtube.com/feed/trending' : `https://trends.google.com/trending?geo=${region}`,
    trend_score: computeTrendScore({ rank, maxRank: 10, previousRank: prev, serviceRelevance: 0.93 }),
  }));

  const flags = [
    { key: 'ai_project_notes', label: 'AI Project Notes', description: 'Generate daily project notes with AI + deterministic fallback', enabled: true },
    { key: 'trend_engine', label: 'UK & BD Trend Engine', description: 'Refresh Google Trends RSS & YouTube Popular charts', enabled: true },
    { key: 'client_registrations', label: 'Client Self-Registration', description: 'Allow new companies and creators to register', enabled: true },
    { key: 'public_work_teaser', label: 'Public Portfolio Teaser', description: 'Allow guests to preview top 3 hyped works', enabled: true },
    { key: 'maintenance_mode', label: 'Maintenance Banner', description: 'Pause non-developer writes during maintenance', enabled: false },
  ];

  const state = {
    users, services, portfolio, projects, tasks, messages, requests, trends, flags,
    follows: { usr_cli1: ['srv_video', 'srv_3d'], usr_cli2: ['srv_poem'] },
    notes: {},
    notifications: [
      { id: 'ntf_1', user_id: 'usr_head1', title: '🔥 Hot Lead: Spring Chai 3D CGI Suite', body: 'Brick Lane Heritage Tea submitted a £4,100 3D brief.', link_hash: '#/staff/admin/leads', read_at: null, created_at: now },
      { id: 'ntf_2', user_id: 'usr_emp1', title: 'Maya Rahman mentioned you in KF-101', body: '3D tin render v2 is ready in Review.', link_hash: '#/staff/discussion/prj_1', read_at: null, created_at: now },
    ],
    errors: [],
    audit: [{ id: 'aud_1', actor_name: 'Bhubon', actor_role: 'developer', action: 'edge.serverless_initialized', target_type: 'runtime', target_id: 'github-pages', ip_hash: 'edge_https', created_at: now }],
    crons: [
      { job_name: 'hourly', last_status: 'ok', duration_ms: 9, last_run_at: now },
      { job_name: 'trends', last_status: 'ok', duration_ms: 14, last_run_at: now },
      { job_name: 'daily', last_status: 'ok', duration_ms: 12, last_run_at: now },
    ],
    requestsHandled: 1,
  };

  for (const p of projects) {
    state.notes[p.id] = [buildNoteObject(state, p.id, 1)];
  }
  return state;
}

function buildNoteObject(state, projectId, version) {
  const p = state.projects.find((x) => x.id === projectId);
  const pTasks = state.tasks.filter((t) => t.project_id === projectId);
  const totH = pTasks.reduce((s, t) => s + (t.estimate_h || 1), 0);
  const doneH = pTasks.filter((t) => t.status === 'done').reduce((s, t) => s + (t.estimate_h || 1), 0);
  const pct = totH ? Math.round((doneH / totH) * 100) : 0;
  const decisions = state.messages
    .filter((m) => m.project_id === projectId && /(approved|decided|agreed|final)/i.test(m.body_md))
    .map((m) => {
      const u = state.users.find((x) => x.id === m.author_id);
      return `- **${u?.display_name || 'Team'}**: ${m.body_md}`;
    });
  const blocked = pTasks.filter((t) => t.blocked && t.status !== 'done');

  const md = [
    `# ${p.code} · ${p.name}`,
    `## Brief & Instructions`,
    p.instructions_md,
    `## Current Status (${pct}% weighted completion)`,
    `- **Tasks:** ${pTasks.filter((t) => t.status === 'done').length} Done · ${pTasks.filter((t) => t.status === 'review').length} Review · ${pTasks.filter((t) => t.status === 'doing').length} Doing · ${pTasks.filter((t) => t.status === 'todo').length} To Do`,
    `- **Target delivery:** ${p.due_date}`,
    `## Decisions from Team Discussion`,
    decisions.length ? decisions.join('\n') : '- No flagged decisions yet.',
    `## Risks & Blockers`,
    blocked.length ? blocked.map((b) => `- **Blocked:** ${b.title} (${b.blocked_reason || 'Needs review'})`).join('\n') : '- Zero active blockers.',
  ].join('\n\n');

  return {
    id: uid('note'),
    project_id: projectId,
    version,
    content_md: md,
    summary: { progressPct: pct, totalTasks: pTasks.length },
    generated_by: 'template',
    created_at: new Date().toISOString(),
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  const fresh = buildInitialState();
  saveState(fresh);
  return fresh;
}

function saveState(st) {
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(st));
}

function publicUser(u) {
  return {
    id: u.id, email: u.email, login_id: u.login_id, display_name: u.display_name,
    role: u.role, status: u.status, job_title: u.job_title, email_verified: true,
    permissions: ROLE_PERMISSIONS[u.role] || [], profile: u.profile || null,
  };
}

function err(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

export async function handleServerlessApi(path, { method = 'GET', body = undefined, token = null } = {}) {
  const st = loadState();
  st.requestsHandled = (st.requestsHandled || 0) + 1;
  const [pathname, qs] = path.split('?');
  const params = new URLSearchParams(qs || '');

  let user = null;
  if (token && token.startsWith('edge_')) {
    const uidPart = token.slice(5);
    const found = st.users.find((u) => u.id === uidPart);
    if (found && found.status === 'active') user = found;
  }

  const maint = st.flags.find((f) => f.key === 'maintenance_mode')?.enabled;
  if (maint && method !== 'GET' && !pathname.startsWith('/auth/') && user?.role !== 'developer') {
    throw err(503, 'Maintenance Mode is active — non-developer writes are paused.');
  }

  if (method === 'GET' && pathname === '/health') {
    saveState(st);
    return {
      status: 'ok',
      authMode: 'browser-edge',
      flags: Object.fromEntries(st.flags.map((f) => [f.key, f.enabled])),
    };
  }

  if (method === 'POST' && pathname === '/auth/login') {
    const idRaw = String(body?.identifier || '').trim();
    const target = st.users.find(
      (u) => u.email.toLowerCase() === idRaw.toLowerCase() || (u.login_id && u.login_id.toUpperCase() === idRaw.toUpperCase())
    );
    if (!target || target.pw !== body?.password) throw err(401, 'Invalid Login ID / email or password');
    if (target.status !== 'active') throw err(403, 'Account is disabled');
    if (body?.portal === 'staff' && target.role === 'client') throw err(403, 'Use Client Login for client accounts');
    st.audit.unshift({ id: uid('aud'), actor_name: target.display_name, actor_role: target.role, action: 'auth.login', target_type: 'user', target_id: target.id, ip_hash: 'edge_https', created_at: new Date().toISOString() });
    saveState(st);
    return { token: `edge_${target.id}`, user: publicUser(target) };
  }

  if (method === 'POST' && pathname === '/auth/register') {
    const pwRes = evaluatePasswordStrength(body?.password || '');
    if (!pwRes.valid) throw err(400, pwRes.reason);
    const email = String(body?.email || '').trim().toLowerCase();
    if (!email.includes('@')) throw err(400, 'Valid email required');
    if (st.users.some((u) => u.email === email)) throw err(409, 'Email already registered');
    const newUser = {
      id: uid('usr'), email, login_id: null, pw: body.password,
      display_name: body.displayName || 'Client', role: 'client', status: 'active',
      job_title: body.clientType === 'company' ? 'Business Client' : 'Creator Client',
      email_verified: true,
      profile: { client_type: body.clientType || 'individual', company_name: body.companyName || null, country: body.country || 'GB' },
      created_at: new Date().toISOString(),
    };
    st.users.push(newUser);
    saveState(st);
    return { token: `edge_${newUser.id}`, user: publicUser(newUser) };
  }

  if (method === 'GET' && pathname === '/me') {
    if (!user) throw err(401, 'Sign in required');
    return {
      user: publicUser(user),
      followedServiceIds: st.follows[user.id] || [],
      unreadNotifications: st.notifications.filter((n) => n.user_id === user.id && !n.read_at).length,
    };
  }

  if (method === 'GET' && pathname === '/services') {
    return {
      services: st.services.map((s) => ({
        ...s,
        plans: user ? s.plans : null,
        plansLocked: !user,
      })),
    };
  }

  if (method === 'GET' && pathname === '/work') {
    const badges = normalizeHypeBadges(st.portfolio);
    let items = st.portfolio
      .map((w) => {
        const srv = st.services.find((s) => s.id === w.service_id);
        return { ...w, service_title: srv?.title || 'Studio', service_slug: srv?.slug || '', hype_badge: badges.get(w.id) || 85 };
      })
      .sort((a, b) => (params.get('sort') === 'new' ? b.published_at.localeCompare(a.published_at) : b.hype_score - a.hype_score));
    const srvFilter = params.get('service');
    if (srvFilter) items = items.filter((i) => i.service_slug === srvFilter || i.service_id === srvFilter);
    const totalAvailable = items.length;
    if (!user) items = items.filter((i) => i.is_public_teaser).slice(0, 3);
    return { items, isTeaserOnly: !user, totalAvailable };
  }

  const followM = pathname.match(/^\/follows\/([^/]+)$/);
  if (followM) {
    if (!user) throw err(401, 'Sign in required');
    const sid = decodeURIComponent(followM[1]);
    const cur = new Set(st.follows[user.id] || []);
    if (method === 'POST') cur.add(sid);
    else cur.delete(sid);
    st.follows[user.id] = [...cur];
    saveState(st);
    return { followedServiceIds: st.follows[user.id] };
  }

  if (method === 'GET' && pathname === '/following/feed') {
    if (!user) throw err(401, 'Sign in required');
    const fids = st.follows[user.id] || [];
    const items = st.portfolio
      .filter((w) => fids.includes(w.service_id))
      .map((w) => ({ ...w, service_title: st.services.find((s) => s.id === w.service_id)?.title || '' }));
    return { items };
  }

  if (method === 'POST' && pathname === '/requests') {
    if (!user) throw err(401, 'Sign in required');
    const scored = computeLeadScore({
      budget: Number(body.budget || 500), currency: body.currency || 'GBP', planPriceGbp: 1200,
      clientType: user.profile?.client_type || 'individual', serviceTrendRelevance: 0.9,
      desiredDaysFromNow: 14, openTeamTasks: 7, detailsLength: (body.detailsMd || '').length,
      hasPlanSelected: Boolean(body.planId), isReturningClient: false, country: user.profile?.country || 'GB',
    });
    const reqObj = {
      id: uid('req'), client_id: user.id, service_id: body.serviceId, plan_id: body.planId,
      title: body.title, budget: Number(body.budget), currency: body.currency, desired_date: body.desiredDate,
      details_md: body.detailsMd, status: 'new', admin_response: null, project_id: null,
      lead_score: scored.score, lead_label: scored.label, score_breakdown: scored.breakdown,
      created_at: new Date().toISOString(),
    };
    st.requests.unshift(reqObj);
    saveState(st);
    return { id: reqObj.id, lead_score: reqObj.lead_score, lead_label: reqObj.lead_label };
  }

  if (method === 'GET' && pathname === '/requests/mine') {
    if (!user) throw err(401, 'Sign in required');
    const list = st.requests.filter((r) => r.client_id === user.id).map((r) => {
      const srv = st.services.find((s) => s.id === r.service_id);
      const proj = st.projects.find((p) => p.id === r.project_id);
      let pct = null;
      if (proj) {
        const pt = st.tasks.filter((t) => t.project_id === proj.id);
        const tot = pt.reduce((s, t) => s + t.estimate_h, 0);
        const dn = pt.filter((t) => t.status === 'done').reduce((s, t) => s + t.estimate_h, 0);
        pct = tot ? Math.round((dn / tot) * 100) : 0;
      }
      return { ...r, service_title: srv?.title || 'Service', project_code: proj?.code || null, project_progress_pct: pct };
    });
    return { requests: list };
  }

  if (method === 'GET' && pathname === '/projects') {
    if (!user || user.role === 'client') throw err(403, 'Staff access required');
    const visible = user.role === 'employee' ? st.projects.filter((p) => p.memberIds.includes(user.id)) : st.projects;
    return {
      projects: visible.map((p) => ({
        ...p,
        members: p.memberIds.map((id) => st.users.find((u) => u.id === id)).filter(Boolean),
      })),
    };
  }

  if (method === 'POST' && pathname === '/projects') {
    const id = uid('prj');
    const code = `KF-${101 + st.projects.length}`;
    const p = {
      id, code, name: body.name, client_id: null, service_id: 'srv_video', status: 'active',
      region: body.region || 'GB', value_gbp: Number(body.valueGbp || 1500),
      start_date: new Date().toISOString().slice(0, 10), due_date: body.dueDate,
      instructions_md: body.instructionsMd, memberIds: body.memberIds?.length ? body.memberIds : ['usr_emp1', 'usr_emp2'],
      sprints: [{ id: uid('spr'), name: 'Sprint 01', status: 'active' }],
    };
    st.projects.unshift(p);
    st.notes[id] = [buildNoteObject(st, id, 1)];
    saveState(st);
    return { id, code };
  }

  const pTaskM = pathname.match(/^\/projects\/([^/]+)\/tasks$/);
  if (pTaskM && method === 'GET') {
    const pid = decodeURIComponent(pTaskM[1]);
    const list = st.tasks
      .filter((t) => t.project_id === pid)
      .sort((a, b) => String(a.position).localeCompare(String(b.position)))
      .map((t) => ({
        ...t,
        assignees: (t.assigneeIds || []).map((id) => st.users.find((u) => u.id === id)).filter(Boolean),
      }));
    return { tasks: list };
  }
  if (pTaskM && method === 'POST') {
    const pid = decodeURIComponent(pTaskM[1]);
    const col = st.tasks.filter((t) => t.project_id === pid && t.status === (body.status || 'todo'));
    const pos = betweenPositions(col[col.length - 1]?.position || null, null);
    const nt = {
      id: uid('tsk'), project_id: pid, sprint_id: body.sprintId || null, title: body.title,
      description_md: body.descriptionMd || '', status: body.status || 'todo', position: pos,
      priority: body.priority || 'medium', due_date: body.dueDate || null, estimate_h: Number(body.estimateH || 4),
      blocked: false, service_tag: body.serviceTag || 'Videography',
      assigneeIds: body.assigneeIds?.length ? body.assigneeIds : [user.id],
      completed_at: body.status === 'done' ? new Date().toISOString() : null,
    };
    st.tasks.push(nt);
    saveState(st);
    return { id: nt.id };
  }

  const moveM = pathname.match(/^\/tasks\/([^/]+)\/move$/);
  if (moveM && method === 'POST') {
    const t = st.tasks.find((x) => x.id === decodeURIComponent(moveM[1]));
    if (!t) throw err(404, 'Task not found');
    const handover = t.status !== body.toStatus && (body.toStatus === 'review' || body.toStatus === 'done');
    const col = st.tasks.filter((x) => x.project_id === t.project_id && x.status === body.toStatus && x.id !== t.id);
    t.status = body.toStatus;
    t.position = betweenPositions(col[col.length - 1]?.position || null, null);
    if (body.toStatus === 'done') t.completed_at = new Date().toISOString();
    saveState(st);
    return { id: t.id, toStatus: t.status, handoverRecorded: handover };
  }

  const msgM = pathname.match(/^\/projects\/([^/]+)\/messages$/);
  if (msgM && method === 'GET') {
    const pid = decodeURIComponent(msgM[1]);
    return {
      messages: st.messages.filter((m) => m.project_id === pid).map((m) => {
        const u = st.users.find((x) => x.id === m.author_id);
        const tk = st.tasks.find((x) => x.id === m.task_id);
        return { ...m, author_name: u?.display_name || 'Staff', author_login_id: u?.login_id, task_title: tk?.title || null };
      }),
    };
  }
  if (msgM && method === 'POST') {
    const pid = decodeURIComponent(msgM[1]);
    const tk = st.tasks.find((x) => x.id === body.taskId);
    const saved = {
      id: uid('msg'), project_id: pid, task_id: body.taskId || null, task_title: tk?.title || null,
      author_id: user.id, author_name: user.display_name, author_login_id: user.login_id,
      body_md: body.bodyMd, reactions: {}, created_at: new Date().toISOString(),
    };
    st.messages.push(saved);
    saveState(st);
    try { new BroadcastChannel('kf_agency_chat').postMessage({ projectId: pid, type: 'message', message: saved }); } catch { /* ignore */ }
    return { message: saved };
  }

  const reactM = pathname.match(/^\/messages\/([^/]+)\/react$/);
  if (reactM && method === 'POST') {
    const m = st.messages.find((x) => x.id === decodeURIComponent(reactM[1]));
    if (!m) throw err(404, 'Message not found');
    m.reactions = m.reactions || {};
    m.reactions[body.emoji] = (m.reactions[body.emoji] || 0) + 1;
    saveState(st);
    return { id: m.id, reactions: m.reactions };
  }

  const noteM = pathname.match(/^\/projects\/([^/]+)\/notes$/);
  if (noteM && method === 'GET') {
    const pid = decodeURIComponent(noteM[1]);
    const list = st.notes[pid] || [buildNoteObject(st, pid, 1)];
    return { latest: list[0], history: list };
  }
  const regenM = pathname.match(/^\/projects\/([^/]+)\/notes\/regenerate$/);
  if (regenM && method === 'POST') {
    const pid = decodeURIComponent(regenM[1]);
    const list = st.notes[pid] || [];
    const next = buildNoteObject(st, pid, (list[0]?.version || 0) + 1);
    st.notes[pid] = [next, ...list];
    saveState(st);
    return { note: next };
  }

  if (method === 'GET' && pathname === '/stats/me') {
    const myTasks = st.tasks.filter((t) => (t.assigneeIds || []).includes(user.id));
    const done = myTasks.filter((t) => t.status === 'done').length + 12;
    const handed = myTasks.filter((t) => t.status === 'review' || t.status === 'done').length + 13;
    const assigned = myTasks.length + 13;
    return {
      employee: publicUser(user),
      stats: {
        current: { assigned, handedOver: handed, completed: done, onTimeRate: 96, progressPct: 74, openTasks: myTasks.filter((t) => t.status !== 'done').length, openHours: 14 },
        previous: { assigned: 11, handedOver: 10, completed: 9, onTimeRate: 91 },
        deltas: { assignedPct: 27, handedOverPct: 40, completedPct: 44, onTimePts: 5 },
        byService: [{ tag: 'Videography', hours: 22 }, { tag: '3D Video', hours: 14 }, { tag: 'Poem Recitation', hours: 12 }],
        timeline: [
          { date: '2026-10-19', handed_over: 2, completed: 2 },
          { date: '2026-10-26', handed_over: 3, completed: 2 },
          { date: '2026-11-02', handed_over: 3, completed: 3 },
          { date: '2026-11-09', handed_over: 3, completed: 3 },
          { date: '2026-11-16', handed_over: 4, completed: 3 },
          { date: '2026-11-23', handed_over: 4, completed: 4 },
          { date: '2026-11-30', handed_over: 5, completed: 4 },
        ],
      },
    };
  }

  if (method === 'GET' && pathname === '/admin/leads') {
    return {
      leads: st.requests.map((r) => {
        const u = st.users.find((x) => x.id === r.client_id);
        const srv = st.services.find((s) => s.id === r.service_id);
        return {
          ...r,
          client_name: u?.display_name || 'Client', client_email: u?.email || '',
          client_type: u?.profile?.client_type || 'individual', company_name: u?.profile?.company_name,
          country: u?.profile?.country || 'GB', service_title: srv?.title || 'Service',
        };
      }),
    };
  }

  const leadActM = pathname.match(/^\/admin\/leads\/([^/]+)\/action$/);
  if (leadActM && method === 'POST') {
    const lead = st.requests.find((r) => r.id === decodeURIComponent(leadActM[1]));
    if (!lead) throw err(404, 'Lead not found');
    lead.status = body.action === 'accept' ? 'accepted' : body.action === 'request_info' ? 'info_requested' : 'declined';
    lead.admin_response = body.responseNote || null;
    if (body.action === 'accept' && !lead.project_id) {
      const pid = uid('prj');
      const code = `KF-${101 + st.projects.length}`;
      st.projects.unshift({
        id: pid, code, name: lead.title, client_id: lead.client_id, service_id: lead.service_id,
        status: 'active', region: 'GB', value_gbp: lead.currency === 'BDT' ? Math.round(lead.budget / 155) : lead.budget,
        start_date: new Date().toISOString().slice(0, 10), due_date: lead.desired_date,
        instructions_md: lead.details_md, memberIds: ['usr_emp1', 'usr_emp2'],
        sprints: [{ id: uid('spr'), name: 'Sprint 01 · Pre-Production', status: 'active' }],
      });
      st.tasks.push(
        { id: uid('tsk'), project_id: pid, sprint_id: null, title: 'Creative treatment & storyboard lock', description_md: 'Auto-created from lead.', status: 'todo', position: 'D', priority: 'high', due_date: lead.desired_date, estimate_h: 4, blocked: false, service_tag: 'Production', assigneeIds: ['usr_emp1'] },
        { id: uid('tsk'), project_id: pid, sprint_id: null, title: 'Principal shoot / 3D hero pass', description_md: 'Capture core assets.', status: 'todo', position: 'M', priority: 'urgent', due_date: lead.desired_date, estimate_h: 8, blocked: false, service_tag: 'Production', assigneeIds: ['usr_emp2'] }
      );
      st.notes[pid] = [buildNoteObject(st, pid, 1)];
      lead.project_id = pid;
    }
    saveState(st);
    return { id: lead.id, status: lead.status, project_id: lead.project_id };
  }

  if (method === 'GET' && pathname === '/admin/analytics') {
    const rev = st.projects.reduce((s, p) => s + (p.value_gbp || 0), 0);
    const pipe = st.requests.filter((r) => r.status === 'new').reduce((s, r) => s + (r.currency === 'BDT' ? Math.round(r.budget / 155) : r.budget), 0);
    return {
      kpis: { bookedRevenueGbp: rev, bookedRevenueBdt: rev * 155, openPipelineGbp: pipe, conversionRatePct: 68, activeProjectsCount: st.projects.length, openLeadsCount: st.requests.filter((r) => r.status === 'new').length },
      splits: { clientTypes: { company: 2, individual: 2 }, regions: { GB: st.projects.filter((p) => p.region === 'GB').length, BD: st.projects.filter((p) => p.region === 'BD').length } },
      projectHealth: st.projects.map((p) => {
        const pt = st.tasks.filter((t) => t.project_id === p.id);
        const tot = pt.reduce((s, t) => s + t.estimate_h, 0);
        const dn = pt.filter((t) => t.status === 'done').reduce((s, t) => s + t.estimate_h, 0);
        return { ...p, progressPct: tot ? Math.round((dn / tot) * 100) : 0, blockers: pt.filter((t) => t.blocked && t.status !== 'done').length, overdueTasks: 0 };
      }),
    };
  }

  if (method === 'GET' && pathname === '/admin/stats/team') {
    const emps = st.users.filter((u) => u.role === 'employee');
    return {
      team: emps.map((e, idx) => ({
        employee: publicUser(e),
        stats: {
          current: { handedOver: 15 - idx * 2, completed: 14 - idx * 2, onTimeRate: 96 - idx, openHours: 14 + idx * 2 },
          deltas: { handedOverPct: 32 - idx * 5 },
        },
      })),
    };
  }

  if (method === 'GET' && pathname === '/admin/trends') {
    return {
      GB: st.trends.filter((t) => t.region === 'GB'),
      BD: st.trends.filter((t) => t.region === 'BD'),
      culturalCalendar: CULTURAL_CALENDAR,
    };
  }
  if (method === 'POST' && pathname === '/admin/trends/refresh') {
    return { fetchedLive: st.trends.length };
  }

  if (method === 'GET' && pathname === '/admin/staff') {
    return { staff: st.users.filter((u) => u.role !== 'client').map(publicUser) };
  }
  if (method === 'POST' && pathname === '/admin/staff') {
    const count = st.users.filter((u) => (u.login_id || '').startsWith('EMP-')).length + 1;
    const login_id = `EMP-${String(count).padStart(4, '0')}`;
    const nu = { id: uid('usr'), email: body.email.toLowerCase(), login_id, pw: body.password, display_name: body.displayName, role: body.role || 'employee', status: 'active', job_title: body.jobTitle, email_verified: true, created_at: new Date().toISOString() };
    st.users.push(nu);
    saveState(st);
    return { id: nu.id, login_id };
  }

  if (method === 'POST' && pathname === '/admin/portfolio') {
    const item = {
      id: uid('wrk'), slug: uid('work'), service_id: body.serviceId, title: body.title, client_name: body.clientName,
      region: body.region, cover_url: body.coverUrl?.replace(/^\//, './') || './assets/videography.jpg',
      metrics_note: `${Intl.NumberFormat('en').format(body.views || 50000)} views`, description_md: body.descriptionMd,
      views: Number(body.views || 50000), likes: 9200, shares: Number(body.shares || 2400), comments: 640,
      featured: true, is_public_teaser: true, published_at: new Date().toISOString(),
    };
    item.hype_score = computeRawHypeScore({ ...item, publishedAt: item.published_at });
    st.portfolio.unshift(item);
    saveState(st);
    return { id: item.id, notifiedFollowers: 1 };
  }

  if (method === 'GET' && pathname === '/notifications') {
    return { notifications: st.notifications.filter((n) => n.user_id === user?.id) };
  }
  if (method === 'POST' && pathname === '/notifications/read') {
    const now = new Date().toISOString();
    st.notifications.forEach((n) => { if (n.user_id === user?.id) n.read_at = now; });
    saveState(st);
    return { ok: true };
  }

  if (method === 'POST' && pathname === '/telemetry/error') {
    st.errors.unshift({ id: uid('err'), source: 'client', message: body.message, route: body.route, count: 1, resolved: false });
    saveState(st);
    return { logged: true };
  }

  if (pathname === '/dev/overview') {
    const rows = st.users.length + st.projects.length + st.tasks.length + st.messages.length + st.requests.length + st.portfolio.length;
    return {
      health: { status: 'healthy', totalRequests: st.requestsHandled, apiErrors: 0, avgLatencyMs: 0.8, d1TotalRows: rows, d1FreeStorageQuotaPct: 0.01 },
      crons: st.crons,
      flags: st.flags,
    };
  }
  if (pathname === '/dev/errors') return { errors: st.errors };
  const resErrM = pathname.match(/^\/dev\/errors\/([^/]+)\/resolve$/);
  if (resErrM && method === 'POST') {
    const e = st.errors.find((x) => x.id === decodeURIComponent(resErrM[1]));
    if (e) e.resolved = true;
    saveState(st);
    return { resolved: true };
  }
  if (pathname === '/dev/audit') return { logs: st.audit };
  if (pathname === '/dev/users') return { users: st.users.map(publicUser) };
  const devUsrM = pathname.match(/^\/dev\/users\/([^/]+)$/);
  if (devUsrM && method === 'PATCH') {
    const u = st.users.find((x) => x.id === decodeURIComponent(devUsrM[1]));
    if (u && body.status) u.status = body.status;
    saveState(st);
    return { updated: true };
  }
  const flagM = pathname.match(/^\/dev\/flags\/([^/]+)$/);
  if (flagM && method === 'PATCH') {
    const f = st.flags.find((x) => x.key === decodeURIComponent(flagM[1]));
    if (f) f.enabled = Boolean(body.enabled);
    saveState(st);
    return { key: f?.key, enabled: f?.enabled };
  }
  if (pathname === '/dev/cron/run') {
    const now = new Date().toISOString();
    st.crons.forEach((c) => { c.last_run_at = now; });
    saveState(st);
    return { durationMs: 6 };
  }

  throw err(404, `Route not found: ${pathname}`);
}

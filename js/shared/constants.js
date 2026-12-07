export const ROLES = Object.freeze({
  GUEST: 'guest',
  CLIENT: 'client',
  EMPLOYEE: 'employee',
  HEAD: 'head',
  DEVELOPER: 'developer',
});

export const STAFF_ROLES = Object.freeze([ROLES.EMPLOYEE, ROLES.HEAD, ROLES.DEVELOPER]);
export const ADMIN_ROLES = Object.freeze([ROLES.HEAD, ROLES.DEVELOPER]);

export const ROLE_PERMISSIONS = Object.freeze({
  guest: ['services:read', 'work:teaser'],
  client: [
    'services:read',
    'plans:read',
    'work:read',
    'follows:write',
    'requests:create',
    'requests:read_own',
    'notifications:read_own',
  ],
  employee: [
    'services:read',
    'plans:read',
    'work:read',
    'projects:read_assigned',
    'tasks:write_assigned',
    'chat:project_member',
    'notes:project_member',
    'stats:read_own',
    'notifications:read_own',
  ],
  head: [
    'services:read',
    'services:write',
    'plans:read',
    'plans:write',
    'work:read',
    'work:write',
    'projects:read_all',
    'projects:write',
    'tasks:write_all',
    'chat:all',
    'notes:all',
    'stats:read_own',
    'stats:read_team',
    'leads:manage',
    'analytics:read',
    'trends:read',
    'staff:manage',
    'notifications:read_own',
  ],
  developer: [
    '*',
    'dev:health',
    'dev:errors',
    'dev:audit',
    'dev:users',
    'dev:flags',
  ],
});

export const TASK_STATUSES = Object.freeze(['backlog', 'todo', 'doing', 'review', 'done']);

export const TASK_STATUS_LABELS = Object.freeze({
  backlog: 'Backlog',
  todo: 'To Do',
  doing: 'Doing',
  review: 'Review',
  done: 'Done',
});

export const TASK_PRIORITIES = Object.freeze(['low', 'medium', 'high', 'urgent']);

export const CLIENT_TYPES = Object.freeze(['individual', 'company']);

export const REGIONS = Object.freeze(['GB', 'BD']);

export const CULTURAL_CALENDAR = Object.freeze([
  { id: 'cal-1', region: 'BD', title: 'Ekushey February (International Mother Language Day)', monthDay: '02-21', category: 'poetry/culture', recommendedService: 'poem-recitation-video', pitch: 'Multilingual spoken-word tribute reel & acoustic live stage capture.' },
  { id: 'cal-2', region: 'BD', title: 'Independence Day Bangladesh', monthDay: '03-26', category: 'festival/event', recommendedService: 'videography', pitch: 'Brand documentary mini-film highlighting local artisans and youth voices.' },
  { id: 'cal-3', region: 'BD', title: 'Pohela Boishakh (Bengali New Year 1434)', monthDay: '04-14', category: 'festival/event', recommendedService: '2d-animation-video', pitch: 'Hand-crafted 2D Mangal Shobhajatra motion identity & vertical social kit.' },
  { id: 'cal-4', region: 'GB', title: 'Boishakhi Mela & Brick Lane Spring Showcase', monthDay: '05-10', category: 'festival/event', recommendedService: 'cultural-event-hosting', pitch: 'Full stage hosting, multi-cam broadcast & instant 60-second social highlights.' },
  { id: 'cal-5', region: 'BD', title: 'Eid-ul-Fitr & Eid-ul-Adha Brand Season', monthDay: '03-31', category: 'fashion', recommendedService: '3d-animation-video', pitch: '3D luxury product reveal + cinematic family narrative film for GBP & BDT audiences.' },
  { id: 'cal-6', region: 'GB', title: 'London Fashion Week & Autumn Editorial Season', monthDay: '09-18', category: 'fashion', recommendedService: 'photography', pitch: 'Editorial lookbook + fast-turnaround backstage Reels & TikTok sprint.' },
  { id: 'cal-7', region: 'BD', title: 'Sharodiya Durga Puja Cultural Showcase', monthDay: '10-19', category: 'festival/event', recommendedService: 'videography', pitch: 'High-dynamic-range night cinematography & rhythmic montage cut.' },
  { id: 'cal-8', region: 'GB', title: 'UK Bonfire Night & Diwali Light Campaigns', monthDay: '11-05', category: 'festival/event', recommendedService: '3d-animation-video', pitch: 'Volumetric light-simulation 3D bumpers & outdoor DOOH social loops.' },
  { id: 'cal-9', region: 'BD', title: 'Bijoy Dibosh (Victory Day Bangladesh)', monthDay: '12-16', category: 'poetry/culture', recommendedService: 'poem-recitation-video', pitch: 'Cinematic poetry recitation film on the Padma + diaspora watch-party stream.' },
  { id: 'cal-10', region: 'GB', title: 'UK Festive & Winter Holiday Campaigns', monthDay: '12-20', category: 'fashion', recommendedService: 'social-media-package', pitch: '12-day advent creator series across Instagram Reels, YouTube Shorts & TikTok.' },
]);

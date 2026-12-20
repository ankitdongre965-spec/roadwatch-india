import potholeImg from '../assets/images/hazard_pothole_1797751125947.jpg';
import crackingImg from '../assets/images/hazard_cracking_1797751122464.jpg';
import floodingImg from '../assets/images/hazard_flooding_1797751125763.jpg';
import manholeImg from '../assets/images/hazard_manhole_1797751126114.jpg';
import heroRoadImg from '../assets/images/hero_road_surface_1797751127582.jpg';

export interface DeckMeta {
  problemStatementTitle: string;
  psDomain: string;
  teamName: string;
  leaderName: string;
  contactNumber: string;
}

export const DEFAULT_DECK_META: DeckMeta = {
  problemStatementTitle: 'PS 04: Road Surface Damage & Hazard Reporter',
  psDomain: 'Smart Governance & Public Services',
  teamName: 'Team RoadWatch',
  leaderName: 'Ankit Dongre',
  contactNumber: '+91-XXXXXXXXXX',
};

export const DECK_ASSETS = {
  backgrounds: [
    '/assets/vibeathon/slide-bg-1.png',
    '/assets/vibeathon/slide-bg-2.png',
    '/assets/vibeathon/slide-bg-3.png',
    '/assets/vibeathon/slide-bg-4.png',
    '/assets/vibeathon/slide-bg-5.png',
    '/assets/vibeathon/slide-bg-6.png',
  ] as const,
  photos: {
    pothole: potholeImg,
    cracking: crackingImg,
    flooding: floodingImg,
    manhole: manholeImg,
    hero: heroRoadImg,
  },
  liveDemoUrl:
    'https://ais-pre-c7ln7c5vvueqnfrfkk4edg-604369374722.asia-northeast1.run.app',
} as const;

export const SLIDE2_HAZARDS = [
  { label: 'Pothole', severity: 'Critical', color: '#DC2626', image: potholeImg },
  { label: 'Cracking', severity: 'High', color: '#C2410C', image: crackingImg },
  { label: 'Flooding', severity: 'High', color: '#0284C7', image: floodingImg },
  { label: 'Manhole', severity: 'Moderate', color: '#A16207', image: manholeImg },
] as const;

export const SLIDE2_COMPARISON = [
  { aspect: 'Discovery', typical: 'Waits for human photo', roadwatch: 'Satellite-first + reports' },
  { aspect: 'False Alerts', typical: 'Flags plots & sites', roadwatch: 'Built-road filter only' },
  { aspect: 'Map View', typical: 'Cluttered pin dots', roadwatch: 'Red/yellow snapped lines' },
  { aspect: 'Proof Check', typical: '1 static photo', roadwatch: 'Satellite + Street View' },
  { aspect: 'API 429 Limits', typical: 'App stops working', roadwatch: '3-model auto failover' },
  { aspect: 'Mobile Build', typical: 'Web mockup only', roadwatch: 'Ready Kotlin starter kit' },
] as const;

export const SLIDE3_TECH_STACK = [
  {
    group: 'Web Frontend',
    accent: '#0284C7',
    items: ['React 19 + TypeScript', 'Vite 8 & Tailwind v4', 'Mobile-first layout'],
  },
  {
    group: '3-Tier AI Failover',
    accent: '#0F766E',
    items: [
      '@google/genai SDK',
      'gemini-helium (primary)',
      'flash-lite -> 4-hydrogen',
    ],
  },
  {
    group: 'Google Maps APIs',
    accent: '#C2410C',
    items: [
      'Maps JS + Markers',
      'Places + Routes snap',
      'Street View + Static',
    ],
  },
  {
    group: 'Server & Database',
    accent: '#1E293B',
    items: [
      'Express API proxy',
      'Firebase Auth & DB',
      'India bounds check',
    ],
  },
  {
    group: 'Android Export',
    accent: '#4F46E5',
    items: [
      'Kotlin source files',
      'Jetpack Compose UI',
      'Same Firestore schema',
    ],
  },
] as const;

export const SLIDE3_FLOW_STEPS = [
  {
    step: '01',
    title: 'Zero-Report Scan',
    detail: 'Pick town or drop photo — no prior report needed',
    color: '#0F172A',
  },
  {
    step: '02',
    title: 'Zoom-19 Tile',
    detail: 'Pulls fresh uncached overhead satellite frame',
    color: '#0284C7',
  },
  {
    step: '03',
    title: 'Failover AI Check',
    detail: 'JSON damage parse; swaps model on 429 limit',
    color: '#0F766E',
  },
  {
    step: '04',
    title: 'Road Guardrail',
    detail: 'Drops bare land; snaps red/yellow line to road',
    color: '#C2410C',
  },
  {
    step: '05',
    title: '360° & Dispatch',
    detail: 'Street View check, CSV export & Kotlin kit',
    color: '#DC2626',
  },
] as const;

export const SLIDE4_FEASIBILITY_STATS = [
  {
    metric: 'Live',
    label: 'Built & Running Today',
    sub: 'Not slides only — map, scan & DB work now',
    color: '#0F766E',
  },
  {
    metric: 'Rs. 0',
    label: 'Zero Hardware Cost',
    sub: 'Skips LiDAR vans & dashcams; uses phones + tiles',
    color: '#0284C7',
  },
  {
    metric: '3 Models',
    label: 'Failover Resilience',
    sub: 'Keeps scanning even when free quota runs out',
    color: '#C2410C',
  },
] as const;

export const SLIDE4_RISKS = [
  {
    risk: 'Free-tier API limit (429)',
    level: 'High',
    levelColor: '#DC2626',
    mitigation:
      'Cooldown timer skips exhausted model, switches to flash-lite or 4-hydrogen, and saves finished spots.',
  },
  {
    risk: 'Flagging fields or dirt plots',
    level: 'High',
    levelColor: '#C2410C',
    mitigation:
      'Server checks roadStatus === existing_daily_road and clears any pins on empty land or build sites.',
  },
  {
    risk: 'Tree cover or blurry zoom',
    level: 'Medium',
    levelColor: '#A16207',
    mitigation:
      'Confidence score shown per hit; users double-check in Street View or attach a phone photo.',
  },
  {
    risk: 'Fake pins & privacy risks',
    level: 'Low',
    levelColor: '#0284C7',
    mitigation:
      'Google login to post, strict Firestore key rules, India bounding box & stateless store: false calls.',
  },
] as const;

export const SLIDE5_AUDIENCES = [
  {
    title: 'Everyday Riders',
    accent: '#C2410C',
    points: [
      'Spot flooded cuts & open manholes before riding in',
      'Pin road damage with GPS in seconds',
      'Upvote shared spots to avoid duplicate noise',
    ],
  },
  {
    title: 'Local PWD & Wards',
    accent: '#0284C7',
    points: [
      'Red (heavy) & yellow (small) road lines show priority',
      'Street View proof before sending a repair team',
      'One-click CSV export plugs into work sheets',
    ],
  },
  {
    title: 'Campus & App Devs',
    accent: '#0F766E',
    points: [
      'Built-in Kotlin / Compose starter files to download',
      'Same Firestore schema shared across web & Android',
      'Ready base for municipal or college road apps',
    ],
  },
] as const;

export const SLIDE5_BENEFITS = [
  {
    pillar: 'Social',
    accent: '#0284C7',
    points: ['Fewer surprise pothole falls for two-wheelers', 'Simple way for locals to flag unsafe lanes'],
  },
  {
    pillar: 'Economic',
    accent: '#0F766E',
    points: ['Early patch fixes beat costly full repaving', 'Cuts tyre, rim & suspension damage bills'],
  },
  {
    pillar: 'Environmental',
    accent: '#15803D',
    points: ['Less slow-traffic idling at broken stretches', 'Blocked drains caught before heavy logging'],
  },
  {
    pillar: 'Amravati -> India',
    accent: '#C2410C',
    points: ['Pilot on Sipna / Amravati daily bus corridors', 'Works across all of India (6.5°–37.5° N)'],
  },
] as const;

export const SLIDE5_ROLLOUT = [
  { phase: 'Phase 1 · Week 1', title: 'Amravati Pilot', note: 'Scan key college & market roads; export ward CSV' },
  { phase: 'Phase 2 · Month 1', title: 'District Triage', note: 'Add citizen upvotes & Street View sign-off' },
  { phase: 'Phase 3 · Scale', title: 'Android + Pan-India', note: 'Ship Kotlin companion app on shared Firestore' },
] as const;

export const SLIDE6_PLATFORM_REFS = [
  {
    title: 'RoadWatch Live Prototype',
    meta: 'Working web app (map, auto-scan, Street View, Android tab)',
    url: 'https://ais-pre-c7ln7c5vvueqnfrfkk4edg-604369374722.asia-northeast1.run.app',
  },
  {
    title: 'Gemini API Docs',
    meta: 'Structured JSON output and image input via Interactions API',
    url: 'https://ai.google.dev/gemini-api/docs',
  },
  {
    title: 'Google Maps Platform Docs',
    meta: 'Maps JS, Places Autocomplete (New), Routes & Static Maps',
    url: 'https://developers.google.com/maps/documentation',
  },
  {
    title: 'Firebase Firestore & Rules',
    meta: 'Auth setup, database queries and field validation rules',
    url: 'https://firebase.google.com/docs/firestore',
  },
  {
    title: '@vis.gl/react-google-maps',
    meta: 'React library used for the map and Advanced Markers',
    url: 'https://visgl.github.io/react-google-maps/',
  },
] as const;

export const SLIDE6_RESEARCH_REFS = [
  {
    title: 'MoRTH — Road Accidents in India',
    meta: 'Annual government report tracking road safety numbers',
    url: 'https://morth.nic.in/road-accident-in-india',
  },
  {
    title: 'Indian Roads Congress (IRC:82-2015)',
    meta: 'Guidelines for maintaining bituminous road surfaces',
    url: 'https://irc.nic.in/',
  },
  {
    title: 'RDD2022 Road Damage Dataset',
    meta: 'Open dataset with Indian pothole and crack photos',
    url: 'https://github.com/sekilab/RoadDamageDetector',
  },
  {
    title: 'Smart Cities Mission Portal',
    meta: 'Government initiatives for Indian city roads & tech',
    url: 'https://smartcities.gov.in/',
  },
] as const;

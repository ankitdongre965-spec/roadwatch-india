import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  type HazardDraft,
  type HazardReportRecord,
  type HazardStatus,
  isWithinIndiaBounds,
  type RoadPoint,
  sanitizeDisplayName,
  SCHEMA_LIMITS,
  validateHazardDraft,
} from './schema';

const REPORTS_COLLECTION = 'reports';
const USERS_COLLECTION = 'users';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function parseRoadPath(raw: unknown): RoadPoint[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const pts: RoadPoint[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as Record<string, unknown>).lat === 'number' &&
      typeof (item as Record<string, unknown>).lng === 'number'
    ) {
      const lat = (item as Record<string, unknown>).lat as number;
      const lng = (item as Record<string, unknown>).lng as number;
      if (isWithinIndiaBounds(lat, lng)) {
        pts.push({ lat, lng });
      }
    }
  }
  if (pts.length < SCHEMA_LIMITS.ROAD_PATH_MIN || pts.length > SCHEMA_LIMITS.ROAD_PATH_MAX) {
    return undefined;
  }
  return pts;
}

function normalizeRoadPath(raw: RoadPoint[] | undefined): RoadPoint[] | undefined {
  if (!raw || raw.length < SCHEMA_LIMITS.ROAD_PATH_MIN) return undefined;
  return raw
    .slice(0, SCHEMA_LIMITS.ROAD_PATH_MAX)
    .map((pt) => ({
      lat: Number(pt.lat.toFixed(6)),
      lng: Number(pt.lng.toFixed(6)),
    }));
}

function mapDocToReport(id: string, data: Record<string, unknown>): HazardReportRecord {
  const roadPath = parseRoadPath(data.roadPath);
  return {
    id,
    reporterId: String(data.reporterId ?? ''),
    reporterName: String(data.reporterName ?? 'Road Reporter'),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    category: (data.category as HazardReportRecord['category']) ?? 'other',
    severity: (data.severity as HazardReportRecord['severity']) ?? 'moderate',
    status: (data.status as HazardReportRecord['status']) ?? 'reported',
    lat: typeof data.lat === 'number' ? data.lat : 0,
    lng: typeof data.lng === 'number' ? data.lng : 0,
    locationNote: String(data.locationNote ?? ''),
    photoKey: (data.photoKey as HazardReportRecord['photoKey']) ?? 'none',
    source: data.source === 'satellite_scan' ? 'satellite_scan' : 'user_report',
    ...(roadPath ? { roadPath } : {}),
    isPublic: Boolean(data.isPublic),
    confirmationCount:
      typeof data.confirmationCount === 'number' ? data.confirmationCount : 0,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `${USERS_COLLECTION}/${user.uid}`;
  try {
    const userRef = doc(db, USERS_COLLECTION, user.uid);
    const snap = await getDoc(userRef);
    const displayName = sanitizeDisplayName(user.displayName);
    const email = (user.email ?? '').slice(0, SCHEMA_LIMITS.EMAIL_MAX);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        role: 'reporter',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.displayName !== displayName) {
      await updateDoc(userRef, {
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicReports(maxItems = 50): Promise<HazardReportRecord[]> {
  try {
    const q = query(
      collection(db, REPORTS_COLLECTION),
      where('isPublic', '==', true),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToReport(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    // Fallback query without orderBy in case composite index is still warming
    try {
      const fallbackQ = query(
        collection(db, REPORTS_COLLECTION),
        where('isPublic', '==', true),
        limit(maxItems)
      );
      const snap = await getDocs(fallbackQ);
      return snap.docs
        .map((d) => mapDocToReport(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, REPORTS_COLLECTION);
    }
  }
}

export async function createHazardReport(
  user: User,
  draft: HazardDraft
): Promise<HazardReportRecord> {
  const validationError = validateHazardDraft(draft);
  if (validationError) {
    throw new Error(validationError);
  }

  const ref = doc(collection(db, REPORTS_COLLECTION));
  const roadPath = normalizeRoadPath(draft.roadPath);
  const payload = {
    reporterId: user.uid,
    reporterName: sanitizeDisplayName(user.displayName),
    title: draft.title.trim(),
    description: draft.description.trim(),
    category: draft.category,
    severity: draft.severity,
    status: 'reported' as HazardStatus,
    lat: Number(draft.lat.toFixed(6)),
    lng: Number(draft.lng.toFixed(6)),
    locationNote: draft.locationNote.trim(),
    photoKey: draft.photoKey,
    source: (draft.source === 'satellite_scan' ? 'satellite_scan' : 'user_report') as
      | 'user_report'
      | 'satellite_scan',
    ...(roadPath ? { roadPath } : {}),
    isPublic: true,
    confirmationCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    const now = Date.now();
    return {
      id: ref.id,
      reporterId: payload.reporterId,
      reporterName: payload.reporterName,
      title: payload.title,
      description: payload.description,
      category: payload.category,
      severity: payload.severity,
      status: payload.status,
      lat: payload.lat,
      lng: payload.lng,
      locationNote: payload.locationNote,
      photoKey: payload.photoKey,
      source: payload.source,
      ...(roadPath ? { roadPath } : {}),
      isPublic: true,
      confirmationCount: 0,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${REPORTS_COLLECTION}/${ref.id}`);
  }
}

export async function saveAutoDetections(
  user: User,
  drafts: HazardDraft[]
): Promise<HazardReportRecord[]> {
  const validDrafts = drafts.slice(0, 5).filter((d) => validateHazardDraft(d) === null);
  if (validDrafts.length === 0) {
    throw new Error('No valid auto-detected hazards to save.');
  }

  const batch = writeBatch(db);
  const created: HazardReportRecord[] = [];
  const reporterName = sanitizeDisplayName(user.displayName);
  const now = Date.now();

  for (const draft of validDrafts) {
    const ref = doc(collection(db, REPORTS_COLLECTION));
    const roadPath = normalizeRoadPath(draft.roadPath);
    const payload = {
      reporterId: user.uid,
      reporterName,
      title: draft.title.trim().slice(0, SCHEMA_LIMITS.TITLE_MAX),
      description: draft.description.trim().slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX),
      category: draft.category,
      severity: draft.severity,
      status: 'reported' as HazardStatus,
      lat: Number(draft.lat.toFixed(6)),
      lng: Number(draft.lng.toFixed(6)),
      locationNote: draft.locationNote.trim().slice(0, SCHEMA_LIMITS.LOCATION_NOTE_MAX),
      photoKey: draft.photoKey,
      source: 'satellite_scan' as const,
      ...(roadPath ? { roadPath } : {}),
      isPublic: true,
      confirmationCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(ref, payload);
    created.push({
      id: ref.id,
      reporterId: payload.reporterId,
      reporterName: payload.reporterName,
      title: payload.title,
      description: payload.description,
      category: payload.category,
      severity: payload.severity,
      status: payload.status,
      lat: payload.lat,
      lng: payload.lng,
      locationNote: payload.locationNote,
      photoKey: payload.photoKey,
      source: 'satellite_scan',
      ...(roadPath ? { roadPath } : {}),
      isPublic: true,
      confirmationCount: 0,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  try {
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, REPORTS_COLLECTION);
  }
}

export async function updateReportStatus(
  reportId: string,
  nextStatus: HazardStatus
): Promise<void> {
  const path = `${REPORTS_COLLECTION}/${reportId}`;
  try {
    await updateDoc(doc(db, REPORTS_COLLECTION, reportId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteHazardReport(reportId: string): Promise<void> {
  const path = `${REPORTS_COLLECTION}/${reportId}`;
  try {
    await deleteDoc(doc(db, REPORTS_COLLECTION, reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function hasUserConfirmed(reportId: string, uid: string): Promise<boolean> {
  const path = `${REPORTS_COLLECTION}/${reportId}/confirmations/${uid}`;
  try {
    const snap = await getDoc(doc(db, REPORTS_COLLECTION, reportId, 'confirmations', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function toggleReportConfirmation(
  report: HazardReportRecord,
  uid: string,
  currentlyConfirmed: boolean
): Promise<{ confirmed: boolean; count: number }> {
  const reportRef = doc(db, REPORTS_COLLECTION, report.id);
  const confRef = doc(db, REPORTS_COLLECTION, report.id, 'confirmations', uid);
  const batch = writeBatch(db);
  const nextCount = currentlyConfirmed
    ? Math.max(0, report.confirmationCount - 1)
    : report.confirmationCount + 1;

  try {
    if (currentlyConfirmed) {
      batch.delete(confRef);
      batch.update(reportRef, {
        confirmationCount: nextCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(confRef, {
        userId: uid,
        reportId: report.id,
        createdAt: serverTimestamp(),
      });
      batch.update(reportRef, {
        confirmationCount: nextCount,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return { confirmed: !currentlyConfirmed, count: nextCount };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${REPORTS_COLLECTION}/${report.id}/confirmations/${uid}`
    );
  }
}

// Explicit user-triggered sample seeding (<= 5 docs, strictly relative coordinates around anchor)
export async function seedSampleReports(
  user: User,
  center: { lat: number; lng: number }
): Promise<HazardReportRecord[]> {
  const samples: HazardDraft[] = [
    {
      title: 'Deep Wheel-Track Pothole',
      description:
        'Exposed gravel sub-base roughly 55 cm wide with rainwater pooling along the right curb lane. Risk of rim and tire damage.',
      category: 'pothole',
      severity: 'critical',
      lat: center.lat + 0.0042,
      lng: center.lng - 0.0061,
      locationNote: 'Sample Zone A — Right curb travel lane',
      photoKey: 'pothole',
      roadPath: [
        { lat: center.lat + 0.0036, lng: center.lng - 0.0074 },
        { lat: center.lat + 0.0042, lng: center.lng - 0.0061 },
        { lat: center.lat + 0.0048, lng: center.lng - 0.0047 },
      ],
    },
    {
      title: 'Alligator Cracking Near Crosswalk',
      description:
        'Widespread fatigue cracking spreading across painted crosswalk edge with loose aggregate debris beginning to ravel.',
      category: 'cracking',
      severity: 'moderate',
      lat: center.lat - 0.0038,
      lng: center.lng + 0.0049,
      locationNote: 'Sample Zone B — Pedestrian crosswalk approach',
      photoKey: 'cracking',
      roadPath: [
        { lat: center.lat - 0.0045, lng: center.lng + 0.0039 },
        { lat: center.lat - 0.0038, lng: center.lng + 0.0049 },
        { lat: center.lat - 0.0031, lng: center.lng + 0.0061 },
      ],
    },
    {
      title: 'Clogged Storm Drain Ponding',
      description:
        'Leaves and silt obstructing cast-iron grate causing standing rainwater to extend roughly 1.5 m into the bike lane.',
      category: 'flooding',
      severity: 'high',
      lat: center.lat + 0.0021,
      lng: center.lng + 0.0074,
      locationNote: 'Sample Zone C — North curb drainage basin',
      photoKey: 'flooding',
      roadPath: [
        { lat: center.lat + 0.0012, lng: center.lng + 0.0072 },
        { lat: center.lat + 0.0021, lng: center.lng + 0.0074 },
        { lat: center.lat + 0.0032, lng: center.lng + 0.0078 },
      ],
    },
    {
      title: 'Concrete Slabs & Tree Limb Debris',
      description:
        'Broken sidewalk concrete chunks and a fallen branch encroaching onto the asphalt shoulder beside the bus stop.',
      category: 'debris',
      severity: 'high',
      lat: center.lat - 0.0056,
      lng: center.lng - 0.0032,
      locationNote: 'Sample Zone D — Eastbound shoulder edge',
      photoKey: 'debris',
      roadPath: [
        { lat: center.lat - 0.0062, lng: center.lng - 0.0044 },
        { lat: center.lat - 0.0056, lng: center.lng - 0.0032 },
        { lat: center.lat - 0.0051, lng: center.lng - 0.0019 },
      ],
    },
    {
      title: 'Recessed Utility Manhole Cover',
      description:
        'Circular iron cover sits roughly 6 cm below surrounding cracked asphalt, creating an abrupt vertical impact for vehicles and cyclists.',
      category: 'manhole',
      severity: 'moderate',
      lat: center.lat + 0.0064,
      lng: center.lng + 0.0018,
      locationNote: 'Sample Zone E — Center lane utility access',
      photoKey: 'manhole',
      roadPath: [
        { lat: center.lat + 0.0064, lng: center.lng + 0.0005 },
        { lat: center.lat + 0.0064, lng: center.lng + 0.0018 },
        { lat: center.lat + 0.0065, lng: center.lng + 0.0032 },
      ],
    },
  ];

  const batch = writeBatch(db);
  const created: HazardReportRecord[] = [];
  const reporterName = sanitizeDisplayName(user.displayName);
  const now = Date.now();

  for (const draft of samples) {
    const ref = doc(collection(db, REPORTS_COLLECTION));
    const roadPath = normalizeRoadPath(draft.roadPath);
    batch.set(ref, {
      reporterId: user.uid,
      reporterName,
      title: draft.title,
      description: draft.description,
      category: draft.category,
      severity: draft.severity,
      status: 'reported',
      lat: Number(draft.lat.toFixed(6)),
      lng: Number(draft.lng.toFixed(6)),
      locationNote: draft.locationNote,
      photoKey: draft.photoKey,
      source: 'user_report',
      ...(roadPath ? { roadPath } : {}),
      isPublic: true,
      confirmationCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    created.push({
      id: ref.id,
      reporterId: user.uid,
      reporterName,
      title: draft.title,
      description: draft.description,
      category: draft.category,
      severity: draft.severity,
      status: 'reported',
      lat: Number(draft.lat.toFixed(6)),
      lng: Number(draft.lng.toFixed(6)),
      locationNote: draft.locationNote,
      photoKey: draft.photoKey,
      source: 'user_report',
      ...(roadPath ? { roadPath } : {}),
      isPublic: true,
      confirmationCount: 0,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  try {
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, REPORTS_COLLECTION);
  }
}

export function exportReportsCsv(reports: HazardReportRecord[]): void {
  const headers = [
    'id',
    'title',
    'source',
    'category',
    'severity',
    'status',
    'lat',
    'lng',
    'locationNote',
    'confirmationCount',
    'reporterName',
    'createdAt',
  ];
  const escapeCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = reports.map((r) =>
    [
      r.id,
      r.title,
      r.source,
      r.category,
      r.severity,
      r.status,
      r.lat,
      r.lng,
      r.locationNote,
      r.confirmationCount,
      r.reporterName,
      new Date(r.createdAtMs).toISOString(),
    ]
      .map(escapeCell)
      .join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `roadwatch-reports-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

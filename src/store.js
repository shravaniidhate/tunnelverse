import { APP_CONFIG } from './config.js';
import { setI18nData } from './i18n.js';
import { permissionScope } from './permissions.js';
import { uid } from './utils/dom.js';

const listeners = new Set();

let staticData = {
  gamification: null,
  demo: null,
  paths: [],
  modules: [],
  assessments: [],
  scenarios: [],
  approvals: { note: '', pilot: [] },
  photos: [],
  models: { generatedBy: '', models: [] },
};

let state = null;
let dataSaverCache = null;

function todayIsoDay(offsetMinutes = 330, date = new Date()) {
  const shifted = new Date(date.getTime() + offsetMinutes * 60000);
  return shifted.toISOString().slice(0, 10);
}

function addDaysIso(days, base = new Date()) {
  return new Date(base.getTime() + days * 86400000).toISOString();
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function notify() {
  saveState();
  listeners.forEach((fn) => fn(state));
}

export function subscribeStore(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function saveState() {
  try {
    localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not persist state to localStorage:', err);
  }
}

export function getDataSaver() {
  if (dataSaverCache !== null) return dataSaverCache;
  try {
    const val = localStorage.getItem(APP_CONFIG.dataSaverKey);
    if (val === 'on') return (dataSaverCache = true);
    if (val === 'off') return (dataSaverCache = false);
  } catch {}
  return (dataSaverCache = navigator.connection?.saveData === true);
}

export function setDataSaver(enabled) {
  dataSaverCache = Boolean(enabled);
  try {
    localStorage.setItem(APP_CONFIG.dataSaverKey, dataSaverCache ? 'on' : 'off');
  } catch {}
  listeners.forEach((fn) => fn(state));
}

function buildSeedState() {
  const now = new Date();
  const demo = staticData.demo;
  const paths = deepClone(staticData.paths);
  const modules = deepClone(staticData.modules);
  const assessments = deepClone(staticData.assessments);
  const scenarios = deepClone(staticData.scenarios);
  const models = deepClone(staticData.models.models);

  const organisations = [
    { id: demo.orgIds.contractor, name: 'Demo Contractor', kind: 'contractor', gamificationEnabled: true, leaderboardsEnabled: false },
    { id: demo.orgIds.university, name: 'Demo University', kind: 'university', gamificationEnabled: true, leaderboardsEnabled: false },
    { id: demo.orgIds.internal, name: 'TunnelVerse (internal)', kind: 'internal', gamificationEnabled: true, leaderboardsEnabled: false },
  ];

  const teams = demo.teams.map((tm) => ({
    id: tm.id,
    organisationId: demo.orgIds[tm.org],
    name: tm.name,
    kind: tm.kind,
  }));

  const projects = demo.projects.map((pr) => ({
    id: pr.id,
    organisationId: demo.orgIds[pr.org],
    name: pr.name,
  }));

  const users = [
    ...demo.users.map((u) => ({
      id: u.id,
      organisationId: demo.orgIds[u.org],
      name: u.name,
      email: u.email,
      phone: u.phone ?? null,
      roles: [...u.roles],
      jobTitle: u.jobTitle,
      employeeId: u.employeeId ?? null,
      isDemo: true,
      deactivatedAt: null,
      teamMemberships: u.teams ?? [],
      projectIds: u.projects ?? [],
    })),
    ...demo.crew.map((c) => ({
      id: c.id,
      organisationId: demo.orgIds.contractor,
      name: c.name,
      email: c.email,
      phone: null,
      roles: ['learner'],
      jobTitle: c.jobTitle,
      employeeId: c.employeeId,
      isDemo: false,
      deactivatedAt: null,
      teamMemberships: [{ id: c.teamId }],
      projectIds: ['demo-project-metro'],
    })),
  ];

  const getPathLessonsList = (pathId) => {
    const p = paths.find((x) => x.id === pathId);
    if (!p) return [];
    const list = [];
    for (const pm of p.modules) {
      const mod = modules.find((m) => m.id === pm.moduleId);
      if (mod) list.push(...mod.lessons);
    }
    return list;
  };

  const enrolments = [];
  const lessonProgress = {};
  const attempts = [];
  const certificates = [];
  const activityDays = {};

  const addProgress = (userId, lessonId, stepsCount, done, completedAt) => {
    if (!lessonProgress[userId]) lessonProgress[userId] = {};
    lessonProgress[userId][lessonId] = {
      stepsDone: done,
      resumeAt: Math.max(0, done - 1),
      totalSteps: stepsCount,
      completedAt: completedAt ?? null,
      updatedAt: completedAt ?? now.toISOString(),
    };
  };

  // Seed demo learning
  for (const item of demo.learning) {
    const p = paths.find((x) => x.id === item.pathId);
    if (!p) continue;
    enrolments.push({
      id: `enr-${item.userId}-${item.pathId}`,
      userId: item.userId,
      pathId: item.pathId,
      dueAt: item.dueInDays ? addDaysIso(item.dueInDays, now) : null,
      assignedBy: 'demo-meera',
      createdAt: addDaysIso(-14, now),
    });

    const pLessons = getPathLessonsList(item.pathId);
    const doneCount = item.passed ? pLessons.length : item.lessonsDone;
    pLessons.slice(0, doneCount).forEach((l, idx) => {
      const stepsLen = l.content?.steps?.length ?? 1;
      addProgress(item.userId, l.id, stepsLen, stepsLen, new Date(now.getTime() - (doneCount - idx) * 3600000).toISOString());
    });
    const nextL = pLessons[doneCount];
    if (nextL && doneCount > 0 && !item.passed) {
      addProgress(item.userId, nextL.id, nextL.content?.steps?.length ?? 1, 1, null);
    }

    if (item.passed) {
      const ass = assessments.find((a) => a.pathId === item.pathId);
      const user = users.find((u) => u.id === item.userId);
      const org = organisations.find((o) => o.id === user?.organisationId);
      if (ass) {
        const started = new Date(now.getTime() - 2 * 86400000);
        const submitted = new Date(started.getTime() + 20 * 60000);
        const attId = `att-${item.userId}-${ass.id}`;
        attempts.push({
          id: attId,
          userId: item.userId,
          assessmentId: ass.id,
          pathId: item.pathId,
          questions: [],
          answers: {},
          startedAt: started.toISOString(),
          deadlineAt: new Date(started.getTime() + ass.timeLimitMinutes * 60000).toISOString(),
          submittedAt: submitted.toISOString(),
          percent: item.score ?? 88,
          passed: true,
          topics: {
            'st-tunnels-introduction': { earned: 2, possible: 2, percent: 100 },
            'core-how-tunnels-are-built': { earned: 2, possible: 2, percent: 100 },
            'st-tbm-tunnelling': { earned: 3, possible: 4, percent: 75 },
            'st-support-design-intro': { earned: 3, possible: 3, percent: 100 },
            'core-groundwater': { earned: 1, possible: 2, percent: 50 },
          },
        });
        certificates.push({
          verifyId: 'TV-DEMO-STUDENT1',
          userId: item.userId,
          pathId: item.pathId,
          attemptId: attId,
          learnerName: user?.name ?? 'Anjali Menon',
          organisationName: org?.name ?? 'Demo University',
          pathTitle: p.title,
          percent: item.score ?? 88,
          issuedAt: submitted.toISOString(),
          draft: true,
        });
      }
    }
  }

  // Seed Ravi's prior failed attempt for retake demo
  const jumboAss = assessments.find((a) => a.id === 'jumbo-operator-final');
  if (jumboAss) {
    const started = new Date(now.getTime() - 3 * 86400000);
    const submitted = new Date(started.getTime() + 22 * 60000);
    attempts.push({
      id: 'att-demo-ravi-prior',
      userId: 'demo-ravi',
      assessmentId: jumboAss.id,
      pathId: 'jumbo-operator',
      questions: [],
      answers: {},
      startedAt: started.toISOString(),
      deadlineAt: new Date(started.getTime() + jumboAss.timeLimitMinutes * 60000).toISOString(),
      submittedAt: submitted.toISOString(),
      percent: 68.4,
      passed: false,
      topics: {
        'core-site-induction': { earned: 3, possible: 3, percent: 100 },
        'op-jumbo-parts-and-controls': { earned: 2, possible: 2, percent: 100 },
        'op-prestart-checks': { earned: 2, possible: 3, percent: 66.7 },
        'op-drilling-the-round': { earned: 2, possible: 3, percent: 66.7 },
        'op-working-with-others': { earned: 1, possible: 1, percent: 100 },
        'core-groundwater': { earned: 2, possible: 5, percent: 40 },
        'core-ventilation': { earned: 1, possible: 2, percent: 50 },
      },
    });
  }

  // Seed 24 crew profiles
  for (const c of demo.crew) {
    const p = paths.find((x) => x.id === c.pathId);
    if (!p) continue;
    const [lessonsDone, passed, dueDays, score] = c.profile;
    enrolments.push({
      id: `enr-${c.id}-${c.pathId}`,
      userId: c.id,
      pathId: c.pathId,
      dueAt: addDaysIso(dueDays, now),
      assignedBy: 'demo-meera',
      createdAt: addDaysIso(-21, now),
    });
    const pLessons = getPathLessonsList(c.pathId);
    const takeCount = passed ? pLessons.length : Math.min(lessonsDone, pLessons.length);
    pLessons.slice(0, takeCount).forEach((l, idx) => {
      const stepsLen = l.content?.steps?.length ?? 1;
      addProgress(c.id, l.id, stepsLen, stepsLen, new Date(now.getTime() - (takeCount - idx) * 7200000).toISOString());
    });
    const ass = assessments.find((a) => a.pathId === c.pathId);
    if (passed && ass) {
      const started = new Date(now.getTime() - 2 * 86400000);
      const submitted = new Date(started.getTime() + 20 * 60000);
      const attId = `att-${c.id}-${ass.id}`;
      attempts.push({
        id: attId,
        userId: c.id,
        assessmentId: ass.id,
        pathId: c.pathId,
        questions: [],
        answers: {},
        startedAt: started.toISOString(),
        deadlineAt: new Date(started.getTime() + ass.timeLimitMinutes * 60000).toISOString(),
        submittedAt: submitted.toISOString(),
        percent: score,
        passed: true,
        topics: {
          'core-groundwater': { earned: 1, possible: 2, percent: score > 85 ? 100 : 50 },
          'core-ventilation': { earned: 1, possible: 2, percent: 50 },
          'core-emergency-response': { earned: 2, possible: 2, percent: 100 },
        },
      });
      certificates.push({
        verifyId: `TV-DEMO${c.id.slice(-2)}-CREW${c.id.slice(-1)}`.toUpperCase(),
        userId: c.id,
        pathId: c.pathId,
        attemptId: attId,
        learnerName: c.name,
        organisationName: 'Demo Contractor',
        pathTitle: p.title,
        percent: score,
        issuedAt: submitted.toISOString(),
        draft: true,
      });
    }
  }

  // Active days
  const offsetMin = staticData.gamification?.rules?.streak?.utcOffsetMinutes ?? 330;
  for (const [uId, daysAgoList] of Object.entries(demo.activeDays || {})) {
    activityDays[uId] = daysAgoList.map((d) => todayIsoDay(offsetMin, new Date(now.getTime() - d * 86400000)));
  }

  return {
    currentUserId: null,
    organisations,
    teams,
    projects,
    users,
    enrolments,
    lessonProgress,
    scenarioRuns: {},
    attempts,
    certificates,
    activityDays,
    assignments: [
      {
        id: 'assign-seed-1',
        organisationId: demo.orgIds.contractor,
        pathId: 'jumbo-operator',
        targetType: 'team',
        targetId: 'demo-team-crew-a',
        targetName: 'Heading crew A',
        dueAt: addDaysIso(21, now),
        createdBy: 'demo-meera',
        createdAt: addDaysIso(-14, now),
      },
      {
        id: 'assign-seed-2',
        organisationId: demo.orgIds.contractor,
        pathId: 'site-engineer-drill-and-blast',
        targetType: 'team',
        targetId: 'demo-team-engineers',
        targetName: 'Site engineers',
        dueAt: addDaysIso(30, now),
        createdBy: 'demo-meera',
        createdAt: addDaysIso(-10, now),
      },
    ],
    invites: [],
    hiringChecks: [],
    auditLog: [
      {
        id: 'audit-seed-1',
        organisationId: demo.orgIds.contractor,
        actorId: 'demo-meera',
        actorName: 'Meera Iyer',
        action: 'assignment.created',
        target: 'Heading crew A',
        createdAt: addDaysIso(-14, now),
      },
    ],
    notifications: {},
    errorReports: [],
    drafts: [],
    magicLinks: {},
    otps: {},
    content: {
      paths,
      modules,
      assessments,
      scenarios,
      models,
    },
  };
}

export async function initStore() {
  const files = [
    ['gamification', '/data/gamification.json'],
    ['demo', '/data/demo.json'],
    ['paths', '/data/paths.json'],
    ['modules', '/data/modules.json'],
    ['assessments', '/data/assessments.json'],
    ['scenarios', '/data/scenarios.json'],
    ['approvals', '/data/approvals.json'],
    ['photos', '/data/photos.json'],
    ['models', '/data/models.json'],
    ['i18n', '/data/i18n.json'],
  ];

  const loaded = await Promise.all(
    files.map(async ([key, url]) => {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Failed to load ${url}`);
      return [key, await res.json()];
    })
  );

  const map = Object.fromEntries(loaded);
  setI18nData(map.i18n);
  staticData = {
    gamification: map.gamification,
    demo: map.demo,
    paths: map.paths,
    modules: map.modules,
    assessments: map.assessments,
    scenarios: map.scenarios,
    approvals: map.approvals,
    photos: map.photos,
    models: map.models,
  };

  let restored = null;
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKey);
    if (raw) restored = JSON.parse(raw);
  } catch {}

  if (restored && restored.content && Array.isArray(restored.users)) {
    state = restored;
  } else {
    state = buildSeedState();
    saveState();
  }
  return state;
}

export function resetAllData() {
  localStorage.removeItem(APP_CONFIG.storageKey);
  state = buildSeedState();
  notify();
}

export function getState() {
  return state;
}

export function getStaticData() {
  return staticData;
}

export function getPilotApproval() {
  return staticData.approvals?.pilot?.[0] ?? null;
}

export function getCurrentUser() {
  if (!state?.currentUserId) return null;
  const user = state.users.find((u) => u.id === state.currentUserId && !u.deactivatedAt);
  if (!user) return null;
  const org = state.organisations.find((o) => o.id === user.organisationId);
  return {
    ...user,
    organisation: org?.name ?? 'TunnelVerse',
    organisationKind: org?.kind ?? 'contractor',
    orgSettings: org ?? { gamificationEnabled: true, leaderboardsEnabled: false },
  };
}

export function getDemoUsers() {
  return state.users
    .filter((u) => u.isDemo && !u.deactivatedAt)
    .map((u) => {
      const org = state.organisations.find((o) => o.id === u.organisationId);
      return {
        ...u,
        organisation: org?.name ?? 'TunnelVerse',
        organisationKind: org?.kind ?? 'contractor',
      };
    });
}

// ============================================================================
// Authentication
// ============================================================================

export function loginDemo(userId) {
  const user = state.users.find((u) => u.id === userId && u.isDemo && !u.deactivatedAt);
  if (!user) throw new Error('No such demo account.');
  state.currentUserId = user.id;
  notify();
  return getCurrentUser();
}

export function loginWithPassword(email, password) {
  const norm = String(email || '').trim().toLowerCase();
  const user = state.users.find((u) => (u.email || '').toLowerCase() === norm && !u.deactivatedAt);
  if (!user) throw new Error('Incorrect email or password.');
  if (user.password && user.password !== password) throw new Error('Incorrect email or password.');
  if (!user.password && !password) throw new Error('Enter your password.');
  state.currentUserId = user.id;
  notify();
  return getCurrentUser();
}

export function requestMagicLink(email) {
  const norm = String(email || '').trim().toLowerCase();
  const user = state.users.find((u) => (u.email || '').toLowerCase() === norm && !u.deactivatedAt);
  if (!user) return { sent: true, demoToken: null };
  const token = uid('ml');
  state.magicLinks[token] = {
    userId: user.id,
    expiresAt: Date.now() + 15 * 60000,
    used: false,
  };
  notify();
  return { sent: true, demoToken: token };
}

export function verifyMagicLink(token) {
  const entry = state.magicLinks[token];
  if (!entry || entry.used || entry.expiresAt <= Date.now()) {
    throw new Error('This sign-in link has expired or was already used.');
  }
  entry.used = true;
  state.currentUserId = entry.userId;
  notify();
  return getCurrentUser();
}

export function requestPhoneOtp(phone) {
  const norm = String(phone || '').replace(/\s+/g, '');
  const user = state.users.find((u) => (u.phone || '').replace(/\s+/g, '') === norm && !u.deactivatedAt);
  if (!user) return { sent: true, demoCode: null };
  const code = String(Math.floor(100000 + Math.random() * 900000));
  state.otps[norm] = { userId: user.id, code, expiresAt: Date.now() + 10 * 60000 };
  notify();
  return { sent: true, demoCode: code };
}

export function verifyPhoneOtp(phone, code) {
  const norm = String(phone || '').replace(/\s+/g, '');
  const entry = state.otps[norm];
  if (!entry || entry.expiresAt <= Date.now() || entry.code !== String(code).trim()) {
    throw new Error('That code is not right or has expired.');
  }
  delete state.otps[norm];
  state.currentUserId = entry.userId;
  notify();
  return getCurrentUser();
}

export function acceptInvite(token, password) {
  const inv = state.invites.find((i) => i.token === token);
  if (!inv || inv.usedAt) throw new Error('This invite link is not valid or was already used.');
  if (new Date(inv.expiresAt).getTime() <= Date.now()) throw new Error('This invite has expired.');
  const user = {
    id: uid('usr'),
    organisationId: inv.organisationId,
    name: inv.name,
    email: inv.contact.includes('@') ? inv.contact : null,
    phone: inv.contact.includes('@') ? null : inv.contact,
    roles: [inv.role || 'learner'],
    jobTitle: inv.jobTitle || 'Trainee',
    employeeId: inv.employeeId || null,
    password: password || null,
    isDemo: false,
    deactivatedAt: null,
    teamMemberships: inv.teamId ? [{ id: inv.teamId }] : [],
    projectIds: [],
  };
  inv.usedAt = new Date().toISOString();
  state.users.push(user);
  state.currentUserId = user.id;
  notify();
  return getCurrentUser();
}

export function logout() {
  state.currentUserId = null;
  notify();
}

// ============================================================================
// Content Helpers (always read mutable state.content so Studio edits apply live)
// ============================================================================

export function getPaths() {
  return state.content.paths;
}

export function getPathById(pathId) {
  return state.content.paths.find((p) => p.id === pathId) ?? null;
}

export function getModules() {
  return state.content.modules;
}

export function getModuleById(moduleId) {
  return state.content.modules.find((m) => m.id === moduleId) ?? null;
}

export function getLessonWithModule(lessonId) {
  for (const mod of state.content.modules) {
    const idx = mod.lessons.findIndex((l) => l.id === lessonId);
    if (idx >= 0) {
      return { module: mod, lesson: mod.lessons[idx], index: idx };
    }
  }
  return null;
}

export function getAssessmentByPath(pathId) {
  return state.content.assessments.find((a) => a.pathId === pathId) ?? null;
}

export function getScenarios() {
  return state.content.scenarios;
}

export function getScenarioById(id) {
  return state.content.scenarios.find((s) => s.id === id) ?? null;
}

export function getModels() {
  return state.content.models;
}

export function getModelById(id) {
  return state.content.models.find((m) => m.id === id) ?? null;
}

export function getPhotos() {
  return staticData.photos;
}

export function photoUrl(id, size = 'large') {
  return `/media/library/${id}${size === 'small' ? '-small' : ''}.webp`;
}

export function photosFor({ moduleId, modelId } = {}, limit = 4) {
  const score = (img) =>
    (moduleId && img.modules?.includes(moduleId) ? 2 : 0) +
    (modelId && img.models?.includes(modelId) ? 2 : 0) -
    ((img.modules?.length ?? 0) + (img.models?.length ?? 0)) * 0.05;

  const ranked = staticData.photos
    .filter((img) => score(img) > 0.5)
    .sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1));

  const byKind = new Map();
  for (const img of ranked) {
    byKind.set(img.kind, [...(byKind.get(img.kind) ?? []), img]);
  }
  const picked = [];
  while (picked.length < limit && [...byKind.values()].some((arr) => arr.length > 0)) {
    for (const arr of byKind.values()) {
      const next = arr.shift();
      if (next && picked.length < limit) picked.push(next);
    }
  }
  return picked;
}

// ============================================================================
// Progress & Learning
// ============================================================================

export function getUserEnrolments(userId) {
  return state.enrolments.filter((e) => e.userId === userId);
}

export function getPathProgress(userId, pathId) {
  const path = getPathById(pathId);
  if (!path) return null;
  const userProg = state.lessonProgress[userId] ?? {};
  const moduleDetails = [];
  const completedModuleIds = new Set();

  let totalLessons = 0;
  let doneLessons = 0;
  let nextLesson = null;

  // First pass: find completed modules
  for (const pm of path.modules) {
    const mod = getModuleById(pm.moduleId);
    if (!mod) continue;
    const allDone = mod.lessons.length > 0 && mod.lessons.every((l) => Boolean(userProg[l.id]?.completedAt));
    if (allDone) completedModuleIds.add(mod.id);
  }

  for (const pm of path.modules) {
    const mod = getModuleById(pm.moduleId);
    if (!mod) continue;
    const missingReqs = (pm.requires ?? []).filter((reqId) => !completedModuleIds.has(reqId));
    const locked = missingReqs.length > 0;
    const reqTitles = missingReqs.map((id) => getModuleById(id)?.title ?? id);

    const lessons = mod.lessons.map((l) => {
      const p = userProg[l.id];
      const done = Boolean(p?.completedAt);
      const started = Boolean(p && p.stepsDone > 0 && !done);
      totalLessons++;
      if (done) doneLessons++;
      else if (!locked && !nextLesson) nextLesson = l;
      return {
        ...l,
        stepsCount: l.content?.steps?.length ?? 1,
        stepsDone: p?.stepsDone ?? 0,
        resumeAt: p?.resumeAt ?? 0,
        status: done ? 'done' : started ? 'started' : 'new',
        completedAt: p?.completedAt ?? null,
      };
    });

    const modDone = lessons.filter((l) => l.status === 'done').length;
    moduleDetails.push({
      ...mod,
      requires: pm.requires ?? [],
      locked,
      missingRequirementTitles: reqTitles,
      doneCount: modDone,
      totalCount: lessons.length,
      completed: modDone === lessons.length && lessons.length > 0,
      lessons,
    });
  }

  const enrolment = state.enrolments.find((e) => e.userId === userId && e.pathId === pathId) ?? null;
  const cert = state.certificates.find((c) => c.userId === userId && c.pathId === pathId) ?? null;
  const percent = totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0;

  return {
    path,
    enrolment,
    certificate: cert,
    modules: moduleDetails,
    doneModules: completedModuleIds.size,
    totalModules: moduleDetails.length,
    doneLessons,
    totalLessons,
    percent,
    nextLesson,
    finished: totalLessons > 0 && doneLessons === totalLessons,
  };
}

export function isLessonLockedForUser(userId, lessonId) {
  for (const path of state.content.paths) {
    const prog = getPathProgress(userId, path.id);
    if (!prog) continue;
    for (const mod of prog.modules) {
      if (mod.lessons.some((l) => l.id === lessonId)) {
        if (!mod.locked) return false;
      }
    }
  }
  // Check if it appears unlocked anywhere; if only in locked modules across all paths, lock it
  let foundInAnyPath = false;
  for (const path of state.content.paths) {
    const prog = getPathProgress(userId, path.id);
    for (const mod of prog?.modules ?? []) {
      if (mod.lessons.some((l) => l.id === lessonId)) {
        foundInAnyPath = true;
        if (!mod.locked) return false;
      }
    }
  }
  return foundInAnyPath;
}

function recordActiveToday(userId) {
  const offsetMin = staticData.gamification?.rules?.streak?.utcOffsetMinutes ?? 330;
  const day = todayIsoDay(offsetMin);
  if (!state.activityDays[userId]) state.activityDays[userId] = [];
  if (!state.activityDays[userId].includes(day)) {
    state.activityDays[userId].push(day);
  }
}

export function recordLessonStep(userId, lessonId, stepIndex, totalSteps) {
  if (!userId) return;
  if (!state.lessonProgress[userId]) state.lessonProgress[userId] = {};
  const existing = state.lessonProgress[userId][lessonId] ?? {
    stepsDone: 0,
    resumeAt: 0,
    totalSteps,
    completedAt: null,
  };
  const nextDone = Math.max(existing.stepsDone, Math.min(totalSteps, stepIndex + 1));
  state.lessonProgress[userId][lessonId] = {
    ...existing,
    stepsDone: nextDone,
    resumeAt: stepIndex,
    totalSteps,
    updatedAt: new Date().toISOString(),
  };
  recordActiveToday(userId);
  notify();
}

export function completeLesson(userId, lessonId) {
  if (!userId) return;
  const info = getLessonWithModule(lessonId);
  const totalSteps = info?.lesson?.content?.steps?.length ?? 1;
  if (!state.lessonProgress[userId]) state.lessonProgress[userId] = {};
  const existing = state.lessonProgress[userId][lessonId] ?? {};
  state.lessonProgress[userId][lessonId] = {
    ...existing,
    stepsDone: totalSteps,
    resumeAt: Math.max(0, totalSteps - 1),
    totalSteps,
    completedAt: existing.completedAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  recordActiveToday(userId);
  notify();
}

export function getNextLessonInPath(lessonId) {
  for (const path of state.content.paths) {
    const flat = [];
    for (const pm of path.modules) {
      const m = getModuleById(pm.moduleId);
      if (m) flat.push(...m.lessons);
    }
    const idx = flat.findIndex((l) => l.id === lessonId);
    if (idx >= 0) {
      return {
        path,
        nextLesson: flat[idx + 1] ?? null,
      };
    }
  }
  return { path: null, nextLesson: null };
}

// ============================================================================
// Scenarios
// ============================================================================

const RATING_SCORE = { best: 100, acceptable: 70, poor: 35, unsafe: 0 };

export function getScenarioRun(userId, scenarioId) {
  return state.scenarioRuns[userId]?.[scenarioId] ?? null;
}

export function startScenarioRun(userId, scenarioId) {
  const scen = getScenarioById(scenarioId);
  if (!scen) return null;
  if (!state.scenarioRuns[userId]) state.scenarioRuns[userId] = {};
  const prevBest = state.scenarioRuns[userId][scenarioId]?.bestPercent ?? null;
  const prevClean = state.scenarioRuns[userId][scenarioId]?.cleanCompletions ?? 0;
  state.scenarioRuns[userId][scenarioId] = {
    scenarioId,
    currentNodeId: scen.start,
    choices: [],
    completed: false,
    unsafeEnded: false,
    lastPercent: null,
    bestPercent: prevBest,
    cleanCompletions: prevClean,
    startedAt: new Date().toISOString(),
  };
  recordActiveToday(userId);
  notify();
  return state.scenarioRuns[userId][scenarioId];
}

export function submitScenarioChoice(userId, scenarioId, nodeId, choiceId) {
  const scen = getScenarioById(scenarioId);
  const run = state.scenarioRuns[userId]?.[scenarioId];
  if (!scen || !run) return null;
  const node = scen.nodes.find((n) => n.id === nodeId);
  const choice = node?.choices?.find((c) => c.id === choiceId);
  if (!node || !choice) return null;

  run.choices.push({
    nodeId,
    situation: node.situation,
    choiceId: choice.id,
    choiceText: choice.text,
    rating: choice.rating,
    feedback: choice.feedback,
    lessonId: choice.lessonId ?? null,
  });

  if (choice.rating === 'unsafe') {
    run.unsafeEnded = true;
    run.completed = true;
    run.currentNodeId = null;
    run.lastPercent = 0;
    run.bestPercent = run.bestPercent ?? 0;
    run.completedAt = new Date().toISOString();
  } else {
    const nextNode = scen.nodes.find((n) => n.id === choice.next);
    if (!nextNode || !nextNode.choices || nextNode.choices.length === 0) {
      run.currentNodeId = nextNode ? nextNode.id : null;
      run.completed = true;
      const sum = run.choices.reduce((acc, c) => acc + (RATING_SCORE[c.rating] ?? 0), 0);
      const pct = Math.round(sum / Math.max(1, run.choices.length));
      run.lastPercent = pct;
      run.bestPercent = Math.max(run.bestPercent ?? 0, pct);
      if (!run.choices.some((c) => c.rating === 'unsafe')) {
        run.cleanCompletions = (run.cleanCompletions ?? 0) + 1;
      }
      run.completedAt = new Date().toISOString();
    } else {
      run.currentNodeId = nextNode.id;
    }
  }
  recordActiveToday(userId);
  notify();
  return run;
}

// ============================================================================
// Assessments & Grading
// ============================================================================

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function drawQuestions(assessment) {
  const bank = assessment.bank ?? [];
  const rule = assessment.drawRule ?? { count: Math.min(16, bank.length), perTopicMin: 1, include: [] };
  const picked = [];
  const usedIds = new Set();

  for (const incId of rule.include ?? []) {
    const q = bank.find((b) => b.id === incId);
    if (q && !usedIds.has(q.id)) {
      picked.push(q);
      usedIds.add(q.id);
    }
  }

  const byTopic = new Map();
  for (const q of bank) {
    if (!byTopic.has(q.topic)) byTopic.set(q.topic, []);
    byTopic.get(q.topic).push(q);
  }

  const minPerTopic = rule.perTopicMin ?? 1;
  for (const [, list] of byTopic.entries()) {
    let added = picked.filter((p) => p.topic === list[0]?.topic).length;
    for (const q of shuffle(list)) {
      if (added >= minPerTopic) break;
      if (!usedIds.has(q.id)) {
        picked.push(q);
        usedIds.add(q.id);
        added++;
      }
    }
  }

  const targetCount = Math.min(rule.count ?? 16, bank.length);
  for (const q of shuffle(bank)) {
    if (picked.length >= targetCount) break;
    if (!usedIds.has(q.id)) {
      picked.push(q);
      usedIds.add(q.id);
    }
  }

  return shuffle(picked).map((q) => {
    if (q.type === 'ordering' && Array.isArray(q.items)) {
      return { ...q, shuffledItems: shuffle(q.items) };
    }
    return deepClone(q);
  });
}

export function getAssessmentEligibility(userId, pathId) {
  const ass = getAssessmentByPath(pathId);
  if (!ass) return { canStart: false, reason: 'missing', attempts: [] };
  const userAttempts = state.attempts
    .filter((a) => a.userId === userId && a.assessmentId === ass.id && !a.hiringCheckToken)
    .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));

  const inProgress = userAttempts.find((a) => !a.submittedAt && new Date(a.deadlineAt).getTime() > Date.now());
  if (inProgress) return { canStart: false, reason: 'in_progress', inProgress, attempts: userAttempts };

  const passed = userAttempts.find((a) => a.passed);
  if (passed) return { canStart: false, reason: 'passed', attempts: userAttempts };

  if (userAttempts.length >= ass.maxAttempts) {
    return { canStart: false, reason: 'max_attempts', attempts: userAttempts };
  }

  const last = userAttempts[0];
  if (last) {
    const endMs = new Date(last.submittedAt ?? last.deadlineAt).getTime();
    const waitUntil = endMs + ass.cooldownMinutes * 60000;
    if (Date.now() < waitUntil) {
      return { canStart: false, reason: 'cooldown', waitUntil, attempts: userAttempts };
    }
  }

  return { canStart: true, reason: null, attempts: userAttempts };
}

export function startAssessmentAttempt(userId, pathId, { hiringCheckToken = null } = {}) {
  const ass = getAssessmentByPath(pathId);
  if (!ass) throw new Error('Assessment not found.');
  const questions = drawQuestions(ass);
  const now = new Date();
  const initialAnswers = {};
  for (const q of questions) {
    if (q.type === 'ordering' && q.shuffledItems) {
      initialAnswers[q.id] = q.shuffledItems.map((it) => it.id);
    }
  }
  const attempt = {
    id: uid('att'),
    userId,
    assessmentId: ass.id,
    pathId,
    hiringCheckToken,
    questions,
    answers: initialAnswers,
    startedAt: now.toISOString(),
    deadlineAt: new Date(now.getTime() + ass.timeLimitMinutes * 60000).toISOString(),
    submittedAt: null,
    percent: null,
    passed: false,
    topics: {},
  };
  state.attempts.push(attempt);
  notify();
  return attempt;
}

export function saveAttemptAnswer(attemptId, questionId, answer) {
  const att = state.attempts.find((a) => a.id === attemptId);
  if (!att || att.submittedAt) return;
  att.answers[questionId] = answer;
  saveState();
}

export function gradeQuestion(q, ans) {
  if (ans === undefined || ans === null || ans === '') return { earned: 0, possible: 1, status: 'wrong' };
  if (q.type === 'single') {
    const ok = ans === q.correct;
    return { earned: ok ? 1 : 0, possible: 1, status: ok ? 'right' : 'wrong' };
  }
  if (q.type === 'multiple') {
    const chosen = new Set(Array.isArray(ans) ? ans : []);
    const right = new Set(Array.isArray(q.correct) ? q.correct : []);
    if (chosen.size === 0) return { earned: 0, possible: 1, status: 'wrong' };
    let hits = 0;
    let wrongPicks = 0;
    for (const id of chosen) {
      if (right.has(id)) hits++;
      else wrongPicks++;
    }
    if (hits === right.size && wrongPicks === 0) return { earned: 1, possible: 1, status: 'right' };
    if (hits > 0 && wrongPicks === 0) return { earned: Math.round((hits / right.size) * 100) / 100, possible: 1, status: 'partly' };
    return { earned: 0, possible: 1, status: 'wrong' };
  }
  if (q.type === 'ordering') {
    const expected = (q.items ?? []).map((it) => it.id);
    const given = Array.isArray(ans) ? ans : [];
    const ok = expected.length === given.length && expected.every((v, idx) => given[idx] === v);
    return { earned: ok ? 1 : 0, possible: 1, status: ok ? 'right' : 'wrong' };
  }
  if (q.type === 'numeric') {
    const val = Number(ans);
    if (!Number.isFinite(val)) return { earned: 0, possible: 1, status: 'wrong' };
    const tol = Number(q.tolerance ?? 0);
    const ok = Math.abs(val - Number(q.correct)) <= tol;
    return { earned: ok ? 1 : 0, possible: 1, status: ok ? 'right' : 'wrong' };
  }
  if (q.type === 'hotspot') {
    const reg = q.region;
    if (!reg || typeof ans !== 'object') return { earned: 0, possible: 1, status: 'wrong' };
    const inside = ans.x >= reg.x && ans.x <= reg.x + reg.w && ans.y >= reg.y && ans.y <= reg.y + reg.h;
    return { earned: inside ? 1 : 0, possible: 1, status: inside ? 'right' : 'wrong' };
  }
  if (q.type === 'label3d') {
    const ok = ans === q.part;
    return { earned: ok ? 1 : 0, possible: 1, status: ok ? 'right' : 'wrong' };
  }
  return { earned: 0, possible: 1, status: 'wrong' };
}

export function submitAttempt(attemptId) {
  const att = state.attempts.find((a) => a.id === attemptId);
  if (!att) throw new Error('Attempt not found.');
  if (att.submittedAt) return att;

  const ass = getAssessmentByPath(att.pathId);
  const path = getPathById(att.pathId);
  let totalEarned = 0;
  let totalPossible = 0;
  const topics = {};
  const questionResults = [];

  for (const q of att.questions) {
    const res = gradeQuestion(q, att.answers[q.id]);
    totalEarned += res.earned;
    totalPossible += res.possible;
    if (!topics[q.topic]) topics[q.topic] = { earned: 0, possible: 0, percent: 0 };
    topics[q.topic].earned += res.earned;
    topics[q.topic].possible += res.possible;
    questionResults.push({ id: q.id, ...res });
  }

  for (const [, tObj] of Object.entries(topics)) {
    tObj.percent = tObj.possible > 0 ? Math.round((tObj.earned / tObj.possible) * 1000) / 10 : 0;
  }

  const percent = totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 1000) / 10 : 0;
  let passMark = ass?.passMark ?? 70;

  if (att.hiringCheckToken) {
    const hc = state.hiringChecks.find((h) => h.token === att.hiringCheckToken);
    if (hc) {
      passMark = hc.passMark ?? passMark;
      hc.status = 'completed';
      hc.percent = percent;
      hc.passed = percent >= passMark;
      hc.completedAt = new Date().toISOString();
      hc.durationMinutes = Math.max(1, Math.round((Date.now() - new Date(att.startedAt).getTime()) / 60000));
    }
  }

  const passed = percent >= passMark;
  att.submittedAt = new Date().toISOString();
  att.percent = percent;
  att.passed = passed;
  att.topics = topics;
  att.questionResults = questionResults;

  if (passed && !att.hiringCheckToken && att.userId) {
    const user = state.users.find((u) => u.id === att.userId);
    const org = state.organisations.find((o) => o.id === user?.organisationId);
    const already = state.certificates.find((c) => c.userId === att.userId && c.pathId === att.pathId);
    if (!already) {
      state.certificates.push({
        verifyId: `TV-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        userId: att.userId,
        pathId: att.pathId,
        attemptId: att.id,
        learnerName: user?.name ?? 'Learner',
        organisationName: org?.name ?? 'TunnelVerse',
        pathTitle: path?.title ?? att.pathId,
        percent,
        issuedAt: att.submittedAt,
        draft: true,
      });
    }
    recordActiveToday(att.userId);
  }

  notify();
  return att;
}

// ============================================================================
// Gamification (XP, Levels, Streaks, Badges)
// ============================================================================

export function computeGamification(userId) {
  const rules = staticData.gamification?.rules ?? {
    xp: { lessonStep: 5, lessonComplete: 20, scenarioComplete: 30, scenarioScoreBonusMax: 20, assessmentPass: 100 },
    levels: { xpPerLevel: 500, names: ['Trainee', 'Driller', 'Shift lead', 'Tunnel master'] },
    streak: { freeSkipsPerWeek: 1, utcOffsetMinutes: 330 },
  };
  const allBadges = staticData.gamification?.badges ?? [];

  const progMap = state.lessonProgress[userId] ?? {};
  const lessonEntries = Object.values(progMap);
  const completedLessons = lessonEntries.filter((l) => Boolean(l.completedAt)).length;
  const totalStepsDone = lessonEntries.reduce((acc, l) => acc + (l.stepsDone ?? 0), 0);

  const runs = Object.values(state.scenarioRuns[userId] ?? {});
  const completedScenarios = runs.filter((r) => r.completed && !r.unsafeEnded);
  const scenarioXp = completedScenarios.reduce(
    (acc, r) => acc + rules.xp.scenarioComplete + Math.floor((Math.max(0, Math.min(100, r.bestPercent ?? 0)) / 100) * rules.xp.scenarioScoreBonusMax),
    0
  );

  const passedAssessments = state.attempts.filter((a) => a.userId === userId && a.passed);
  const xp =
    totalStepsDone * rules.xp.lessonStep +
    completedLessons * rules.xp.lessonComplete +
    scenarioXp +
    passedAssessments.length * rules.xp.assessmentPass;

  const xpPerLevel = rules.levels.xpPerLevel;
  const names = rules.levels.names;
  const level = Math.floor(xp / xpPerLevel) + 1;
  const levelName = names[Math.min(level, names.length) - 1] ?? names[0];
  const intoLevel = xp % xpPerLevel;
  const toNext = xpPerLevel - intoLevel;

  // Streak calculation from activityDays
  const days = [...new Set(state.activityDays[userId] ?? [])].sort().reverse();
  let streak = 0;
  if (days.length > 0) {
    streak = 1;
    for (let i = 1; i < days.length; i++) {
      const prev = new Date(days[i - 1]).getTime();
      const cur = new Date(days[i]).getTime();
      const diffDays = Math.round((prev - cur) / 86400000);
      if (diffDays <= 2) streak++;
      else break;
    }
  }

  const earnedMap = new Map();
  if (completedLessons >= 1) earnedMap.set('first-lesson', lessonEntries.find((l) => l.completedAt)?.completedAt);
  if (completedScenarios.length >= 1) earnedMap.set('first-scenario', completedScenarios[0]?.completedAt ?? new Date().toISOString());
  if (passedAssessments.some((a) => a.percent >= 100)) earnedMap.set('perfect-assessment', passedAssessments.find((a) => a.percent >= 100)?.submittedAt);
  if (streak >= 7) earnedMap.set('streak-7', new Date().toISOString());
  const anyPathComplete = state.content.paths.some((p) => getPathProgress(userId, p.id)?.finished);
  if (anyPathComplete) earnedMap.set('path-complete', new Date().toISOString());
  const totalClean = runs.reduce((acc, r) => acc + (r.cleanCompletions ?? 0), 0);
  if (totalClean >= 10) earnedMap.set('safety-first', new Date().toISOString());

  return {
    xp,
    thisWeekXp: Math.min(xp, 180 + completedLessons * 15),
    level,
    levelName,
    intoLevel,
    xpPerLevel,
    toNext,
    streak,
    bestStreak: Math.max(streak, days.length),
    badges: allBadges.map((b) => ({
      ...b,
      awardedAt: earnedMap.get(b.id) ?? null,
    })),
  };
}

// ============================================================================
// Employer, Teams, Org, Hiring & Reports
// ============================================================================

export function getVisibleOrgUsers(viewerUser, permission = 'view_team_results') {
  const scope = permissionScope(viewerUser?.roles, permission);
  if (!scope) return [];
  if (scope === 'global') return state.users.filter((u) => !u.deactivatedAt);
  if (scope === 'org') return state.users.filter((u) => u.organisationId === viewerUser.organisationId && !u.deactivatedAt);
  const managedTeamIds = new Set(
    (viewerUser.teamMemberships ?? []).filter((t) => t.manager).map((t) => t.id)
  );
  return state.users.filter(
    (u) =>
      !u.deactivatedAt &&
      u.organisationId === viewerUser.organisationId &&
      (u.teamMemberships ?? []).some((tm) => managedTeamIds.has(tm.id))
  );
}

export function getReadinessRows(viewerUser) {
  const visible = getVisibleOrgUsers(viewerUser, 'view_team_results');
  const nowMs = Date.now();
  return visible.map((u) => {
    const enrs = getUserEnrolments(u.id);
    const primaryEnr = enrs[0] ?? null;
    const path = primaryEnr ? getPathById(primaryEnr.pathId) : null;
    const prog = primaryEnr ? getPathProgress(u.id, primaryEnr.pathId) : null;
    const cert = state.certificates.find((c) => c.userId === u.id && (!primaryEnr || c.pathId === primaryEnr.pathId));
    const userAttempts = state.attempts.filter((a) => a.userId === u.id && a.submittedAt);
    const bestScore = userAttempts.length > 0 ? Math.max(...userAttempts.map((a) => a.percent ?? 0)) : null;

    let status = 'none';
    if (primaryEnr) {
      if (cert) status = 'ready';
      else if (primaryEnr.dueAt && new Date(primaryEnr.dueAt).getTime() < nowMs) status = 'overdue';
      else if ((prog?.doneLessons ?? 0) > 0) status = 'in_progress';
      else status = 'not_started';
    }

    const teamObj = state.teams.find((tm) => u.teamMemberships?.some((m) => m.id === tm.id));
    const projectObj = state.projects.find((pr) => u.projectIds?.includes(pr.id));
    const lastProg = Object.values(state.lessonProgress[u.id] ?? {}).sort(
      (a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
    )[0];

    return {
      user: u,
      team: teamObj ?? null,
      project: projectObj ?? null,
      path,
      enrolment: primaryEnr,
      progressPercent: prog?.percent ?? 0,
      doneLessons: prog?.doneLessons ?? 0,
      totalLessons: prog?.totalLessons ?? 0,
      dueAt: primaryEnr?.dueAt ?? null,
      bestScore,
      status,
      certificate: cert ?? null,
      lastActiveAt: lastProg?.updatedAt ?? null,
    };
  });
}

export function assignTraining(actor, { pathId, targetType, targetId, dueAt }) {
  const path = getPathById(pathId);
  if (!path) throw new Error('Select a learning path.');
  let targetUsers = [];
  let targetName = targetId;

  if (targetType === 'team') {
    const team = state.teams.find((tm) => tm.id === targetId);
    targetName = team?.name ?? targetId;
    targetUsers = state.users.filter((u) => !u.deactivatedAt && u.teamMemberships?.some((m) => m.id === targetId));
  } else if (targetType === 'project') {
    const proj = state.projects.find((p) => p.id === targetId);
    targetName = proj?.name ?? targetId;
    targetUsers = state.users.filter((u) => !u.deactivatedAt && u.projectIds?.includes(targetId));
  } else {
    const usr = state.users.find((u) => u.id === targetId && !u.deactivatedAt);
    targetName = usr?.name ?? targetId;
    if (usr) targetUsers = [usr];
  }

  for (const u of targetUsers) {
    const existing = state.enrolments.find((e) => e.userId === u.id && e.pathId === pathId);
    if (existing) {
      existing.dueAt = dueAt || existing.dueAt;
    } else {
      state.enrolments.push({
        id: uid('enr'),
        userId: u.id,
        pathId,
        dueAt: dueAt || null,
        assignedBy: actor.id,
        createdAt: new Date().toISOString(),
      });
    }
    if (!state.notifications[u.id]) state.notifications[u.id] = [];
    state.notifications[u.id].unshift({
      id: uid('notif'),
      text: `Assigned learning path: ${path.title}${dueAt ? ` (due ${dueAt.slice(0, 10)})` : ''}.`,
      createdAt: new Date().toISOString(),
    });
  }

  state.assignments.unshift({
    id: uid('assign'),
    organisationId: actor.organisationId,
    pathId,
    targetType,
    targetId,
    targetName,
    dueAt: dueAt || null,
    createdBy: actor.id,
    createdAt: new Date().toISOString(),
  });

  state.auditLog.unshift({
    id: uid('audit'),
    organisationId: actor.organisationId,
    actorId: actor.id,
    actorName: actor.name,
    action: 'assignment.created',
    target: targetName,
    createdAt: new Date().toISOString(),
  });

  notify();
  return targetUsers.length;
}

export function createInvite(actor, { name, contact, role, teamId, jobTitle, employeeId }) {
  const token = uid('inv');
  const inv = {
    id: token,
    token,
    organisationId: actor.organisationId,
    name: name.trim(),
    contact: contact.trim(),
    role: role || 'learner',
    teamId: teamId || null,
    jobTitle: jobTitle?.trim() || '',
    employeeId: employeeId?.trim() || '',
    createdAt: new Date().toISOString(),
    expiresAt: addDaysIso(14),
    usedAt: null,
  };
  state.invites.unshift(inv);
  state.auditLog.unshift({
    id: uid('audit'),
    organisationId: actor.organisationId,
    actorId: actor.id,
    actorName: actor.name,
    action: 'invite.sent',
    target: inv.contact,
    createdAt: new Date().toISOString(),
  });
  notify();
  return inv;
}

export function resendInvite(actor, inviteId) {
  const inv = state.invites.find((i) => i.id === inviteId);
  if (!inv) return;
  inv.expiresAt = addDaysIso(14);
  state.auditLog.unshift({
    id: uid('audit'),
    organisationId: actor.organisationId,
    actorId: actor.id,
    actorName: actor.name,
    action: 'invite.resent',
    target: inv.contact,
    createdAt: new Date().toISOString(),
  });
  notify();
}

export function changeUserRoles(actor, userId, newRoles) {
  const u = state.users.find((x) => x.id === userId);
  if (!u || newRoles.length === 0) return;
  u.roles = [...newRoles];
  state.auditLog.unshift({
    id: uid('audit'),
    organisationId: actor.organisationId,
    actorId: actor.id,
    actorName: actor.name,
    action: 'user.roles_changed',
    target: u.name,
    createdAt: new Date().toISOString(),
  });
  notify();
}

export function removeUser(actor, userId) {
  const u = state.users.find((x) => x.id === userId);
  if (!u || u.id === actor.id) return;
  u.deactivatedAt = new Date().toISOString();
  state.auditLog.unshift({
    id: uid('audit'),
    organisationId: actor.organisationId,
    actorId: actor.id,
    actorName: actor.name,
    action: 'user.removed',
    target: u.name,
    createdAt: new Date().toISOString(),
  });
  notify();
}

export function importPeopleRows(actor, rows) {
  const errors = [];
  let invited = 0;
  const seen = new Set();

  rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const name = (row.name || '').trim();
    const email = (row.email || '').trim();
    const phone = (row.phone || '').trim();
    const contact = email || phone;
    if (!name) {
      errors.push({ row: rowNum, message: 'name: Name is required' });
      return;
    }
    if (!contact) {
      errors.push({ row: rowNum, message: 'Give an email or a phone number' });
      return;
    }
    if (seen.has(contact.toLowerCase())) {
      errors.push({ row: rowNum, message: `${contact} appears more than once in the file` });
      return;
    }
    seen.add(contact.toLowerCase());
    const team = state.teams.find((t) => t.name.toLowerCase() === (row.team || '').toLowerCase());
    createInvite(actor, {
      name,
      contact,
      role: row.role || 'learner',
      teamId: team?.id ?? null,
      jobTitle: row.job_title || '',
      employeeId: row.employee_id || '',
    });
    invited++;
  });

  if (invited > 0) {
    state.auditLog.unshift({
      id: uid('audit'),
      organisationId: actor.organisationId,
      actorId: actor.id,
      actorName: actor.name,
      action: 'users.imported',
      target: `${invited} people`,
      createdAt: new Date().toISOString(),
    });
    notify();
  }
  return { invited, total: rows.length, errors };
}

export function createHiringCheck(actor, { pathId, candidateName, contact, passMark }) {
  const token = uid('chk');
  const check = {
    token,
    organisationId: actor.organisationId,
    organisationName: actor.organisation,
    pathId,
    candidateName: candidateName.trim(),
    contact: contact.trim(),
    passMark: Math.max(40, Math.min(100, Number(passMark) || 70)),
    status: 'waiting',
    percent: null,
    passed: false,
    durationMinutes: null,
    createdAt: new Date().toISOString(),
    deletesAt: addDaysIso(30),
  };
  state.hiringChecks.unshift(check);
  notify();
  return check;
}

export function updateOrgSettings(orgId, patch) {
  const org = state.organisations.find((o) => o.id === orgId);
  if (!org) return;
  Object.assign(org, patch);
  notify();
}

export function reportStepError(lessonId, stepId, message) {
  state.errorReports.unshift({
    id: uid('rep'),
    lessonId,
    stepId,
    message: message.trim(),
    status: 'open',
    createdAt: new Date().toISOString(),
  });
  notify();
}

// ============================================================================
// Content Studio & Review (Live Editable CMS)
// ============================================================================

export function saveLessonEdit(moduleId, lessonId, patch, actorName = 'Editor') {
  const mod = getModuleById(moduleId);
  if (!mod) throw new Error('Module not found');
  const idx = mod.lessons.findIndex((l) => l.id === lessonId);
  if (idx < 0) throw new Error('Lesson not found');
  mod.lessons[idx] = { ...deepClone(mod.lessons[idx]), ...deepClone(patch) };

  const draftId = `draft-lesson-${lessonId}`;
  const existing = state.drafts.find((d) => d.id === draftId);
  if (existing) {
    existing.title = mod.lessons[idx].title;
    existing.updatedAt = new Date().toISOString();
    existing.updatedBy = actorName;
    existing.status = 'draft';
    existing.payload = deepClone(mod.lessons[idx]);
  } else {
    state.drafts.unshift({
      id: draftId,
      kind: 'lesson',
      targetId: lessonId,
      parentId: moduleId,
      title: mod.lessons[idx].title,
      status: 'draft',
      updatedBy: actorName,
      updatedAt: new Date().toISOString(),
      payload: deepClone(mod.lessons[idx]),
    });
  }
  notify();
  return mod.lessons[idx];
}

export function createLessonInModule(moduleId, title, objective) {
  const mod = getModuleById(moduleId);
  if (!mod) throw new Error('Module not found');
  const slug = `${moduleId}--${mod.lessons.length + 1}-${Date.now().toString(36).slice(-3)}`;
  const lesson = {
    id: slug,
    title: title.trim(),
    objective: objective.trim(),
    content: {
      draft: true,
      sources: [],
      steps: [
        {
          id: 'intro',
          type: 'text',
          title: title.trim(),
          body: `Objective: ${objective.trim()}\n\nEdit this step in Content Studio or data/modules.json.`,
        },
      ],
    },
  };
  mod.lessons.push(lesson);
  notify();
  return lesson;
}

export function deleteLessonInModule(moduleId, lessonId) {
  const mod = getModuleById(moduleId);
  if (!mod || mod.lessons.length <= 1) return false;
  mod.lessons = mod.lessons.filter((l) => l.id !== lessonId);
  notify();
  return true;
}

export function saveScenarioEdit(scenarioId, updatedScenario, actorName = 'Editor') {
  const idx = state.content.scenarios.findIndex((s) => s.id === scenarioId);
  if (idx < 0) throw new Error('Scenario not found');
  state.content.scenarios[idx] = deepClone(updatedScenario);
  const draftId = `draft-scenario-${scenarioId}`;
  const existing = state.drafts.find((d) => d.id === draftId);
  if (existing) {
    existing.title = updatedScenario.title;
    existing.updatedAt = new Date().toISOString();
    existing.updatedBy = actorName;
    existing.status = 'draft';
  } else {
    state.drafts.unshift({
      id: draftId,
      kind: 'scenario',
      targetId: scenarioId,
      title: updatedScenario.title,
      status: 'draft',
      updatedBy: actorName,
      updatedAt: new Date().toISOString(),
    });
  }
  notify();
}

export function savePathEdit(pathId, updatedPath) {
  const idx = state.content.paths.findIndex((p) => p.id === pathId);
  if (idx < 0) throw new Error('Path not found');
  state.content.paths[idx] = deepClone(updatedPath);
  notify();
}

export function saveAssessmentEdit(assessmentId, updatedAssessment) {
  const idx = state.content.assessments.findIndex((a) => a.id === assessmentId);
  if (idx < 0) throw new Error('Assessment not found');
  state.content.assessments[idx] = deepClone(updatedAssessment);
  notify();
}

export function saveModelEdit(modelId, updatedModel) {
  const idx = state.content.models.findIndex((m) => m.id === modelId);
  if (idx < 0) throw new Error('Model not found');
  state.content.models[idx] = deepClone(updatedModel);
  notify();
}

export function updateDraftStatus(draftId, status, reviewerNote = '') {
  const d = state.drafts.find((x) => x.id === draftId);
  if (!d) return;
  d.status = status;
  d.reviewerNote = reviewerNote;
  d.reviewedAt = new Date().toISOString();
  if (status === 'approved' && d.kind === 'lesson') {
    const info = getLessonWithModule(d.targetId);
    if (info) info.lesson.content.draft = false;
  }
  notify();
}

export function resolveErrorReport(reportId) {
  const rep = state.errorReports.find((r) => r.id === reportId);
  if (rep) {
    rep.status = 'resolved';
    notify();
  }
}

export async function saveDatasetToDisk(datasetName) {
  const map = {
    paths: state.content.paths,
    modules: state.content.modules,
    assessments: state.content.assessments,
    scenarios: state.content.scenarios,
    models: { generatedBy: staticData.models.generatedBy, models: state.content.models },
  };
  const payload = map[datasetName];
  if (!payload) throw new Error(`Unknown dataset: ${datasetName}`);
  const res = await fetch(`/__dev/save?name=${encodeURIComponent(datasetName)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload, null, 2),
  });
  if (!res.ok) throw new Error('Disk save endpoint not active; use Export JSON instead.');
  return true;
}

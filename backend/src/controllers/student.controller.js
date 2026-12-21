import { badRequest } from '../utils/http-error.js';
import { requireUuid, parsePagination, parseInteger } from '../utils/validate.js';
import * as student from '../services/student.service.js';

const uid = (req) => req.auth.id;
const body = (req) => (req.body && typeof req.body === 'object' ? req.body : {});

export async function putBookmark(req, res) {
  const { created, bookmark } = await student.addBookmark(uid(req), requireUuid(req.params.resourceId, 'resource id'));
  res.status(created ? 201 : 200).json({ bookmark });
}
export async function deleteBookmark(req, res) {
  await student.removeBookmark(uid(req), requireUuid(req.params.resourceId, 'resource id'));
  res.status(204).end();
}
export const bookmarks = async (req, res) => res.json(await student.listBookmarks(uid(req), parsePagination(req.query)));
export const downloads = async (req, res) => res.json(await student.listDownloads(uid(req), parsePagination(req.query)));
export const views = async (req, res) => res.json(await student.listViews(uid(req), parsePagination(req.query)));

export async function startView(req, res) {
  const { created, view } = await student.startView(uid(req), requireUuid(body(req).resourceId, 'resource id'));
  res.status(created ? 201 : 200).json({ view });
}
export async function updateView(req, res) {
  const seconds = parseInteger(body(req).durationSeconds, 'durationSeconds', { min: 0, max: 86400 });
  res.json({ view: await student.updateViewDuration(uid(req), requireUuid(req.params.id, 'view id'), seconds) });
}

export async function startSession(req, res) {
  const { created, session } = await student.startSession(uid(req));
  res.status(created ? 201 : 200).json({ session });
}
export async function heartbeat(req, res) {
  const seconds = parseInteger(body(req).activeSeconds, 'activeSeconds', { min: 0, max: 86400 });
  res.json({ session: await student.heartbeatSession(uid(req), requireUuid(req.params.id, 'session id'), seconds) });
}
export async function endSession(req, res) {
  res.json({ session: await student.endSession(uid(req), requireUuid(req.params.id, 'session id')) });
}

export async function leaderboard(req, res) {
  const period = req.query.period === undefined ? 'week' : req.query.period;
  if (!student.LEADERBOARD_PERIODS.includes(period)) throw badRequest(`period must be one of: ${student.LEADERBOARD_PERIODS.join(', ')}`);
  const { limit } = parsePagination({ limit: req.query.limit }, { defaultLimit: 20, maxLimit: 100 });
  res.json(await student.getLeaderboard(uid(req), period, limit));
}
export const getPreferences = async (req, res) => res.json(await student.getPreferences(uid(req)));
export async function patchPreferences(req, res) {
  if (typeof body(req).leaderboardOptOut !== 'boolean') throw badRequest('leaderboardOptOut must be true or false');
  res.json(await student.setLeaderboardOptOut(uid(req), body(req).leaderboardOptOut));
}

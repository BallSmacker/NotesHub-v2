import { http, safeId } from './http.js';

// Everything here is scoped to the signed-in user by the server.

export async function listBookmarks({ page, limit } = {}) {
  const { data } = await http.get('/me/bookmarks', { params: { page, limit } });
  return data; // { bookmarks, pagination }
}

// Idempotent: saving an existing bookmark is harmless.
export async function saveBookmark(resourceId) {
  const { data } = await http.put(`/me/bookmarks/${safeId(resourceId)}`);
  return data.bookmark;
}

export async function removeBookmark(resourceId) {
  await http.delete(`/me/bookmarks/${safeId(resourceId)}`);
}

export async function listDownloads({ page, limit } = {}) {
  const { data } = await http.get('/me/downloads', { params: { page, limit } });
  return data; // { downloads, pagination }
}

export async function listViews({ page, limit } = {}) {
  const { data } = await http.get('/me/views', { params: { page, limit } });
  return data; // { views, pagination }
}

// Reading and session tracking. The reader screen is not built yet; these are ready for it.
export async function startView(resourceId) {
  const { data } = await http.post('/me/views', { resourceId });
  return data.view;
}

export async function updateView(viewId, durationSeconds) {
  const { data } = await http.patch(`/me/views/${safeId(viewId)}`, { durationSeconds });
  return data.view;
}

export async function startSession() {
  const { data } = await http.post('/me/sessions');
  return data.session;
}

export async function sendHeartbeat(sessionId, activeSeconds) {
  const { data } = await http.post(`/me/sessions/${safeId(sessionId)}/heartbeat`, { activeSeconds });
  return data.session;
}

export async function endSession(sessionId) {
  const { data } = await http.post(`/me/sessions/${safeId(sessionId)}/end`);
  return data.session;
}

export async function getPreferences() {
  const { data } = await http.get('/me/preferences');
  return data; // { leaderboardOptOut }
}

export async function setLeaderboardOptOut(leaderboardOptOut) {
  const { data } = await http.patch('/me/preferences', { leaderboardOptOut });
  return data;
}

export async function getLeaderboard({ period, limit } = {}) {
  const { data } = await http.get('/leaderboard', { params: { period, limit } });
  return data; // leaderboard entries and the current user's position
}

export async function listNotifications({ page, limit, unread } = {}) {
  const { data } = await http.get('/me/notifications', { params: { page, limit, unread } });
  return data; // { notifications, unreadCount, pagination }
}

export async function getUnreadCount() {
  const { data } = await http.get('/me/notifications/unread-count');
  return data.unreadCount;
}

export async function markNotificationRead(notificationId) {
  await http.patch(`/me/notifications/${safeId(notificationId)}/read`);
}

export async function markAllNotificationsRead() {
  const { data } = await http.post('/me/notifications/read-all');
  return data.updated;
}

export async function deleteNotification(notificationId) {
  await http.delete(`/me/notifications/${safeId(notificationId)}`);
}

export async function listPushSubscriptions() {
  const { data } = await http.get('/me/push-subscriptions');
  return data.subscriptions;
}

export async function addPushSubscription({ provider, token, deviceName }) {
  const { data } = await http.post('/me/push-subscriptions', { provider, token, deviceName });
  return data.subscription;
}

export async function removePushSubscription(subscriptionId) {
  await http.delete(`/me/push-subscriptions/${safeId(subscriptionId)}`);
}

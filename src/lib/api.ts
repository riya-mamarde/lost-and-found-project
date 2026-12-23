import type { ApiResponse, BackendMode, CreateItemPayload, ItemStatus, LostFoundItem } from './types';
import { toBackendBtId } from './utils';
import {
  wsAddComment,
  wsAdminDeleteComment,
  wsAdminDeleteItem,
  wsAdminSetStatus,
  wsCreateItem,
  wsListItems,
  wsReportItem,
  wsResolveItem,
  wsToggleLike,
} from './workspace';

export interface BackendContext {
  mode: BackendMode;
  apiUrl: string;
  accessToken: string | null;
  spreadsheetId: string | null;
}

export function getEnvApiUrl(): string {
  const raw = import.meta.env.VITE_API_URL;
  return typeof raw === 'string' ? raw.trim() : '';
}

async function postAppsScript<T = unknown>(
  apiUrl: string,
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<ApiResponse<T>> {
  if (!apiUrl) {
    throw new Error('Missing Apps Script Web App URL (VITE_API_URL). Please configure it to connect.');
  }
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    throw new Error(`Network error (${res.status}). Please try again.`);
  }

  let data: ApiResponse<T>;
  try {
    data = (await res.json()) as ApiResponse<T>;
  } catch {
    throw new Error('Invalid response from server. Check that the Web App URL is deployed for "Anyone".');
  }

  if (!data.ok) {
    throw new Error(data.error || 'Request failed. Please try again.');
  }
  return data;
}

function requireWorkspace(ctx: BackendContext): { token: string; sheetId: string } {
  if (!ctx.accessToken) {
    throw new Error('Please sign in with Google to access Google Sheets and Google Drive.');
  }
  if (!ctx.spreadsheetId) {
    throw new Error('Please create or connect a Campus Lost & Found Google Sheet first.');
  }
  return { token: ctx.accessToken, sheetId: ctx.spreadsheetId };
}

export async function apiLogin(
  ctx: BackendContext,
  studentId: string
): Promise<{ isAdmin: boolean }> {
  const normalized = toBackendBtId(studentId);
  if (ctx.mode === 'apps_script') {
    const res = await postAppsScript(ctx.apiUrl, {
      action: 'login',
      studentId: normalized,
    });
    return { isAdmin: Boolean(res.isAdmin) };
  }
  // Direct Google Workspace mode: "ADMIN" opens admin view; valid BT IDs open student view
  return { isAdmin: normalized === 'ADMIN' || normalized.startsWith('ADMIN') };
}

export async function apiListItems(
  ctx: BackendContext,
  studentId: string,
  signal?: AbortSignal
): Promise<LostFoundItem[]> {
  const normalized = toBackendBtId(studentId);
  if (ctx.mode === 'apps_script') {
    const res = await postAppsScript(ctx.apiUrl, { action: 'list', studentId: normalized }, signal);
    return res.items ?? [];
  }
  const { token, sheetId } = requireWorkspace(ctx);
  return wsListItems(token, sheetId, normalized, false);
}

export async function apiCreateItem(
  ctx: BackendContext,
  studentId: string,
  payload: CreateItemPayload
): Promise<void> {
  const normalized = toBackendBtId(studentId);
  if (ctx.mode === 'apps_script') {
    await postAppsScript(ctx.apiUrl, {
      action: 'create',
      studentId: normalized,
      ...payload,
    });
    return;
  }
  const { token, sheetId } = requireWorkspace(ctx);
  await wsCreateItem(token, sheetId, payload, normalized);
}

export async function apiToggleLike(
  ctx: BackendContext,
  studentId: string,
  itemId: string
): Promise<void> {
  const normalized = toBackendBtId(studentId);
  if (ctx.mode === 'apps_script') {
    await postAppsScript(ctx.apiUrl, { action: 'like', studentId: normalized, id: itemId });
    return;
  }
  const { token, sheetId } = requireWorkspace(ctx);
  await wsToggleLike(token, sheetId, itemId, normalized);
}

export async function apiAddComment(
  ctx: BackendContext,
  studentId: string,
  itemId: string,
  name: string,
  text: string
): Promise<void> {
  const normalized = toBackendBtId(studentId);
  if (ctx.mode === 'apps_script') {
    await postAppsScript(ctx.apiUrl, {
      action: 'comment',
      studentId: normalized,
      id: itemId,
      name,
      text,
    });
    return;
  }
  const { token, sheetId } = requireWorkspace(ctx);
  await wsAddComment(token, sheetId, itemId, name, text, normalized);
}

export async function apiReportItem(
  ctx: BackendContext,
  studentId: string,
  itemId: string
): Promise<void> {
  const normalized = toBackendBtId(studentId);
  if (ctx.mode === 'apps_script') {
    await postAppsScript(ctx.apiUrl, { action: 'report', studentId: normalized, id: itemId });
    return;
  }
  const { token, sheetId } = requireWorkspace(ctx);
  await wsReportItem(token, sheetId, itemId);
}

export async function apiResolveItem(
  ctx: BackendContext,
  studentId: string,
  itemId: string,
  pin: string
): Promise<void> {
  const normalized = toBackendBtId(studentId);
  if (ctx.mode === 'apps_script') {
    await postAppsScript(ctx.apiUrl, { action: 'resolve', studentId: normalized, id: itemId, pin });
    return;
  }
  const { token, sheetId } = requireWorkspace(ctx);
  await wsResolveItem(token, sheetId, itemId, pin);
}

export async function apiNotifyPoster(
  ctx: BackendContext,
  studentId: string,
  itemId: string,
  name: string,
  email: string,
  text: string
): Promise<{ sentViaEmail: boolean }> {
  const normalized = toBackendBtId(studentId);
  if (ctx.mode === 'apps_script') {
    await postAppsScript(ctx.apiUrl, {
      action: 'notify',
      studentId: normalized,
      id: itemId,
      name,
      email,
      text,
    });
    return { sentViaEmail: true };
  }
  // Direct Sheets mode does not have MailApp server access; log as a comment with contact info
  // and let the UI offer a direct mailto link as well.
  const { token, sheetId } = requireWorkspace(ctx);
  const message = `[Contact notice from ${email}] ${text}`;
  await wsAddComment(token, sheetId, itemId, name || 'Student', message, normalized);
  return { sentViaEmail: false };
}

export async function apiAdminList(
  ctx: BackendContext,
  adminKey: string,
  signal?: AbortSignal
): Promise<LostFoundItem[]> {
  if (ctx.mode === 'apps_script') {
    const res = await postAppsScript(ctx.apiUrl, { action: 'adminList', key: adminKey }, signal);
    return res.items ?? [];
  }
  const { token, sheetId } = requireWorkspace(ctx);
  return wsListItems(token, sheetId, '', true);
}

export async function apiAdminStatus(
  ctx: BackendContext,
  adminKey: string,
  itemId: string,
  status: ItemStatus
): Promise<void> {
  if (ctx.mode === 'apps_script') {
    await postAppsScript(ctx.apiUrl, { action: 'adminStatus', key: adminKey, id: itemId, status });
    return;
  }
  const { token, sheetId } = requireWorkspace(ctx);
  await wsAdminSetStatus(token, sheetId, itemId, status);
}

export async function apiAdminDeleteItem(
  ctx: BackendContext,
  adminKey: string,
  itemId: string
): Promise<void> {
  if (ctx.mode === 'apps_script') {
    await postAppsScript(ctx.apiUrl, { action: 'adminDelete', key: adminKey, id: itemId });
    return;
  }
  const { token, sheetId } = requireWorkspace(ctx);
  await wsAdminDeleteItem(token, sheetId, itemId);
}

export async function apiAdminDeleteComment(
  ctx: BackendContext,
  adminKey: string,
  commentId: string
): Promise<void> {
  if (ctx.mode === 'apps_script') {
    await postAppsScript(ctx.apiUrl, { action: 'adminDeleteComment', key: adminKey, id: commentId });
    return;
  }
  const { token, sheetId } = requireWorkspace(ctx);
  await wsAdminDeleteComment(token, sheetId, commentId);
}

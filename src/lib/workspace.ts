import {
  COMMENT_COLUMNS,
  ITEM_COLUMNS,
  type CreateItemPayload,
  type ItemComment,
  type ItemStatus,
  type LostFoundItem,
  type SheetMetadata,
} from './types';
import {
  extractDriveFileId,
  sanitizeFormulaCell,
  unescapeSheetCell,
} from './utils';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const DEFAULT_SHEET_NAME = 'Campus Lost & Found DB';

export class WorkspaceAuthError extends Error {
  constructor(message = 'Your Google session expired. Please sign in again.') {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

async function googleFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    throw new WorkspaceAuthError();
  }
  if (!res.ok) {
    let message = `Google API error (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

function sheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
}

function parseItemRow(
  row: unknown[],
  rowNumber: number
): {
  rowNumber: number;
  id: string;
  type: 'lost' | 'found';
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  name: string;
  email: string;
  phone: string;
  holding: 'with_me' | 'submitted' | '';
  place: string;
  department: string;
  photo: string;
  status: ItemStatus;
  createdAt: string;
  studentId: string;
  pin: string;
  likedBy: string;
  flags: number;
} {
  const get = (col: (typeof ITEM_COLUMNS)[number]) => {
    const idx = ITEM_COLUMNS.indexOf(col);
    return row[idx] !== undefined ? unescapeSheetCell(row[idx]) : '';
  };

  const rawType = get('type');
  const rawStatus = get('status');
  const rawHolding = get('holding');

  return {
    rowNumber,
    id: get('id'),
    type: rawType === 'found' ? 'found' : 'lost',
    title: get('title'),
    category: get('category'),
    description: get('description'),
    location: get('location'),
    date: get('date'),
    name: get('name'),
    email: get('email'),
    phone: get('phone'),
    holding: rawHolding === 'with_me' || rawHolding === 'submitted' ? rawHolding : '',
    place: get('place'),
    department: get('department'),
    photo: get('photo'),
    status: rawStatus === 'returned' || rawStatus === 'hidden' ? rawStatus : 'open',
    createdAt: get('createdAt'),
    studentId: get('studentId'),
    pin: get('pin'),
    likedBy: get('likedBy'),
    flags: Number(get('flags')) || 0,
  };
}

function parseCommentRow(row: unknown[], rowNumber: number) {
  const get = (col: (typeof COMMENT_COLUMNS)[number]) => {
    const idx = COMMENT_COLUMNS.indexOf(col);
    return row[idx] !== undefined ? unescapeSheetCell(row[idx]) : '';
  };
  return {
    rowNumber,
    id: get('id'),
    itemId: get('itemId'),
    name: get('name'),
    text: get('text'),
    createdAt: get('createdAt'),
    studentId: get('studentId'),
  };
}

export async function findCampusSpreadsheet(
  accessToken: string
): Promise<SheetMetadata | null> {
  const q = encodeURIComponent(
    `name = '${DEFAULT_SHEET_NAME}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`
  );
  const data = await googleFetch<{ files?: Array<{ id: string; name: string }> }>(
    `${DRIVE_API}?q=${q}&fields=files(id,name)&orderBy=modifiedTime%20desc&pageSize=5`,
    accessToken
  );
  const first = data.files?.[0];
  if (!first) return null;
  return {
    spreadsheetId: first.id,
    title: first.name,
    url: sheetUrl(first.id),
  };
}

export async function createCampusSpreadsheet(
  accessToken: string,
  title = DEFAULT_SHEET_NAME
): Promise<SheetMetadata> {
  const created = await googleFetch<{ spreadsheetId: string; properties: { title: string } }>(
    SHEETS_API,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        properties: { title },
        sheets: [
          {
            properties: {
              title: 'Items',
              gridProperties: { frozenRowCount: 1 },
            },
          },
          {
            properties: {
              title: 'Comments',
              gridProperties: { frozenRowCount: 1 },
            },
          },
        ],
      }),
    }
  );

  const id = created.spreadsheetId;
  await ensureSchemaHeaders(accessToken, id);
  return {
    spreadsheetId: id,
    title: created.properties.title,
    url: sheetUrl(id),
  };
}

export async function connectExistingSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetMetadata> {
  const meta = await googleFetch<{
    spreadsheetId: string;
    properties: { title: string };
    sheets: Array<{ properties: { title: string; sheetId: number } }>;
  }>(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,properties.title,sheets.properties(title,sheetId)`, accessToken);

  const existingTitles = new Set(meta.sheets.map((s) => s.properties.title));
  const addRequests: Array<{ addSheet: { properties: { title: string; gridProperties: { frozenRowCount: number } } } }> = [];
  if (!existingTitles.has('Items')) {
    addRequests.push({
      addSheet: { properties: { title: 'Items', gridProperties: { frozenRowCount: 1 } } },
    });
  }
  if (!existingTitles.has('Comments')) {
    addRequests.push({
      addSheet: { properties: { title: 'Comments', gridProperties: { frozenRowCount: 1 } } },
    });
  }

  if (addRequests.length > 0) {
    await googleFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: addRequests }),
    });
  }

  await ensureSchemaHeaders(accessToken, spreadsheetId);

  return {
    spreadsheetId: meta.spreadsheetId,
    title: meta.properties.title,
    url: sheetUrl(meta.spreadsheetId),
  };
}

async function ensureSchemaHeaders(accessToken: string, spreadsheetId: string): Promise<void> {
  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: 'Items!A1:T1', values: [[...ITEM_COLUMNS]] },
          { range: 'Comments!A1:F1', values: [[...COMMENT_COLUMNS]] },
        ],
      }),
    }
  );
}

async function getSheetNumericIds(
  accessToken: string,
  spreadsheetId: string
): Promise<Record<string, number>> {
  const meta = await googleFetch<{
    sheets: Array<{ properties: { title: string; sheetId: number } }>;
  }>(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(title,sheetId)`, accessToken);
  const map: Record<string, number> = {};
  meta.sheets.forEach((s) => {
    map[s.properties.title] = s.properties.sheetId;
  });
  return map;
}

async function uploadPhotoToDrive(
  accessToken: string,
  base64Jpeg: string,
  fileName: string
): Promise<string> {
  const binary = atob(base64Jpeg);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: 'image/jpeg' });

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify({ name: fileName, mimeType: 'image/jpeg' })], {
      type: 'application/json',
    })
  );
  form.append('file', blob);

  const created = await googleFetch<{ id: string }>(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id`,
    accessToken,
    { method: 'POST', body: form }
  );

  // Set anyone-with-link reader permission so campus viewers can see the image
  try {
    await googleFetch(`${DRIVE_API}/${encodeURIComponent(created.id)}/permissions`, accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    });
  } catch (err) {
    console.warn('Could not set public link permission on Drive photo:', err);
  }

  return `https://drive.google.com/thumbnail?id=${created.id}&sz=w800`;
}

async function trashDriveFile(accessToken: string, photoUrl: string): Promise<void> {
  const fileId = extractDriveFileId(photoUrl);
  if (!fileId) return;
  try {
    await googleFetch(`${DRIVE_API}/${encodeURIComponent(fileId)}`, accessToken, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    });
  } catch (err) {
    console.warn('Could not trash Drive photo:', err);
  }
}

async function readRawTabs(accessToken: string, spreadsheetId: string) {
  const resp = await googleFetch<{
    valueRanges?: Array<{ values?: unknown[][] }>;
  }>(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchGet?ranges=Items!A2:T&ranges=Comments!A2:F`,
    accessToken
  );

  const itemRows = resp.valueRanges?.[0]?.values ?? [];
  const commentRows = resp.valueRanges?.[1]?.values ?? [];

  const items = itemRows
    .map((r, i) => parseItemRow(r, i + 2))
    .filter((x) => Boolean(x.id));
  const comments = commentRows
    .map((r, i) => parseCommentRow(r, i + 2))
    .filter((c) => Boolean(c.id));

  return { items, comments };
}

function columnIndexToLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

export async function wsListItems(
  accessToken: string,
  spreadsheetId: string,
  studentId: string,
  isAdmin: boolean
): Promise<LostFoundItem[]> {
  const { items, comments } = await readRawTabs(accessToken, spreadsheetId);
  return items
    .filter((x) => isAdmin || x.status !== 'hidden')
    .map((x) => {
      const likesList = x.likedBy.split(',').filter(Boolean);
      const itemComments: ItemComment[] = comments
        .filter((c) => c.itemId === x.id)
        .map((c) => ({
          id: c.id,
          name: c.name,
          text: c.text,
          createdAt: c.createdAt,
          ...(isAdmin ? { studentId: c.studentId } : {}),
        }));

      const mapped: LostFoundItem = {
        id: x.id,
        type: x.type,
        title: x.title,
        category: x.category,
        description: x.description,
        location: x.location,
        date: x.date,
        name: x.name,
        email: x.email,
        phone: x.phone,
        holding: x.holding,
        place: x.place,
        department: x.department,
        photo: x.photo,
        status: x.status,
        createdAt: x.createdAt,
        likes: likesList.length,
        liked: Boolean(studentId && likesList.includes(studentId)),
        comments: itemComments,
      };

      if (isAdmin) {
        mapped.studentId = x.studentId;
        mapped.flags = x.flags;
      }
      return mapped;
    })
    .reverse();
}

export async function wsCreateItem(
  accessToken: string,
  spreadsheetId: string,
  payload: CreateItemPayload,
  studentId: string
): Promise<void> {
  let photoUrl = '';
  if (payload.image) {
    photoUrl = await uploadPhotoToDrive(
      accessToken,
      payload.image,
      `campus-lf-${Date.now()}.jpg`
    );
  }

  const nowIso = new Date().toISOString();
  const id = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  const valuesMap: Record<(typeof ITEM_COLUMNS)[number], string> = {
    id,
    type: payload.type,
    title: sanitizeFormulaCell(payload.title.trim().slice(0, 500)),
    category: sanitizeFormulaCell(payload.category.trim()),
    description: sanitizeFormulaCell(payload.description.trim().slice(0, 500)),
    location: sanitizeFormulaCell(payload.location.trim()),
    date: payload.date.trim(),
    name: sanitizeFormulaCell(payload.name.trim().slice(0, 120)),
    email: sanitizeFormulaCell(payload.email.trim().slice(0, 180)),
    phone: sanitizeFormulaCell(payload.phone.trim()),
    holding: payload.type === 'found' ? payload.holding || 'with_me' : '',
    place: payload.type === 'found' && payload.holding === 'submitted' ? sanitizeFormulaCell(payload.place || '') : '',
    department:
      payload.type === 'found' && payload.holding === 'submitted'
        ? sanitizeFormulaCell(payload.department || '')
        : '',
    photo: photoUrl,
    status: 'open',
    createdAt: nowIso,
    studentId,
    pin: `'${payload.pin.trim()}`,
    likedBy: '',
    flags: '0',
  };

  const rowValues = ITEM_COLUMNS.map((col) => valuesMap[col]);

  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/Items!A:T:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [rowValues] }),
    }
  );
}

async function updateItemCell(
  accessToken: string,
  spreadsheetId: string,
  rowNumber: number,
  col: (typeof ITEM_COLUMNS)[number],
  value: string | number
): Promise<void> {
  const letter = columnIndexToLetter(ITEM_COLUMNS.indexOf(col));
  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/Items!${letter}${rowNumber}?valueInputOption=RAW`,
    accessToken,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [[value]] }),
    }
  );
}

export async function wsToggleLike(
  accessToken: string,
  spreadsheetId: string,
  itemId: string,
  studentId: string
): Promise<void> {
  const { items } = await readRawTabs(accessToken, spreadsheetId);
  const item = items.find((x) => x.id === itemId && x.status !== 'hidden');
  if (!item) throw new Error('Item not found.');

  const likes = item.likedBy.split(',').filter(Boolean);
  const next = likes.includes(studentId)
    ? likes.filter((x) => x !== studentId)
    : [...likes, studentId];
  await updateItemCell(accessToken, spreadsheetId, item.rowNumber, 'likedBy', next.join(','));
}

export async function wsAddComment(
  accessToken: string,
  spreadsheetId: string,
  itemId: string,
  name: string,
  text: string,
  studentId: string
): Promise<void> {
  const { items } = await readRawTabs(accessToken, spreadsheetId);
  const item = items.find((x) => x.id === itemId && x.status !== 'hidden');
  if (!item) throw new Error('Item not found.');

  const id = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  const row = [
    id,
    itemId,
    sanitizeFormulaCell(name.trim().slice(0, 100)),
    sanitizeFormulaCell(text.trim().slice(0, 500)),
    new Date().toISOString(),
    studentId,
  ];

  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/Comments!A:F:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [row] }),
    }
  );
}

export async function wsReportItem(
  accessToken: string,
  spreadsheetId: string,
  itemId: string
): Promise<void> {
  const { items } = await readRawTabs(accessToken, spreadsheetId);
  const item = items.find((x) => x.id === itemId && x.status !== 'hidden');
  if (!item) throw new Error('Item not found.');
  await updateItemCell(accessToken, spreadsheetId, item.rowNumber, 'flags', (item.flags || 0) + 1);
}

export async function wsResolveItem(
  accessToken: string,
  spreadsheetId: string,
  itemId: string,
  pin: string
): Promise<void> {
  const { items } = await readRawTabs(accessToken, spreadsheetId);
  const item = items.find((x) => x.id === itemId && x.status !== 'hidden');
  if (!item) throw new Error('Item not found.');
  if (String(pin).trim() !== String(item.pin).trim()) {
    throw new Error('Wrong PIN. Please check the 4-digit PIN set when posting.');
  }
  await updateItemCell(accessToken, spreadsheetId, item.rowNumber, 'status', 'returned');
}

export async function wsAdminSetStatus(
  accessToken: string,
  spreadsheetId: string,
  itemId: string,
  status: ItemStatus
): Promise<void> {
  const { items } = await readRawTabs(accessToken, spreadsheetId);
  const item = items.find((x) => x.id === itemId);
  if (!item) throw new Error('Item not found.');
  await updateItemCell(accessToken, spreadsheetId, item.rowNumber, 'status', status);
}

export async function wsAdminDeleteItem(
  accessToken: string,
  spreadsheetId: string,
  itemId: string
): Promise<void> {
  const { items, comments } = await readRawTabs(accessToken, spreadsheetId);
  const item = items.find((x) => x.id === itemId);
  if (!item) throw new Error('Item not found.');

  if (item.photo) {
    await trashDriveFile(accessToken, item.photo);
  }

  const sheetIds = await getSheetNumericIds(accessToken, spreadsheetId);
  const requests: Array<{
    deleteDimension: {
      range: { sheetId: number; dimension: 'ROWS'; startIndex: number; endIndex: number };
    };
  }> = [];

  // Delete associated comments from bottom up so row indexes remain valid
  const matchingComments = comments
    .filter((c) => c.itemId === itemId)
    .sort((a, b) => b.rowNumber - a.rowNumber);

  if (sheetIds.Comments !== undefined) {
    matchingComments.forEach((c) => {
      requests.push({
        deleteDimension: {
          range: {
            sheetId: sheetIds.Comments,
            dimension: 'ROWS',
            startIndex: c.rowNumber - 1,
            endIndex: c.rowNumber,
          },
        },
      });
    });
  }

  if (sheetIds.Items !== undefined) {
    requests.push({
      deleteDimension: {
        range: {
          sheetId: sheetIds.Items,
          dimension: 'ROWS',
          startIndex: item.rowNumber - 1,
          endIndex: item.rowNumber,
        },
      },
    });
  }

  if (requests.length > 0) {
    await googleFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests }),
    });
  }
}

export async function wsAdminDeleteComment(
  accessToken: string,
  spreadsheetId: string,
  commentId: string
): Promise<void> {
  const { comments } = await readRawTabs(accessToken, spreadsheetId);
  const target = comments.find((c) => c.id === commentId);
  if (!target) throw new Error('Comment not found.');

  const sheetIds = await getSheetNumericIds(accessToken, spreadsheetId);
  if (sheetIds.Comments === undefined) {
    throw new Error('Comments sheet tab not found.');
  }

  await googleFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId: sheetIds.Comments,
              dimension: 'ROWS',
              startIndex: target.rowNumber - 1,
              endIndex: target.rowNumber,
            },
          },
        },
      ],
    }),
  });
}

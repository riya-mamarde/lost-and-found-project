export type ItemType = 'lost' | 'found';
export type ItemStatus = 'open' | 'returned' | 'hidden';
export type HoldingOption = 'with_me' | 'submitted';
export type BackendMode = 'workspace' | 'apps_script';

export const CATEGORIES = [
  'Electronics',
  'ID Card',
  'Keys',
  'Wallet',
  'Books',
  'Clothing',
  'Bag',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const LOCATIONS = [
  'Main Library',
  'Canteen',
  'Academic Block',
  'Auditorium',
  'Parking Area',
  'Main Gate',
  'Hostel',
  'Sports Ground',
  'Other',
] as const;

export type CampusLocation = (typeof LOCATIONS)[number];

// Exact column schemas matching Code.gs
export const ITEM_COLUMNS = [
  'id',
  'type',
  'title',
  'category',
  'description',
  'location',
  'date',
  'name',
  'email',
  'phone',
  'holding',
  'place',
  'department',
  'photo',
  'status',
  'createdAt',
  'studentId',
  'pin',
  'likedBy',
  'flags',
] as const;

export const COMMENT_COLUMNS = [
  'id',
  'itemId',
  'name',
  'text',
  'createdAt',
  'studentId',
] as const;

export interface ItemComment {
  id: string;
  name: string;
  text: string;
  createdAt: string;
  studentId?: string; // Only present in Admin responses
}

export interface LostFoundItem {
  id: string;
  type: ItemType;
  title: string;
  category: string;
  description: string;
  location: string;
  date: string; // YYYY-MM-DD
  name: string;
  email: string;
  phone: string;
  holding: HoldingOption | '';
  place: string;
  department: string;
  photo: string;
  status: ItemStatus;
  createdAt: string; // ISO
  likes: number;
  liked: boolean;
  comments: ItemComment[];
  // Admin-only fields
  studentId?: string;
  flags?: number;
}

export interface CreateItemPayload {
  code: string;
  type: ItemType;
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  name: string;
  email: string;
  phone: string;
  pin: string;
  image: string; // base64 JPEG without data prefix
  holding?: HoldingOption | '';
  place?: string;
  department?: string;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  error?: string;
  items?: LostFoundItem[];
  isAdmin?: boolean;
  data?: T;
}

export interface SheetMetadata {
  spreadsheetId: string;
  title: string;
  url: string;
}

export interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => Promise<void> | void;
}

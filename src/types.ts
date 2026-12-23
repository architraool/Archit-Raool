export type ItemType = 'lost' | 'found';
export type ItemStatus = 'open' | 'returned' | 'hidden';
export type HoldingType = 'with_me' | 'submitted';

export type Category =
  | 'Electronics'
  | 'ID Card'
  | 'Keys'
  | 'Wallet'
  | 'Books'
  | 'Clothing'
  | 'Bag'
  | 'Other';

export type CampusLocation =
  | 'Main Library'
  | 'Canteen'
  | 'Academic Block'
  | 'Auditorium'
  | 'Parking Area'
  | 'Main Gate'
  | 'Hostel'
  | 'Sports Ground'
  | 'Other';

export interface ItemComment {
  id: string;
  name: string;
  text: string;
  createdAt: string;
  studentId?: string;
}

export interface Item {
  id: string;
  type: ItemType;
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  name: string;
  email: string;
  phone: string;
  holding: HoldingType | '';
  place: string;
  department: string;
  photo: string;
  status: ItemStatus;
  createdAt: string;
  likes: number;
  liked: boolean;
  comments: ItemComment[];
  studentId?: string;
  flags?: number;
}

export interface ApiResponse {
  ok: boolean;
  error?: string;
  items?: Item[];
  isAdmin?: boolean;
}

export interface CreateItemPayload {
  code: string;
  type: ItemType;
  title: string;
  category: Category;
  description: string;
  location: CampusLocation;
  date: string;
  name: string;
  email: string;
  phone: string;
  pin: string;
  image: string;
  holding: HoldingType | '';
  place: string;
  department: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export interface FilterState {
  search: string;
  type: 'all' | ItemType;
  category: 'all' | Category;
  date: string;
  location: 'all' | CampusLocation;
  status: 'all' | 'open' | 'returned';
}

export type StudentTab = 'home' | 'returned';

export type AdminStatFilter = 'all' | 'reported' | 'open' | 'returned' | 'hidden' | 'comments';
export type AdminSort = 'reported' | 'newest' | 'oldest' | 'liked';

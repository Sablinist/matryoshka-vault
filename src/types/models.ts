export type AccessLevel =
  | 'setup'
  | 'facade'
  | 'pin'
  | 'decoy'
  | 'vault-password'
  | 'vault';

export interface DecoyNote {
  id: string;
  title: string;
  body: string;
  commentCount: number;
  isGateway: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DecoyComment {
  id: string;
  noteId: string;
  body: string;
  createdAt: number;
}

export interface PrivateNote {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface VaultMedia {
  id: string;
  storedName: string;
  originalName: string;
  uri: string;
  mimeType: string;
  kind: 'image' | 'video';
  size: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  createdAt: number;
}

export interface MoodEntry {
  id: string;
  mood: string;
  createdAt: number;
}

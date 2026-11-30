export type SavedAccount = { id: string; label: string };

export type SavedResponse = {
  configured: boolean;
  account: SavedAccount | null;
  savedIds: string[];
  accessCode?: string;
};

export const MAX_SAVED = 1000;

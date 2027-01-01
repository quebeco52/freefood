export const LISTING_STATUSES = [
  'available',
  'reserved',
  'collected',
  'not_collected',
  'removed',
] as const;

export type ListingStatus = (typeof LISTING_STATUSES)[number];

export type AppUser = {
  id: number;
  auth0Id: string;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
};

export type SyncUserInput = {
  name: string;
  email: string;
};

export type Listing = {
  id: number;
  title: string;
  description: string;
  city: string;
  tags: string[];
  expiryDate: string;
  status: ListingStatus;
  userId: number;
  createdAt: string;
  updatedAt: string;
};

export type ListingFilters = {
  city?: string;
  tag?: string;
  q?: string;
};

export type CreateListingInput = {
  title: string;
  description: string;
  city: string;
  tags: string[];
  expiryDate: string;
};

export type UpdateListingInput = {
  title?: string;
  description?: string;
  city?: string;
  tags?: string[];
  expiryDate?: string;
};

export type ApiErrorBody = {
  error?: string;
  issues?: unknown;
};

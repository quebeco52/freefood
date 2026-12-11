export const LISTING_STATUSES = [
  'available',
  'reserved',
  'collected',
  'removed',
] as const;

export type ListingStatus = (typeof LISTING_STATUSES)[number];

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
  userId: number;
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

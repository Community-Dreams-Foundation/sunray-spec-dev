export interface Listing {
  property_id: string;
  listing_id: string;
  price: number | null;
  status: string;
  url: string | null;
  photo: string | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  lot_sqft: number | null;
  property_type: string | null;
  year_built: number | null;
  address_line: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  list_date: string | null;
  days_on_market: number | null;
  remarks: string | null;
  tags: string[];
  is_new_listing: boolean | null;
  is_price_reduced: boolean | null;
  is_new_construction: boolean | null;
  is_pending: boolean | null;
  is_foreclosure: boolean | null;
  has_open_house: boolean;
  price_reduced_amount: number | null;
}

export interface RawFilters {
  location: string;
  status?: string;
  min_price?: number | null;
  max_price?: number | null;
  min_beds?: number | null;
  max_beds?: number | null;
  min_baths?: number | null;
  min_sqft?: number | null;
  max_sqft?: number | null;
  min_lot_sqft?: number | null;
  max_lot_sqft?: number | null;
  min_year_built?: number | null;
  max_year_built?: number | null;
  min_garage?: number | null;
  property_types?: string[];
  sort?: string;
  offset?: number;
  limit?: number;
}

export interface RealtorSearchResult {
  total: number;
  count: number;
  offset: number;
  limit: number;
  listings: Listing[];
}

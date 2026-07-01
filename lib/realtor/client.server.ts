/**
 * Realtor.com public GraphQL client.
 * Runs only on the server (filename ends in .server.ts).
 */

import type { Listing, RawFilters, RealtorSearchResult } from "./types";

const GRAPHQL_URL = "https://www.realtor.com/frontdoor/graphql";

const HEADERS: Record<string, string> = {
  accept: "*/*",
  "accept-language": "en-US,en;q=0.9",
  "content-type": "application/json",
  origin: "https://www.realtor.com",
  referer: "https://www.realtor.com/",
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "rdc-client-name": "RDC_WEB",
  "rdc-client-version": "3.0.0",
};

const SEARCH_QUERY = `
query ConsumerSearchMainQuery(
  $query: HomeSearchCriteria!
  $limit: Int
  $offset: Int
  $sort_type: SearchSortType
  $sort: [SearchAPISort]
) {
  home_search(
    query: $query
    limit: $limit
    offset: $offset
    sort_type: $sort_type
    sort: $sort
  ) {
    count
    total
    results {
      property_id
      listing_id
      list_price
      status
      permalink
      list_date
      price_reduced_amount
      primary_photo(https: true) { href }
      description {
        beds baths baths_full sqft lot_sqft type sub_type year_built sold_price sold_date text
      }
      tags
      location {
        address {
          line city state_code postal_code
          coordinate { lat lon }
        }
      }
      flags {
        is_new_listing is_price_reduced is_new_construction is_pending is_contingent is_foreclosure
      }
      open_houses { start_date end_date }
      photos(limit: 1, https: true) { href }
    }
  }
}
`;

const STATUS_MAP: Record<string, string[]> = {
  for_sale: ["for_sale", "ready_to_build"],
  for_rent: ["for_rent"],
  sold: ["sold"],
};

const PROPERTY_TYPES: Record<string, string> = {
  house: "single_family",
  condo: "condos",
  townhome: "townhomes",
  multi_family: "multi_family",
  mobile: "mobile",
  land: "land",
  farm: "farm",
};

const SORT_MAP: Record<string, Record<string, unknown>> = {
  relevant: { sort_type: "relevant" },
  newest: { sort: [{ field: "list_date", direction: "desc" }] },
  price_asc: { sort: [{ field: "list_price", direction: "asc" }] },
  price_desc: { sort: [{ field: "list_price", direction: "desc" }] },
  sqft_desc: { sort: [{ field: "sqft", direction: "desc" }] },
  lot_desc: { sort: [{ field: "lot_sqft", direction: "desc" }] },
};

export function buildQuery(filters: RawFilters): Record<string, unknown> {
  const statusKey = filters.status ?? "for_sale";
  const q: Record<string, unknown> = {
    status: STATUS_MAP[statusKey] ?? STATUS_MAP.for_sale,
    search_location: { location: filters.location },
  };
  if (statusKey === "for_sale") q.primary = true;

  const range = (min: number | null | undefined, max: number | null | undefined) => {
    const out: Record<string, number> = {};
    if (min != null) out.min = Math.round(min);
    if (max != null) out.max = Math.round(max);
    return Object.keys(out).length ? out : null;
  };

  const price = range(filters.min_price, filters.max_price);
  if (price) q.list_price = price;
  const beds = range(filters.min_beds, filters.max_beds);
  if (beds) q.beds = beds;
  if (filters.min_baths != null) q.baths = { min: filters.min_baths };
  const sqft = range(filters.min_sqft, filters.max_sqft);
  if (sqft) q.sqft = sqft;
  const lot = range(filters.min_lot_sqft, filters.max_lot_sqft);
  if (lot) q.lot_sqft = lot;
  const year = range(filters.min_year_built, filters.max_year_built);
  if (year) q.year_built = year;
  if (filters.min_garage != null) q.garage = { min: Math.round(filters.min_garage) };

  const propTypes = filters.property_types ?? [];
  if (propTypes.length) {
    const mapped = propTypes.map((t) => PROPERTY_TYPES[t]).filter(Boolean);
    if (mapped.length) q.type = mapped;
  }
  return q;
}

function computeDaysOnMarket(listDate: string | null | undefined): number | null {
  if (!listDate) return null;
  try {
    const normalized = listDate.replace("Z", "+00:00");
    const listed = new Date(normalized);
    if (isNaN(listed.getTime())) return null;
    const days = Math.floor((Date.now() - listed.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(0, days);
  } catch {
    return null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeListing(item: any): Listing {
  const desc = item.description ?? {};
  const addr = item.location?.address ?? {};
  const flags = item.flags ?? {};
  let photo: string | null = item.primary_photo?.href ?? null;
  if (!photo) {
    const photos = item.photos ?? [];
    photo = photos[0]?.href ?? null;
  }
  let price: number | null = item.list_price ?? null;
  if (price == null) price = desc.sold_price ?? null;

  return {
    property_id: item.property_id ?? "",
    listing_id: item.listing_id ?? "",
    price,
    status: item.status ?? "",
    url: item.permalink
      ? `https://www.realtor.com/realestateandhomes-detail/${item.permalink}`
      : null,
    photo,
    beds: desc.beds ?? null,
    baths: desc.baths ?? null,
    sqft: desc.sqft ?? null,
    lot_sqft: desc.lot_sqft ?? null,
    property_type: desc.type ?? null,
    year_built: desc.year_built ?? null,
    address_line: addr.line ?? null,
    city: addr.city ?? null,
    state: addr.state_code ?? null,
    postal_code: addr.postal_code ?? null,
    list_date: item.list_date ?? null,
    days_on_market: computeDaysOnMarket(item.list_date),
    remarks: desc.text ?? null,
    tags: item.tags ?? [],
    is_new_listing: flags.is_new_listing ?? null,
    is_price_reduced: flags.is_price_reduced ?? null,
    is_new_construction: flags.is_new_construction ?? null,
    is_pending: flags.is_pending ?? null,
    is_foreclosure: flags.is_foreclosure ?? null,
    has_open_house: Array.isArray(item.open_houses) && item.open_houses.length > 0,
    price_reduced_amount: item.price_reduced_amount ?? null,
  };
}

export async function searchListings(filters: RawFilters): Promise<RealtorSearchResult> {
  const limit = Math.min(filters.limit ?? 42, 200);
  const offset = filters.offset ?? 0;
  const sortKey = filters.sort ?? "relevant";
  const sortOpts = SORT_MAP[sortKey] ?? SORT_MAP.relevant;

  const variables: Record<string, unknown> = {
    query: buildQuery(filters),
    limit,
    offset,
    ...sortOpts,
  };

  const payload = {
    operationName: "ConsumerSearchMainQuery",
    variables,
    query: SEARCH_QUERY,
  };

  const response = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Realtor.com API error ${response.status}: ${response.statusText}`);
  }

  const data = (await response.json()) as {
    data?: { home_search?: { count?: number; total?: number; results?: unknown[] } };
    errors?: { message?: string }[];
  };

  if (data.errors?.length) {
    throw new Error(data.errors.map((e) => e.message ?? "Unknown").join("; "));
  }

  const search = data.data?.home_search ?? {};
  const listings = (search.results ?? []).map(normalizeListing);

  return {
    total: search.total ?? 0,
    count: search.count ?? listings.length,
    offset,
    limit,
    listings,
  };
}

const HOME_PHOTOS_QUERY = `
query GetHomePhotos($property_id: ID!) {
  home(property_id: $property_id) {
    photos(https: true) { href }
    primary_photo(https: true) { href }
  }
}
`;

function upgradePhotoUrl(href: string): string {
  // New rdcpix shape: ...-m1234567890s.jpg  ->  ...-m1234567890od-w2048_h1536.jpg
  // The trailing alpha segment ("s", "o", "od", ...) is the size code; "s" is a
  // 120x80 thumbnail. Replace it with a CDN-resized 2048-wide variant.
  const reSuffix = /(-m\d+)[a-z]+(\.(?:jpe?g|png|webp))(\?.*)?$/i;
  if (reSuffix.test(href)) {
    return href.replace(reSuffix, (_m, id, ext, q = "") => `${id}od-w2048_h1536${ext}${q}`);
  }
  // Older shape: ...-w1024_h768... -> ...-w2048_h1536...
  if (/-w\d+_h\d+/i.test(href)) {
    return href.replace(/-w\d+_h\d+/i, "-w2048_h1536");
  }
  return href;
}

export async function fetchPropertyPhotos(propertyId: string): Promise<string[]> {
  try {
    const response = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify({
        operationName: "GetHomePhotos",
        variables: { property_id: propertyId },
        query: HOME_PHOTOS_QUERY,
      }),
    });
    if (!response.ok) return [];
    const data = (await response.json()) as {
      data?: {
        home?: {
          photos?: { href?: string | null }[] | null;
          primary_photo?: { href?: string | null } | null;
        } | null;
      };
      errors?: unknown;
    };
    const home = data.data?.home;
    if (!home) return [];
    const out: string[] = [];
    const seen = new Set<string>();
    const push = (href: string | null | undefined) => {
      if (!href) return;
      const upgraded = upgradePhotoUrl(href);
      if (seen.has(upgraded)) return;
      seen.add(upgraded);
      out.push(upgraded);
    };
    push(home.primary_photo?.href ?? null);
    for (const p of home.photos ?? []) push(p?.href ?? null);
    return out;
  } catch {
    return [];
  }
}

# Feature Specification: Property Condition Scoring

**Feature Branch**: `001-property-condition-scoring`

**Created**: 2026-07-01

**Status**: Draft

**Input**: User description: "we're trying to build 1. a langchain based web application that will have access to a multiple apis, we'll start of with realors graphql api, the result of this search, which will be a list of properties, will be passed to langchain one by one. 2. For each property, the agent will analyze the pictures, description to understand what condition the property is in, the worse it is, the better. 3. the result will be shown in a separate page, for that particular search, the scores of the property will be shown higher first."

## Clarifications

### Session 2026-07-01

- Q: How should search history be scoped to a user? → A: Anonymous session-based (no login/accounts) — this is a prototype.
- Q: What scale should the condition score use when ranking properties? → A: Numeric 0–100 (higher = worse condition).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Search and rank properties by condition (Priority: P1)

An investor wants to find the most run-down (highest renovation-potential) properties
in an area. They enter a location and optional filters, run a search, and are taken to
a results page listing every matching property ordered so the worst-condition property
appears first.

**Why this priority**: This is the entire value proposition of the product — without a
ranked, condition-scored results page, there is no usable feature at all.

**Independent Test**: Can be fully tested by submitting a search for a location and
confirming a results page appears listing properties in descending order of condition
score (worst condition first), delivering the core value on its own.

**Acceptance Scenarios**:

1. **Given** a user is on the search page, **When** they enter a location and submit
   the search, **Then** the system retrieves matching property listings and analyzes
   each one's photos and description for condition.
2. **Given** a search has completed analyzing its properties, **When** the user views
   that search's results page, **Then** properties are listed with the worst-condition
   (highest-scored) property first and the best-condition (lowest-scored) property last.
3. **Given** a search is still analyzing properties, **When** the user is on the results
   page, **Then** already-scored properties are visible and correctly positioned without
   requiring the user to wait for every property to finish analysis.

---

### User Story 2 - Understand why a property was scored the way it was (Priority: P2)

A user viewing the ranked results wants to understand why a specific property received
its condition score, so they open that property and see the photos, description, and a
summary of the condition issues the agent identified.

**Why this priority**: Ranking alone isn't trustworthy without visible reasoning; this
turns the score into something a user can act on and verify.

**Independent Test**: Can be tested by opening any scored property from a results page
and confirming its photos, description, and the condition rationale behind its score are
displayed.

**Acceptance Scenarios**:

1. **Given** a property has been scored, **When** a user selects it from the results
   page, **Then** they see its listing photos, description, address, price, and the
   condition assessment (score and supporting rationale) produced by the agent.
2. **Given** a property could not be scored due to insufficient data, **When** a user
   selects it, **Then** the system clearly states that condition could not be assessed
   and explains why (e.g., no photos available).

---

### User Story 3 - Revisit a past search (Priority: P3)

A user who ran a search previously wants to come back later and see the same ranked
results again without re-running the search or re-paying the cost of re-analyzing every
property.

**Why this priority**: Useful for comparing candidates over time, but the product is
still valuable within a single session even without this.

**Independent Test**: Can be tested by running a search, navigating away, then returning
via a search history list and confirming the same ranked results reappear unchanged.

**Acceptance Scenarios**:

1. **Given** a user has completed one or more searches, **When** they open their search
   history, **Then** they see a list of their past searches (criteria and date).
2. **Given** a user selects a past search from their history, **When** the results page
   loads, **Then** it shows the same ranked property list and scores produced by that
   original search.

---

### Edge Cases

- What happens when a search returns zero matching properties? The user MUST be told
  clearly that no properties matched, rather than seeing an empty or ambiguous page.
- What happens when a property listing has photos but no description, or a description
  but no photos? The system MUST still attempt an assessment using whatever data is
  available, and MUST NOT silently drop the property from the results.
- What happens when a property listing has neither usable photos nor a description? The
  system MUST show it in results marked as unscored, ranked below all scored properties,
  rather than assigning it a misleading score.
- What happens when the Realtor API is unavailable or returns an error during a search?
  The user MUST see a clear error/retry message rather than a silent failure or an
  indefinitely loading page.
- What happens if the same property appears in results for two different searches (e.g.
  the user searched overlapping areas)? Each search's results and score for that
  property are independent and shown separately in each search's own results page.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST let a user start a search by providing a location (required)
  and, optionally, price range, property type, bedrooms, bathrooms, and lot size.
- **FR-002**: System MUST retrieve property listings matching the submitted search
  criteria from the Realtor property data source.
- **FR-003**: System MUST process each property returned by a search individually,
  analyzing its available photos and description to assess physical condition.
- **FR-004**: System MUST assign each analyzed property a numeric condition score from
  0 to 100, where 0 represents the best possible condition and 100 represents the worst
  (most distressed) condition.
- **FR-005**: System MUST make already-scored properties visible to the user as they
  complete analysis, without requiring the entire search to finish first.
- **FR-006**: System MUST present the results of a search on a results page dedicated to
  that search.
- **FR-007**: The results page MUST order properties by condition score with the
  highest score (worst condition) first and the lowest score (best condition) last.
- **FR-008**: System MUST let a user open an individual property from the results page
  to view its photos, description, address, price, and condition assessment rationale.
- **FR-009**: System MUST mark a property as unscored, rather than assigning it a
  condition score, when it lacks sufficient photos and description to support an
  assessment; unscored properties MUST still appear in the results, ranked after all
  scored properties.
- **FR-010**: System MUST inform the user clearly when a search returns zero matching
  properties.
- **FR-011**: System MUST inform the user clearly when a search cannot be completed due
  to the property data source being unavailable or returning an error.
- **FR-012**: System MUST persist each completed search along with its criteria and
  ranked results.
- **FR-013**: System MUST let a user view a list of their own past searches and reopen
  the saved, ranked results for any of them without re-running the search.
- **FR-014**: System MUST scope search history to an anonymous session (e.g., tied to
  the visitor's browser) rather than requiring a login or user account.

### Key Entities

- **Search**: A user-submitted request to find properties, defined by its criteria
  (location, and optional price range, property type, bedrooms, bathrooms, lot size),
  the date it was run, its current status (in progress / complete / failed), and the
  anonymous session it belongs to.
- **Property Listing**: A single property returned by a search, including its address,
  price, listing photos, and text description, sourced from the Realtor property data
  source.
- **Condition Assessment**: The outcome of analyzing one property's photos and
  description for a given search — a condition score from 0 (best condition) to 100
  (worst condition), or an "unscored" state with a reason, plus a rationale explaining
  what drove that score.
- **Search Result Set**: The ordered collection of property listings and their condition
  assessments belonging to one search, ranked from worst condition to best.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user can view the first scored properties from a newly submitted search
  within 30 seconds, without waiting for the entire result set to finish analysis.
- **SC-002**: For a typical search (up to 20 properties), all properties finish analysis
  and appear correctly ranked (or marked unscored) within 5 minutes of submission.
- **SC-003**: 100% of properties returned by a search end up either condition-scored or
  explicitly marked as unscored — none are silently omitted from the results.
- **SC-004**: A user can identify the single worst-condition property in a search's
  results within 5 seconds of the results page loading, with no manual sorting required.
- **SC-005**: A user can reopen any of their past searches and see identical ranked
  results to what was originally produced, without re-submitting the search.
- **SC-006**: 90% of first-time users can go from entering search criteria to viewing
  ranked results without needing outside help or documentation.

## Assumptions

- "Worse condition" is intentionally scored higher because the target use case is
  finding distressed, fixer-upper, or renovation-candidate properties (e.g., for
  investors), not ranking properties by desirability for typical homebuyers.
- The initial and only property data source for this feature is the Realtor GraphQL
  API; the design should not preclude adding further data sources later, but
  integrating any API beyond Realtor is out of scope for this feature.
- Condition assessment relies solely on the photos and text description present in the
  property listing itself — no on-site inspection, third-party inspection reports, or
  other external data sources are used.
- Search history is scoped per user/session; the exact mechanism for identifying a user
  across visits (e.g., account vs. anonymous session) is an implementation detail left
  to the planning phase.
- A single search is expected to return a typical residential result set (on the order
  of tens of properties), not an unbounded or paginated-at-scale volume.

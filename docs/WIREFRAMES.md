# Karnataka Heritage Portal — UI Wireframes

Mobile-first (`360px`) ASCII wireframes for the core Stage 1 pages, followed by desktop (`1280px`) layout notes and page contents.

> Design tokens from [guidelines.md](file:///c:/Users/preet/proj%20new/heritage-portal/.agent/rules/guidelines.md): Cream (`#FAF5EC`) background, White (`#FFFFFF`) cards, Heritage Maroon (`#7A1F2B`) primary actions/navbar, Heritage Gold (`#D9A21B`) accents, Deep Brown (`#3B2A20`) footer, Inter + Noto Sans Kannada fonts (`16px` body), and loading / empty / error states on every page.

---

## 1. Homepage

### Mobile (`360px`)

```text
+-----------------------------------+
| [=] Karnataka Heritage Portal [EN]|
+-----------------------------------+
|  Discover Karnataka's Heritage    |
|  Explore sites, culture & events  |
|  [ Search sites...         ] [Go] |
+-----------------------------------+
|  Explore Modules                  |
|  +-----------------------------+  |
|  | Heritage Explorer           |  |
|  +-----------------------------+  |
|  | Culture Vault (Coming soon) |  |
|  +-----------------------------+  |
|  | Tourist Guide (Coming soon) |  |
|  +-----------------------------+  |
|  | Festival Calendar           |  |
|  +-----------------------------+  |
|  | Kannada Translator (Soon)   |  |
|  +-----------------------------+  |
|  | Cuisine Explorer (Soon)     |  |
|  +-----------------------------+  |
+-----------------------------------+
|  Featured Sites                   |
|  +-----------------------------+  |
|  | [ Cover Image ]             |  |
|  | Hampi Group of Monuments    |  |
|  | Vijayanagara                |  |
|  +-----------------------------+  |
|  [ View All Sites ]               |
+-----------------------------------+
|  Upcoming Festivals               |
|  - Mysuru Dasara (Oct)            |
|  - Hampi Utsav (Nov)              |
|  [ View Calendar ]                |
+-----------------------------------+
|  Have a photo or story?           |
|  [ Contribute a Site ]            |
+-----------------------------------+
|  Footer (Deep Brown #3B2A20)      |
|  About | Contact | EN / ಕನ್ನಡ     |
+-----------------------------------+
```

**Desktop (`1280px`):** Navbar expands inline links instead of `[=]`; the 6 module cards arrange into a 3x2 grid; featured sites render in a 3-column card row; upcoming festivals and contribute CTA sit side by side.

**Contains:**
- Navbar with `"Karnataka Heritage Portal"` wordmark, hamburger menu, and `EN | ಕನ್ನಡ` language toggle.
- Hero banner with welcome copy and search bar.
- Six module cards (active links for Heritage Explorer and Festival Calendar; `"Coming soon"` notes for Stage 2/3 modules).
- Featured approved sites (cover image, title, district) and next 5 upcoming festivals.
- Call-to-action to contribute, plus Deep Brown footer.
- Loading skeleton, empty fallback, and error banner states.

---

## 2. Site List (Heritage Explorer)

### Mobile (`360px`)

```text
+-----------------------------------+
| [=] Karnataka Heritage Portal [EN]|
+-----------------------------------+
|  Heritage Explorer                |
|  [ Search by name/keyword...    ] |
|  [ District: All v ]              |
|  [ Category: All v ]              |
|  [ Apply ]   [ Clear ]            |
+-----------------------------------+
|  Showing 12 approved sites        |
+-----------------------------------+
|  +-----------------------------+  |
|  | [ Cover Image ]             |  |
|  | Badami Cave Temples         |  |
|  | Bagalkote | Cave            |  |
|  +-----------------------------+  |
|  +-----------------------------+  |
|  | [ Cover Image ]             |  |
|  | Chitradurga Fort            |  |
|  | Chitradurga | Fort          |  |
|  +-----------------------------+  |
+-----------------------------------+
|  [ < Prev ]  Page 1/2  [ Next > ] |
+-----------------------------------+
|  Footer                           |
+-----------------------------------+
```

**Desktop (`1280px`):** Filter bar aligns horizontally in one row above a 3-column grid of site cards (`9` per page).

**Contains:**
- Page heading, keyword search input, district dropdown (31 districts), category dropdown, and Clear button.
- Total approved result count.
- Site cards (cover image, title in selected language with English fallback, district, category).
- Pagination controls.
- Loading spinner, `"No results found"` empty state, and error message state.

---

## 3. Site Detail

### Mobile (`360px`)

```text
+-----------------------------------+
| [=] Karnataka Heritage Portal [EN]|
+-----------------------------------+
|  <- Back to Sites                 |
|  [ Cover Photo ]                  |
|  Photo: A. Rao, 2024, Own Photo   |
+-----------------------------------+
|  Hampi Group of Monuments         |
|  ಹಂಪಿ ಸ್ಮಾರಕಗಳ ಗುಂಪು             |
|  Vijayanagara | Monument          |
|  Era: 14th-16th Century CE        |
+-----------------------------------+
|  About & History                  |
|  Short description and detailed   |
|  history paragraphs...            |
|  Source: ASI / Karnataka Tourism  |
+-----------------------------------+
|  Photo Gallery                    |
|  [ Thumb1 ] [ Thumb2 ] [ Thumb3 ] |
|  (Tap to open lightbox + credit)  |
+-----------------------------------+
|  Location                         |
|  Address: Hampi, Vijayanagara     |
|  +-----------------------------+  |
|  |   [ Small Leaflet Map ]     |  |
|  +-----------------------------+  |
|  [ Open in Google Maps ]          |
+-----------------------------------+
|  Footer                           |
+-----------------------------------+
```

**Desktop (`1280px`):** Cover photo and key metadata sit side by side in a 2-column hero, and the history text sits beside the sticky location map card.

**Contains:**
- Back link, cover photo with mandatory credit line (`"Photo: name, year, source"`), and bilingual title/district/category/era.
- Short description, detailed history, and fact source attribution.
- Thumbnail gallery with lightbox modal and per-photo credit lines.
- Small embedded Leaflet map with marker, address, and external Google Maps link.
- Loading, not-found (`404`), and error states.

---

## 4. Map

### Mobile (`360px`)

```text
+-----------------------------------+
| [=] Karnataka Heritage Portal [EN]|
+-----------------------------------+
|  Heritage Map                     |
|  [ District: All v ] [ Cat: All v]|
|  [ Clear Filters ]                |
+-----------------------------------+
|  +-----------------------------+  |
|  |  OpenStreetMap (Karnataka)  |  |
|  |     (o) Hampi               |  |
|  |         +---------------+   |  |
|  |         | [Thumb]       |   |  |
|  |         | Hampi         |   |  |
|  |         | Vijayanagara  |   |  |
|  |         | View | Maps   |   |  |
|  |         +---------------+   |  |
|  |   (o) Mysuru   (o) Badami   |  |
|  +-----------------------------+  |
|  Attrib: © OpenStreetMap          |
+-----------------------------------+
|  Footer                           |
+-----------------------------------+
```

**Desktop (`1280px`):** Filter controls sit in a slim top bar or left sidebar while the Leaflet map fills the remaining viewport height (`~75vh`).

**Contains:**
- District and category filter dropdowns with a Clear button.
- Full-width Leaflet + OpenStreetMap canvas centered on Karnataka with required attribution.
- Markers for all approved sites with valid coordinates.
- Marker popup showing cover thumbnail, site name, district, `"View Details"` link, and `"Open in Google Maps"` link.
- Loading overlay, empty-filter notice, and tile/API error state.

---

## 5. Login

### Mobile (`360px`)

```text
+-----------------------------------+
| [=] Karnataka Heritage Portal [EN]|
+-----------------------------------+
|  +-----------------------------+  |
|  |  Sign In                    |  |
|  |                             |  |
|  |  Email                      |  |
|  |  [ you@example.com        ] |  |
|  |  (inline validation error)  |  |
|  |                             |  |
|  |  Password                   |  |
|  |  [ ****************       ] |  |
|  |  (min 8 characters)         |  |
|  |                             |  |
|  |  [        Sign In         ] |  |
|  |                             |  |
|  |  New here? Create account   |  |
|  +-----------------------------+  |
+-----------------------------------+
|  Footer                           |
+-----------------------------------+
```

**Desktop (`1280px`):** The white form card is centered horizontally (`max-width: 440px`) on the Cream background with generous vertical padding.

**Contains:**
- Centered card with Email and Password inputs (`1px solid #E0E0E0`, `8px` radius, Heritage Maroon focus border).
- Inline field-level validation errors under invalid inputs.
- Heritage Maroon primary `"Sign In"` button with loading/disabled state during submission.
- Link to the Register page and top-level error alert for invalid credentials or network failures.

---

## 6. Add-Site Form

### Mobile (`360px`)

```text
+-----------------------------------+
| [=] Karnataka Heritage Portal [EN]|
+-----------------------------------+
|  Contribute a Heritage Site       |
|  Submissions are reviewed before  |
|  appearing publicly.              |
+-----------------------------------+
|  Name (English) *                 |
|  [                             ]  |
|  Name (Kannada)                   |
|  [                             ]  |
|  District *       Category *      |
|  [ Select v ]     [ Select v ]    |
|  Short Description (EN / KN) *    |
|  [                             ]  |
|  Detailed History (EN / KN)       |
|  [                             ]  |
|  Era / Year Built                 |
|  [                             ]  |
|  Address & Google Maps Link       |
|  [                             ]  |
|  Latitude         Longitude       |
|  [          ]     [          ]    |
|  Fact Source *                    |
|  [ ASI / Book / Custodian      ]  |
|  Photos (1-5, jpg/png/webp <=5MB) |
|  [ Choose Files...             ]  |
|  Photo Credit (Name, Year, Src) * |
|  [                             ]  |
|  [x] I own or have permission to  |
|      share these photos *         |
|  [     Submit for Review     ]    |
+-----------------------------------+
|  Footer                           |
+-----------------------------------+
```

**Desktop (`1280px`):** Related short fields (English/Kannada pairs, District/Category, Latitude/Longitude) render in 2-column rows inside a centered `max-width: 800px` card.

**Contains:**
- Protected contributor/admin form with bilingual `_en`/`_kn` inputs (English required, Kannada optional).
- District, Category, Era/Year, Address, Latitude, Longitude, Google Maps link, and mandatory Fact Source field.
- Photo upload picker (up to 5 images, `jpg`/`jpeg`/`png`/`webp`, max `5 MB` each), photo credit input, and mandatory consent checkbox.
- Inline validation errors, submission loading state, success confirmation (`pending` status), and upload/API error state.

---

## 7. Admin Approval Queue

### Mobile (`360px`)

```text
+-----------------------------------+
| [=] Karnataka Heritage Portal [EN]|
+-----------------------------------+
|  Admin Approval Queue             |
|  Pending: 4  [All|Sites|Media|Evt]|
+-----------------------------------+
|  +-----------------------------+  |
|  | [PENDING] Site              |  |
|  | Belur Chennakesava Temple   |  |
|  | By: Preethi M | 02 Dec 2026 |  |
|  | District: Hassan            |  |
|  | [ Preview Details ]         |  |
|  | [ Approve ]   [ Reject ]    |  |
|  +-----------------------------+  |
|  (On Reject -> Reason modal/box)  |
|  | Reason *                    |  |
|  | [ Missing fact source...  ] |  |
|  | [ Confirm Reject ] [Cancel] |  |
|  +-----------------------------+  |
+-----------------------------------+
|  Footer                           |
+-----------------------------------+
```

**Desktop (`1280px`):** Pending items render as a clean 5-column table (Type, Title, Submitter, Date, Actions) with an expandable preview drawer or modal.

**Contains:**
- Admin-only protected route with type filter tabs (`All`, `Sites`, `Media`, `Events`) and pending count badge (`#D9A21B`).
- Item cards/rows showing submission type, title, submitter name, date, and preview link.
- Approve (`#2E7D32`) and Reject (`#C62828`) buttons; Reject requires a short reason before writing to `moderation_log`.
- Loading state, `"No pending submissions"` empty state, and permission/API error state.

---

## 8. Events (Festival Calendar)

### Mobile (`360px`)

```text
+-----------------------------------+
| [=] Karnataka Heritage Portal [EN]|
+-----------------------------------+
|  Events & Festival Calendar       |
|  [ List View ] [ Month Grid ]     |
|  [ District: All v ]              |
|  [x] Festivals only               |
+-----------------------------------+
|  December 2026                    |
|  +-----------------------------+  |
|  | 14 Dec - 16 Dec [Festival]  |  |
|  | Kadalekai Parishe           |  |
|  | Bengaluru Urban | Basavanagudi |
|  | Short description...        |  |
|  +-----------------------------+  |
|  +-----------------------------+  |
|  | 22 Dec                      |  |
|  | Heritage Walk: Fort Area    |  |
|  | Chitradurga | Linked: Fort  |  |
|  +-----------------------------+  |
+-----------------------------------+
|  (Admin only: [ + Add Event ])    |
+-----------------------------------+
|  Footer                           |
+-----------------------------------+
```

**Desktop (`1280px`):** Defaults to a 7-column month calendar grid beside a sidebar of upcoming events; filter controls sit in one horizontal row.

**Contains:**
- View switcher (mobile defaults to List View; toggleable Month Grid), district filter, and festival-only toggle.
- Event cards showing start/end dates, festival badge (`#D9A21B`), bilingual title, district, location, optional linked site link, and description.
- Admin-only controls to add, edit, or delete events.
- Loading state, `"No upcoming events"` empty state, and error state.

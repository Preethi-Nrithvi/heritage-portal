# Digital Heritage Preservation and Cultural Information Portal — Project Action Plan

> Source: `docs/Heritage_Portal_Project_Action_Plan.pdf`

**Course:** Community Project / Societal Project (1BCP308)
**Department:** Computer Science and Engineering
**Team:** Rachana R (1CD25CS164), Sanjana L (1CD25CS190), Preethi M (1CD25CS156)
**Region focus:** Karnataka (heritage, culture, tourism, festivals, cuisine, Kannada language)
**Stack:** React.js, Python Flask, PostgreSQL, Leaflet + OpenStreetMap

---

## How to use this document

- Work top to bottom. Tasks are numbered in build order, grouped in 3 stages plus a preparation phase and a final phase.
- Each task lists what to do, priority, effort (S ≈ 1–2 days, M ≈ 3–5 days, L ≈ 1–2 weeks), a suggested owner and a clear "Done when" test.
- Do not start the next stage until the previous stage's "Done when" checkpoint passes.
- If time runs short, cut from the bottom: Stage 3 first, then the lowest-priority Stage 2 items. Stage 1 alone is a complete project.
- Owners (R = Rachana, S = Sanjana, P = Preethi) are suggestions. Adjust them to your strengths.

---

## Contents

| Part | Section | Tasks |
|------|---------|-------|
| 1 | Project snapshot, scope and decisions to confirm | — |
| 2 | Modules and how they map to the database | — |
| 3 | User roles and permissions | — |
| 4 | Phase 0: Preparation (before coding) | P1–P6 |
| 5 | Stage 1: Basic functional (MVP) | 1–10 |
| 6 | Stage 2: Added features | 11–24 |
| 7 | Stage 3: Polish and stretch | 25–32 |
| 8 | Final phase: testing, data, survey, report, demo | F1–F8 |
| 9 | Reference: database tables | — |
| 10 | Reference: API endpoints and folder structure | — |
| 11 | Reference: team split and timeline template | — |
| 12 | Checklists: security, testing, deliverables, risks | — |

---

## Phase 0: Preparation (before coding)

**Goal:** Remove guesswork. Agree on scope, set up tools, and start collecting real data and community input while the code is still empty.

### P1. Team kickoff and scope lock

**Must** | Effort: S | Owner: All

**What to do**

- Hold a meeting to confirm the decisions in Section 1 (React vs plain JS, storage, languages, deployment).
- Confirm the final module list (six modules) and which Stage 2/3 features are in or out.
- Assign owners using Section 11. Agree on how you will meet (weekly review, shared chat group).
- Pick the deadline backwards from the submission date and fill in the timeline template (Section 11).

**Done when:** You have a one-page scope list that all three members agree on.

---

### P2. Preliminary community survey

**Must** | Effort: M | Owner: P (with all)

**What to do**

- Use the three questions in the proposal: how people find heritage information, how old photos/records/traditions are kept, and whether traditions are at risk of being forgotten.
- Add 3–4 more questions: Which language do you prefer? Do you use a phone or computer? Which features would you use (map, events, stories, food)? Would you contribute photos or stories?
- Create a Google Form and collect at least 30 responses from residents, students, custodians, teachers and artisans. Aim for a mix of ages.
- Visit at least one heritage site custodian or local cultural body and note their needs. Take photos of your fieldwork as proof for the report.
- Summarise the results in charts (percentages) for the report and use them to justify features.

**Done when:** You have 30+ responses, a short results summary with charts, and at least one interview note.

---

### P3. Requirements and user stories

**Must** | Effort: S | Owner: P

**What to do**

- Write 15–25 user stories, e.g. "As a tourist I can see a site on a map and get directions", "As a contributor I can upload a photo with credits", "As an admin I can reject a submission with a reason".
- List functional requirements (what the system does) and non-functional ones (works on phones, loads in under 3 seconds, supports Kannada, passwords are hashed).
- Mark each requirement with a stage (1, 2 or 3).

**Done when:** A requirements table exists and every Stage 1 item is traceable to a user story.

---

### P4. Tools, accounts and environment

**Must** | Effort: S | Owner: R, S

**What to do**

- Install Node.js (LTS), Python 3.10+, PostgreSQL and pgAdmin (or psql), VS Code, Git, Postman.
- Create a shared GitHub repository with branches: main (stable) and dev, plus one feature branch per task. Add a .gitignore (node_modules, venv, .env, uploads).
- Agree on code conventions: naming, folder structure (Section 10), commit message style, pull request review by one other member before merging.
- Create a shared Google Drive folder for documents, images, survey data and report drafts.
- Create a simple task board (GitHub Projects, Trello or Notion) with all tasks from this document.

**Done when:** Everyone can clone the repo, run the empty React app and Flask app, and connect to PostgreSQL locally.

---

### P5. Content collection plan

**Must** | Effort: M | Owner: P (with all)

**What to do**

- Choose 10–15 Karnataka heritage sites to seed (mix of famous and lesser-known, from several districts, e.g. Hampi, Badami, Belur, Halebidu, Mysuru Palace, Shravanabelagola, Pattadakal, Aihole, Gol Gumbaz, Bidar Fort, plus a few local ones).
- For each site collect: name in English and Kannada, district, category, latitude and longitude, 150–300 words of history, era or year, 2–3 photos, and visitor info (timings, fee, how to reach).
- Collect 6–10 festivals with dates, 6–8 dishes, 6–8 culture entries (dances, crafts, clothing), 2 itineraries, 30–40 common Kannada phrases, and 15–20 quiz questions.
- Record the source for every fact and photo. Use your own photos, public-domain or openly licensed images (Wikimedia Commons), or content from custodians with written permission.
- Keep everything in a spreadsheet with one tab per content type so it can be imported later.

**Done when:** A content spreadsheet exists with sources noted, and you have rights to use every photo.

---

### P6. UI wireframes and design system

**High** | Effort: M | Owner: S

**What to do**

- Sketch wireframes (Figma, Canva or paper) for: homepage, site list, site detail, map page, login/register, contribute form, admin approval queue, events calendar, and one module page.
- Choose a colour palette (heritage tones suit the theme), two fonts (one that supports Kannada well, such as Noto Sans Kannada), a logo or wordmark and a button/card style.
- Plan the navigation: Home, Heritage Explorer, Culture Vault, Tourist Guide, Festival Calendar, Cuisine Explorer, Translator, Map, Login/Contribute, Language toggle.
- Design mobile layouts first, since most users will be on phones.

**Done when:** Wireframes for all key pages are approved by the team.

---

## Stage 1: Basic functional (MVP)

**Goal:** A working portal where people can view, submit and approve heritage content. Do not move on until this works end to end.

### 1. Project setup

**Must** | Effort: S | Owner: R, S

**What to do**

- Create the React app (Vite or Create React App) with React Router, Axios and Bootstrap installed.
- Create the Flask app with Flask-CORS, Flask-SQLAlchemy, psycopg2-binary, Flask-JWT-Extended, Flask-Bcrypt and python-dotenv. Use a virtual environment and requirements.txt. Set DATABASE_URL in .env (e.g. postgresql://postgres:PASSWORD@localhost:5432/heritage_portal).
- Create a .env file for database credentials, secret key and upload folder path. Never commit it. Provide a .env.example.
- Create a health-check endpoint (GET /api/health) and call it from React to prove the two sides connect.
- Set up folders from Section 10 and a README with run instructions.

**Done when:** React shows data fetched from a Flask endpoint, and the repo runs on all three laptops.

---

### 2. Database design and creation

**Must** | Effort: M | Owner: R

**What to do**

- Draw an ER diagram for the tables in Section 9 (needed for the report as well).
- Create the PostgreSQL database (UTF-8 by default, so Kannada text works out of the box).
- Create tables for Stage 1: users, districts, categories, sites, media, events, moderation_log. Use SERIAL (or GENERATED ALWAYS AS IDENTITY) for primary keys. Include language-ready columns (name_en, name_kn, description_en, description_kn) and a status column constrained with CHECK (status IN ('pending', 'approved', 'rejected')) or a PostgreSQL ENUM type.
- Add foreign keys and indexes (district_id, category_id, status). Enable the pg_trgm extension (CREATE EXTENSION IF NOT EXISTS pg_trgm) and create GIN trigram indexes on name and description fields (English and Kannada) for fast ILIKE search.
- Write a schema.sql and a seed_districts.sql for PostgreSQL with all 31 Karnataka districts (English and Kannada names).

**Done when:** Running schema.sql on a fresh PostgreSQL creates all tables, and Kannada text can be inserted and read back correctly.

---

### 3. Registration, login and roles

**Must** | Effort: M | Owner: R

**What to do**

- Build register, login and logout APIs. Hash passwords with bcrypt. Return a JWT token on login.
- Validate input: email format, password length of 8 or more, no duplicate emails.
- Add a role field (visitor, contributor, admin). New registrations are contributors by default. Create the first admin directly in the database.
- Create decorators or middleware: login_required and role_required('admin').
- In React build Register and Login pages, store the token safely, and add protected routes and a navbar that changes by role.

**Done when:** A user can register, log in, see a role-specific navbar, and is blocked from admin pages unless they are an admin.

---

### 4. Heritage site profiles (Heritage Explorer core)

**Must** | Effort: L | Owner: R (API), S (UI)

**What to do**

- Build CRUD APIs for sites: create, list, get one, update, delete. New submissions get status = pending.
- Fields: name (English and Kannada), category, district, short description, detailed history, era or year built, address, latitude, longitude, Google Maps link, famous or lesser-known flag.
- Build React pages: Heritage Explorer list with cards, Site Detail page (history, photos, map location), and Add/Edit Site form with validation.
- Public API returns only approved sites. Contributors see their own pending sites. Admins see everything.
- Add pagination to the list (e.g. 9 per page).

**Done when:** A contributor can add a site, and an approved site appears in the public list and opens on its own detail page.

---

### 5. Photo upload for sites

**Must** | Effort: M | Owner: R, S

**What to do**

- Add an upload endpoint with allowed types (jpg, jpeg, png, webp) and a size limit (e.g. 5 MB). Rename files with a unique ID to avoid clashes and unsafe names.
- Save files under uploads/sites/ and store only the path, title and site_id in the media table.
- Serve images through a static route. Show a thumbnail gallery with a larger view (lightbox) on the site detail page.
- Allow multiple photos per site and mark one as the cover image.
- Show friendly errors for wrong type, too large, or failed upload.

**Done when:** A contributor can upload 1–5 photos with a site, and approved photos show in the gallery.

---

### 6. Admin approval queue

**Must** | Effort: M | Owner: R (API), S (UI)

**What to do**

- Create an admin page listing all pending submissions with submitter, date and type (site, photo, event).
- Add Approve and Reject buttons. Rejection asks for a short reason (store it; show it to the contributor in Stage 2).
- Write every action to moderation_log (who, what, when, reason).
- Approved content becomes public immediately. Rejected content stays hidden.

**Done when:** End to end test passes: contributor submits, admin approves, the site becomes visible to visitors.

---

### 7. Basic search and filters

**Must** | Effort: M | Owner: R, S

**What to do**

- Build a search API with query parameters: q (name or keyword), district, category, page.
- Use ILIKE search on name and description (English and Kannada), backed by the pg_trgm GIN indexes created in task 2.
- In React add a search bar in the navbar and a filter panel (district dropdown, category dropdown) with a Clear button.
- Show a clear "No results found" message and result counts.

**Done when:** Searching "Hampi" or filtering by district returns the correct approved sites quickly.

---

### 8. Interactive map

**Must** | Effort: M | Owner: S

**What to do**

- Install Leaflet and react-leaflet. Load OpenStreetMap tiles with the required attribution.
- Show a marker for each approved site using its latitude and longitude. Fix the default marker icon (a common Leaflet issue in React).
- Marker popup shows name, cover photo, district, a View Details link and an Open in Google Maps link.
- Add map filtering by category and district, and centre the map on Karnataka by default.
- On the site detail page show a small map for that site.

**Done when:** All approved sites appear as markers, and a popup opens the correct detail page and Google Maps link.

---

### 9. Events and festival calendar (basic)

**Must** | Effort: M | Owner: R (API), S (UI)

**What to do**

- Create events table fields: title, description, district, start date, end date, location, optional linked site, is_festival flag, status.
- Admin can add, edit and delete events. Public users can view them.
- Build an Upcoming Events list and a month calendar view (React Big Calendar or a simple custom grid). Add a list view for phones.
- Show "Upcoming festivals" on the homepage (next 5).

**Done when:** Admin adds a festival and it shows in the calendar and the upcoming list on the correct date.

---

### 10. Homepage and navigation for all six modules

**Must** | Effort: M | Owner: S

**What to do**

- Build the homepage: hero banner, short project introduction, search bar, six module cards (Heritage Explorer, Culture Vault, Tourist Guide, Festival Calendar, Kannada Translator, Cuisine Explorer), featured sites, upcoming festivals, call to action to contribute.
- Create placeholder pages for modules not yet built, with a "Coming soon" note, so the navigation is complete.
- Build reusable components: Navbar, Footer, Card, Loader, ErrorMessage, Pagination, ProtectedRoute.
- Add an About page that explains the project and the team.

**Done when:** Every module link works, and the site feels like one product.

---

### Stage 1 checkpoint

A contributor can submit a site with a photo. An admin approves it. It shows up in search, on the map, and on the homepage. Events can be added by admin and viewed by everyone. Take screenshots now for the report.

---

## Stage 2: Added features

**Goal:** Make the portal useful, credible and community-friendly, and complete the remaining modules.

### 11. Kannada and English language toggle

**High** | Effort: L | Owner: S, P

**What to do**

- Use react-i18next (or a simple translation dictionary) for interface text: menus, buttons, labels, messages. Store the chosen language in localStorage and the user profile.
- Add a language switcher in the navbar. Load Noto Sans Kannada so Kannada text renders properly on all devices.
- Show database content in the chosen language (name_kn, description_kn) and fall back to English if Kannada is missing.
- Add optional Kannada fields to all content forms.
- Have a Kannada speaker proofread all translations.

**Done when:** Switching to Kannada changes the whole interface and the site content, with no broken characters.

---

### 12. Metadata, credits and consent on uploads

**High** | Effort: M | Owner: R, P

**What to do**

- Extend the upload form: title, year or approximate period, source, description, contributor name (auto-filled), and a mandatory consent/licence checkbox ("I own this or have permission to share it").
- Show credits under every image and document: "Photo: name, year, source".
- Allow contributors to choose a licence (e.g. CC BY or "All rights reserved, shared with permission").
- Add a Report Content link so owners can request removal.

**Done when:** No upload can be submitted without consent, and every published item shows its credit line.

---

### 13. Document (PDF) archive

**High** | Effort: M | Owner: R, S

**What to do**

- Allow PDF uploads (size limit 10 MB) linked to a site or stand-alone (old records, manuscripts, inscriptions, books).
- Create an Archive page listing photos and documents with filters by type, year, district and site.
- Add a PDF preview or download button and search within archive metadata.
- Keep the same moderation flow.

**Done when:** A user can find a PDF by searching its title or filtering by year and open it.

---

### 14. Visitor information per site (Tourist Guide core)

**High** | Effort: M | Owner: R, S

**What to do**

- Add a site_visitor_info table: opening hours, closed days, entry fee (Indian and foreign visitors), best time to visit, how to reach (road, rail, air), nearest town, facilities (parking, restrooms, wheelchair access, guide), contact number, rules (photography, dress).
- Show this as a clear "Plan your visit" section on the site page with a Get Directions button (Google Maps link).
- Make the fields optional so incomplete data does not break the page.

**Done when:** Every seeded site shows a Plan your visit box with at least timings, fee and how to reach.

---

### 15. Culture Vault module

**High** | Effort: L | Owner: P (content), R (API), S (UI)

**What to do**

- Create culture_entries with a type field: dance, music, folk_art, handicraft, clothing, story, oral_history. Add title, description, district, region, related festival, image, status and bilingual fields.
- Build Culture Vault page with tabs or filter chips for each type, a grid of cards, and a detail page.
- Allow contributors (artisans, performers) to submit entries through the same moderation flow.
- Seed content: Yakshagana, Dollu Kunitha, Veeragase, Bharatanatyam in Karnataka context, Mysore silk, Channapatna toys, Bidriware, Ilkal sarees, Kinhal art, Lambani embroidery and similar, verified with sources.

**Done when:** Culture Vault shows entries by type and district, and a contributor can submit a new entry for approval.

---

### 16. Cuisine Explorer module

**Medium** | Effort: M | Owner: P (content), R (API), S (UI)

**What to do**

- Create dishes table: name (English and Kannada), description, ingredients (list), district or region, meal type (breakfast, main, sweet, snack), vegetarian flag, history and cultural significance, image, status.
- Build the Cuisine Explorer page with filters by district and meal type and a search box. Dish detail page with ingredients and story.
- Seed dishes such as Bisi Bele Bath, Ragi Mudde, Mysore Pak, Dharwad Pedha, Neer Dose, Kori Rotti, Jolada Rotti Oota, Maddur Vada, Benne Dose, Chiroti, Holige. Check each fact and credit sources.
- Link dishes to related festivals where relevant.

**Done when:** Users can filter dishes by district, open a dish page, and read ingredients and history.

---

### 17. Tourist Guide: nearby places and itineraries

**Medium** | Effort: M | Owner: R, S

**What to do**

- Add a Nearby Sites section on each site using the distance formula (Haversine) on latitude and longitude, showing the 3–5 closest approved sites with distance in km.
- Create itineraries and itinerary_stops tables: title, number of days, theme, and ordered stops with a day number and a short note.
- Build an Itineraries page with 2–4 simple plans (e.g. "Hampi in 2 days", "Badami-Aihole-Pattadakal in 1 day", "Mysuru heritage walk").
- Add Recommended Destinations on the Tourist Guide page by category or season.
- Add basic travel tips: best season, dress and etiquette, safety, helpline numbers.

**Done when:** Tourist Guide shows recommended places, nearby places for any site, and at least 2 itineraries.

---

### 18. Festival Calendar upgrades and event submission

**Medium** | Effort: M | Owner: R, S

**What to do**

- Add district-wise filtering, a festival-only toggle, and an Upcoming list sorted by date.
- Allow contributors to submit events (with moderation) and add photos for past festivals.
- Add festival description pages: significance, how it is celebrated, region, related food and culture entries.
- Show "Happening this month" on the homepage.

**Done when:** A contributor submits an event, admin approves it, and it appears in calendar, list and district filter.

---

### 19. Rejection reasons and My Submissions page

**Medium** | Effort: S | Owner: R, S

**What to do**

- Create a My Submissions page that lists everything the user submitted with status badges (pending, approved, rejected).
- Show the rejection reason and let the user edit and resubmit.
- Optionally send an email or in-app notification on approval or rejection.

**Done when:** A rejected contributor sees the reason, fixes the item and resubmits it.

---

### 20. Oral history and stories section

**Medium** | Effort: M | Owner: P, R

**What to do**

- Use culture_entries with type = oral_history or story. Fields: narrator name and age (with consent), place, topic, written account or transcript, language, date recorded, optional photo.
- Create a Stories page with a respectful layout and a "Contribute your story" button.
- Optional audio: allow a short mp3 upload (up to 10 MB) with a transcript. If storage is an issue, keep it text only.
- Create a simple consent form for narrators (paper or digital) and keep it on record.

**Done when:** At least 3 stories are published and display with narrator credit and consent noted.

---

### 21. Image resize and compression

**Medium** | Effort: S | Owner: R

**What to do**

- Use Pillow in Flask to create a thumbnail (e.g. 400 px) and a web version (e.g. 1280 px, quality 80) for every upload. Keep the original if you want an archive copy.
- Serve thumbnails in lists and larger versions on detail pages. Add lazy loading in React.
- Strip unsafe metadata and check files are real images.

**Done when:** Pages with many images load fast and upload sizes are reduced.

---

### 22. Favourites

**Medium** | Effort: S | Owner: R, S

**What to do**

- Create a favourites table (user_id, item_type, item_id). Add a heart button on site, dish, culture and event cards.
- Create a My Favourites page grouped by type. Hide the button (or prompt login) for visitors.

**Done when:** A logged-in user can save, view and remove favourites.

---

### 23. Feedback form and contact page

**Medium** | Effort: S | Owner: P, S

**What to do**

- Create a feedback form (name, email, rating 1–5, message) stored in the feedback table. Add admin view to read feedback.
- Create a Contact page with useful tourism contacts: Karnataka tourism helpline and offices, ASI circle offices, local custodian contacts, emergency numbers. Verify each number before publishing.
- Add spam protection (rate limit or simple captcha) and input validation.

**Done when:** Feedback is saved and visible to admin, and the contact page is complete and accurate.

---

### 24. Mobile-responsive polish and accessibility

**High** | Effort: M | Owner: S

**What to do**

- Test every page at phone, tablet and desktop widths. Fix overflow, tiny buttons and map sizing.
- Check keyboard navigation, alt text for images, colour contrast, and readable font sizes (16 px body).
- Add loading spinners, empty states, and friendly error pages (404, 500, network error).
- Add page titles and meta descriptions.

**Done when:** All pages work on a 360 px wide phone with no horizontal scrolling.

---

### Stage 2 checkpoint

A Kannada-speaking resident on a phone can browse sites, culture, dishes and festivals, read visitor info, and contribute a story, document or event. All six modules except the translator are live.

---

## Stage 3: Polish and stretch

**Goal:** Extras that add wow factor. Take these only if Stage 1 and 2 are stable and tested.

### 25. Kannada Translator module

**Medium** | Effort: M | Owner: P, S, R

**What to do**

- Version A (required for this module): a phrasebook page. Table phrases with English, Kannada script, transliteration (how to read it in English letters) and category (greetings, directions, food, shopping, emergencies, travel). Seed 30–40 phrases and add search and category filters.
- Add a pronunciation guide page: vowels, common consonants, and tips. Add a Play button using the browser Web Speech API (speechSynthesis) where a Kannada voice exists.
- Version B (stretch): a two-way text translator box using a free translation API or library. Check the terms, rate limits and whether it needs an API key, and always show a note that machine translation may be inaccurate.
- Let users copy a phrase and mark phrases as favourites.

**Done when:** A tourist can find "Where is the temple?" in Kannada with pronunciation in under 10 seconds.

---

### 26. QR code per site

**Low** | Effort: S | Owner: R

**What to do**

- Generate a QR code (python qrcode library) that links to each site's page. Show a Download or Print QR button for admins and custodians.
- Create a printable A5 poster layout with the site name, photo and QR code.

**Done when:** Scanning the printed QR on a phone opens the correct site page.

---

### 27. Report an issue for damaged or neglected sites

**Low** | Effort: S | Owner: R, S

**What to do**

- Add a Report Issue button on each site: type (damage, litter, vandalism, wrong information), description, optional photo.
- Store in issue_reports with status (open, in review, resolved). Admin page lists and updates reports.
- Optional: forward to the relevant heritage body by email.

**Done when:** A user can report an issue and admin can mark it resolved.

---

### 28. Heritage quiz and Did you know

**Low** | Effort: S | Owner: P, S

**What to do**

- Create quiz_questions (question, four options, correct option, explanation, category, difficulty). Seed 15–20 questions.
- Build a 10-question quiz with score, explanation after each answer and a final result screen.
- Add a "Did you know" fact on the homepage that changes daily.

**Done when:** A student completes a quiz and sees the score and explanations.

---

### 29. Admin dashboard and analytics

**Low** | Effort: M | Owner: R, S

**What to do**

- Dashboard cards: total sites, pending items, users, events this month, feedback count, open issue reports.
- Charts: most viewed sites (store a view_count), submissions per month, content by district.
- User management: change role, deactivate account.
- Export content list as CSV.

**Done when:** Admin sees live counts and charts and can manage users.

---

### 30. Event and festival reminders

**Low** | Effort: M | Owner: R

**What to do**

- Let logged-in users click "Remind me" on an event. Store in event_reminders.
- Use a scheduled job (APScheduler or a cron script) to email reminders 1 day before. Use Flask-Mail with an app password or a free email service.
- Show an in-site banner for festivals in the next 7 days.

**Done when:** A test reminder email is received for an event the next day.

---

### 31. Video and audio support

**Low** | Effort: M | Owner: R, S

**What to do**

- Support embedded YouTube/Vimeo links on site and culture pages (store the URL, render a responsive iframe, validate the host).
- If you want hosted audio, allow small mp3 files with size limit and a simple audio player. Avoid hosting video files.

**Done when:** A site page plays an embedded video, and audio plays in the browser.

---

### 32. Virtual gallery or 360 view for one or two sites

**Low** | Effort: M | Owner: S

**What to do**

- Take or collect 360-degree photos (phone panorama apps work) for one or two sites and display with Pannellum or Photo Sphere Viewer.
- Alternatively build a swipe gallery with captions. Credit the photographer.

**Done when:** A 360 viewer loads on a phone and can be dragged to look around.

---

## Final phase: testing, data, survey, report and demo

Start seeding data during Stage 1, and start the report from the first week. Do not leave these to the last days.

### F1. Seed real data

**Must** | Effort: M | Owner: P, all

**What to do**

- Enter the content from P5: 10–15 sites with photos, 6–10 festivals, 6–8 dishes, 6–8 culture entries, 2+ itineraries, phrases and quiz questions.
- Check Kannada text, spelling, coordinates (open each in Google Maps) and image credits.
- Create demo accounts for each role (visitor, contributor, admin) and note the credentials for the demo.

**Done when:** The portal looks complete and trustworthy with real content, with no lorem ipsum anywhere.

---

### F2. Testing

**Must** | Effort: L | Owner: All

**What to do**

- Run the test checklist in Section 12: functional, form validation, role access, search/filter, map, upload limits, language toggle, mobile, and browser tests (Chrome, Firefox, Edge, Android Chrome).
- Write at least 30 test cases in a table (ID, feature, steps, expected result, actual result, pass/fail).
- Test APIs with Postman and keep the collection. Optionally add a few pytest unit tests for the login and approval logic.
- Test with bad input: empty forms, very long text, wrong file types, SQL-like text, Kannada text.
- Log bugs, fix them, and retest.

**Done when:** All Must and High test cases pass, and there are no known crashes.

---

### F3. Security and performance review

**Must** | Effort: M | Owner: R

**What to do**

- Go through the security checklist in Section 12 (hashed passwords, parameterised queries, role checks on every API, upload validation, CORS, secrets).
- Check page load time, image sizes and database indexes.

**Done when:** Checklist items are all ticked, and typical pages load in 3 seconds or less.

---

### F4. Community feedback round

**Must** | Effort: M | Owner: P, all

**What to do**

- Let 10–15 real users from the community try the portal for 10 minutes each (residents, a teacher, a student, a custodian).
- Give them a short feedback form: ease of use, clarity, language, missing features, would you use it, would you contribute.
- Fix the top 3–5 issues and record what you changed because of the feedback. Include before/after screenshots.

**Done when:** You have a feedback summary with charts and a list of improvements made.

---

### F5. Documentation

**Must** | Effort: M | Owner: All

**What to do**

- README: what it is, features, tech stack, setup steps, how to run, default admin login, environment variables.
- User manual with screenshots for visitors, contributors and admin.
- Technical notes: architecture diagram, ER diagram, API list, folder structure.
- Comment key code and keep function names clear.

**Done when:** A new person can set up and run the project by following only the README.

---

### F6. Project report

**Must** | Effort: L | Owner: All (P leads)

**What to do**

- Include: cover page, certificate, declaration, acknowledgement, abstract, introduction, problem statement, objectives, literature or existing-system study, community survey and results, requirements, system design (architecture, ER diagram, use case, data flow, sequence diagrams), implementation with screenshots, testing results, feedback and impact, conclusion, future scope, references.
- Add the social impact section: how the portal helps the community, heritage custodians, teachers, students and tourists.
- Add photos of fieldwork and community interaction, and permission letters if you have them.
- Check plagiarism and follow your department's report template and page limits.

**Done when:** A complete report is reviewed by all three members and checked against the department format.

---

### F7. Demo preparation

**Must** | Effort: M | Owner: All

**What to do**

- Write a 7–10 minute demo script: problem, survey findings, live walk-through (visitor browsing, contributor submitting, admin approving, map, Kannada switch, events, culture and food), impact, future scope.
- Prepare a backup: recorded screen video, screenshots, and the project running locally without internet (use cached map or a hotspot).
- Make 8–12 slides (title, problem, objectives, survey, architecture, features, screenshots, testing, feedback and impact, future scope, team roles).
- Rehearse twice. Decide who speaks on which part so everyone presents.

**Done when:** You can run a smooth demo in the time limit, even if the internet fails.

---

### F8. Final submission package and deployment

**High** | Effort: S | Owner: All

**What to do**

- Freeze the code, tag a release in Git and export a final PostgreSQL database dump (pg_dump) with sample data.
- Prepare a zip: source code, report PDF, presentation, user manual, database file, screenshots, demo video.
- Optional: deploy on a free host and add the live link to the report.
- Keep the uploads folder with the seed images.

**Done when:** The submission folder is complete and tested on a clean computer.

---

## Reference: database tables

PostgreSQL uses UTF-8 by default, so Kannada text works without extra configuration. Use SERIAL or GENERATED ALWAYS AS IDENTITY for primary keys. Constrain status columns with CHECK (status IN ('pending', 'approved', 'rejected')) or a PostgreSQL ENUM type. Every user-submitted table has status (pending, approved, rejected), submitted_by, reviewed_by, reject_reason and created_at. Names below are suggestions.

| Table | Key columns | Used for |
|-------|-------------|----------|
| users | id, name, email (unique), password_hash, role, language_pref, is_active, created_at | Auth, roles |
| districts | id, name_en, name_kn | All 31 Karnataka districts, filters |
| categories | id, name_en, name_kn, module (heritage, culture, cuisine, tourist) | Fort, temple, palace, cave, monument, museum, etc. |
| sites | id, name_en, name_kn, short_desc_en/kn, history_en/kn, category_id, district_id, latitude, longitude, address, era_or_year, maps_link, is_famous, cover_media_id, view_count, status, submitted_by, reviewed_by, reject_reason, created_at, updated_at | Heritage Explorer |
| site_visitor_info | site_id, timings, closed_days, fee_indian, fee_foreign, best_time, how_to_reach, nearest_town, facilities, contact, rules | Tourist Guide, Plan your visit |
| media | id, parent_type (site, culture, dish, event), parent_id, media_type (image, pdf, audio, video_link), file_path or url, title, year, source, contributor_name, licence, consent_given, is_cover, status, uploaded_by | Photos, documents, audio, video, archive |
| culture_entries | id, type (dance, music, folk_art, handicraft, clothing, story, oral_history), title_en/kn, description_en/kn, district_id, narrator_name, language, status, submitted_by | Culture Vault, stories |
| dishes | id, name_en, name_kn, description_en/kn, ingredients, district_id, meal_type, is_veg, history_en/kn, status | Cuisine Explorer |
| events | id, title_en/kn, description_en/kn, district_id, start_date, end_date, location, site_id (nullable), is_festival, status, submitted_by | Festival Calendar |
| itineraries | id, title_en/kn, days, theme, description | Tourist Guide |
| itinerary_stops | id, itinerary_id, site_id, day_no, order_no, note | Itinerary steps |
| phrases | id, english, kannada, transliteration, category | Kannada Translator |
| favourites | id, user_id, item_type, item_id, created_at (unique per user and item) | Favourites |
| feedback | id, user_id (nullable), name, email, rating, message, created_at | Feedback |
| issue_reports | id, site_id, reporter_id, issue_type, description, photo_path, status, created_at | Report an issue |
| quiz_questions | id, question, option_a–d, correct_option, explanation, category, difficulty | Quiz |
| event_reminders | id, user_id, event_id, remind_on, sent | Reminders |
| moderation_log | id, item_type, item_id, action, reason, moderator_id, created_at | Audit trail of approvals |

---

## Reference: API endpoints

| Area | Endpoints |
|------|-----------|
| Auth | POST /api/auth/register, POST /api/auth/login, GET /api/auth/me |
| Sites | GET /api/sites (q, district, category, page), GET /api/sites/:id, POST /api/sites, PUT /api/sites/:id, DELETE /api/sites/:id, GET /api/sites/:id/nearby |
| Media | POST /api/media (upload), GET /api/media?parent_type=&parent_id=, DELETE /api/media/:id, GET /api/archive (filters) |
| Moderation | GET /api/admin/pending, POST /api/admin/approve/:type/:id, POST /api/admin/reject/:type/:id (with reason) |
| Events | GET /api/events (month, district, festival), GET /api/events/upcoming, POST /api/events, PUT /api/events/:id, DELETE /api/events/:id |
| Culture and food | GET/POST /api/culture, GET /api/culture/:id, GET/POST /api/dishes, GET /api/dishes/:id |
| Tourist guide | GET /api/itineraries, GET /api/itineraries/:id, GET /api/sites/:id/visitor-info |
| Translator | GET /api/phrases (category, q), optional POST /api/translate |
| User features | GET/POST/DELETE /api/favourites, GET /api/my-submissions, POST /api/feedback, POST /api/issues, POST /api/reminders |
| Quiz and misc | GET /api/quiz (random 10), GET /api/districts, GET /api/categories, GET /api/health |
| Admin | GET /api/admin/stats, GET/PUT /api/admin/users, GET /api/admin/feedback, GET /api/admin/issues |

---

## Reference: folder structure

```
heritage-portal/
  README.md  .gitignore  schema.sql  seed_*.sql
  backend/
    app.py  config.py  requirements.txt  .env.example
    models/   (users, sites, media, events, culture, dishes ...)
    routes/   (auth, sites, media, admin, events, culture, ...)
    utils/    (auth decorators, image processing, validators)
    uploads/  (sites, culture, dishes, documents, audio)
    tests/
  frontend/
    package.json  vite.config.js
    src/
      components/  (Navbar, Footer, Card, Gallery, MapView, Pagination ...)
      pages/       (Home, Explorer, SiteDetail, CultureVault, TouristGuide,
                    Festivals, Cuisine, Translator, Map, Login, Contribute,
                    MySubmissions, Admin ...)
      services/    (api.js)
      i18n/        (en.json, kn.json)
      assets/
  docs/  (ER diagram, wireframes, survey, report, test cases, screenshots)
```

---

## Reference: team split and timeline template

### Suggested split

| Member | Main focus | Also responsible for |
|--------|-----------|---------------------|
| Rachana R (R) | Backend and database: Flask APIs, authentication and roles, moderation logic, uploads, image processing, security, reminders and analytics. | Database design, API testing, deployment, security review. |
| Sanjana L (S) | Frontend and UI: React pages, navigation, map, calendar, language toggle, responsive design, accessibility. | Wireframes, design system, UI testing on phones, demo flow. |
| Preethi M (P) | Content, community and documentation: survey, data collection, Kannada content and proofreading, culture/cuisine/translator content, quiz, feedback and testing. | Report coordination, user manual, community feedback round, presentation. |

Everyone should touch both frontend and backend at least once, and everyone must be able to explain every module in the viva. Do pair reviews of each other's pull requests.

### Timeline template

| Weeks | Focus | Output |
|-------|-------|--------|
| 1 | Phase 0: P1 to P6 | Scope, survey running, wireframes, repo, content plan |
| 2–3 | Stage 1: tasks 1 to 5 | Setup, DB, auth, site profiles, photo upload |
| 4 | Stage 1: tasks 6 to 10 | Moderation, search, map, events, homepage. Stage 1 checkpoint and screenshots |
| 5–6 | Stage 2: tasks 11 to 14 | Language toggle, metadata, PDF archive, visitor info |
| 7–8 | Stage 2: tasks 15 to 20 | Culture Vault, Cuisine Explorer, Tourist Guide, festival upgrades, My Submissions, stories |
| 9 | Stage 2: tasks 21 to 24 | Image optimisation, favourites, feedback, contact, mobile polish. Stage 2 checkpoint |
| 10 | Stage 3 (pick what fits): tasks 25 to 32 | Translator first, then QR, issue report, quiz and others |
| 11 | F1 to F4 | Data seeding, testing, security review, community feedback round |
| 12 | F5 to F8 | Documentation, report, demo rehearsal, final package |

If you have fewer than 12 weeks, compress Stage 3 first, then reduce Stage 2 to tasks 11, 12, 14, 15, 18, 19, 24. Keep a one-week buffer before the deadline.

---

## Checklists

### Security checklist

- [ ] Passwords hashed with bcrypt, never stored in plain text
- [ ] All SQL uses parameterised queries or the ORM (no string concatenation)
- [ ] Role check on every protected API, not only in the React UI
- [ ] JWT secret and DB password in .env, not in Git
- [ ] Upload type, size and real-file checks; random file names
- [ ] CORS limited to your frontend origin
- [ ] Input validation and length limits on all forms
- [ ] React escapes output; never insert raw HTML from users
- [ ] Rate limit login and feedback endpoints
- [ ] Debug mode off for the final demo
- [ ] Personal data (narrator names, emails) shown only with consent

### Testing checklist

- [ ] Register, login, logout, wrong password, duplicate email
- [ ] Contributor cannot open admin pages or APIs
- [ ] Submit site with and without photo; invalid file type; oversized file
- [ ] Approve and reject flow, rejection reason visible
- [ ] Search by name, district, category, Kannada text, no results
- [ ] Map markers, popups, Google Maps link, mobile map
- [ ] Event add, edit, delete, calendar month change
- [ ] Language toggle on every page; Kannada fallback
- [ ] Favourites, feedback, contact, quiz (if built)
- [ ] Responsive at 360, 768 and 1280 px widths
- [ ] Browsers: Chrome, Firefox, Edge, Android Chrome
- [ ] Slow connection and refresh behaviour; empty database

### Deliverables checklist

- [ ] Source code on GitHub with clear commits from all three members
- [ ] Database schema file and sample data dump
- [ ] Community survey form, responses and results charts
- [ ] Requirements and user stories
- [ ] Wireframes and final UI screenshots
- [ ] ER diagram, architecture diagram, use case and data flow diagrams
- [ ] Test cases table and bug log
- [ ] Community feedback form, results, and list of changes made
- [ ] User manual and README
- [ ] Project report (department format) and plagiarism check
- [ ] Presentation slides and demo video backup
- [ ] Photos of fieldwork, custodian interactions, permission letters

---

## Risks and how to handle them

| Risk | What to do |
|------|-----------|
| Too many features | Lock scope in P1; cut Stage 3 first; do not start Stage 2 until Stage 1 works. |
| Image rights and copyright | Use own, open-licence or permitted images; store source and consent for every upload. |
| Kannada text issues | PostgreSQL uses UTF-8 by default; use a Kannada web font (Noto Sans Kannada); test early on a phone. |
| Inaccurate heritage facts | Cross-check with ASI, Karnataka tourism and books; list sources; get a teacher or custodian to review. |
| Storage and slow pages | Resize images, limit file sizes, avoid hosting video. |
| Merge conflicts and uneven work | Feature branches, small pull requests, weekly review, shared task board. |
| Internet failure during demo | Local run, recorded video and screenshots as backup. |
| Low community response | Start the survey in week 1, collect on paper as well, and visit places in person. |

---

> **Final reminder:** A smaller portal that works smoothly, has real Karnataka content, is bilingual, and shows genuine community involvement will score better than a large one that is half finished.

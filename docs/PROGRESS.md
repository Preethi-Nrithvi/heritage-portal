# Karnataka Heritage Portal — Progress Tracker

> Updated: 2026-12-10 (Stage 1 checkpoint & P4 ticked; Contact page updated with official Karnataka Tourism & ASI contacts and Jotform feedback; About page added)
> Source of truth for task status. Update after completing each task.

---

## Phase 0: Preparation (before coding)

- [ ] **P1.** Team kickoff and scope lock
- [ ] **P2.** Preliminary community survey
- [ ] **P3.** Requirements and user stories
- [x] **P4.** Tools, accounts and environment
- [ ] **P5.** Content collection plan
- [ ] **P6.** UI wireframes and design system

---

## Stage 1: Basic functional (MVP)

- [x] **1.** Project setup
- [x] **2.** Database design and creation
- [x] **3.** Registration, login and roles
- [x] **4.** Heritage site profiles (Heritage Explorer core)
- [x] **5.** Photo upload for sites
- [x] **6.** Admin approval queue
- [x] **7.** Basic search and filters
- [x] **8.** Interactive map
- [x] **9.** Events and festival calendar (basic)
- [x] **10.** Homepage and navigation for all six modules
- [x] **Extra.** Admin delete for heritage sites (DELETE /api/admin/sites/<id> and AdminQueue UI)
- [x] **Extra.** Photo re-approval workflow for approved sites (pending/approved/rejected media moderation, admin Photo requests queue, and migration 003)
- [x] **Extra.** Kannada Phrasebook page (frontend-only in `frontend/src/data/phrases.js` and `frontend/src/pages/Phrasebook.jsx`; removed `phrases_bp` registration from `backend/app.py`)
- [x] **Extra.** Contact page with real contact details from the official Karnataka Tourism and ASI sites and embedded Jotform feedback form (`frontend/src/config/links.js` and `frontend/src/pages/Contact.jsx`; removed separate Feedback page/route and Quiz page/route; Quiz is out of scope and feedback is handled via an embedded Jotform inside the Contact page)
- [x] **Extra.** About page
- [x] **Extra.** Culture module (`culture_entries` migration 006, `/api/culture` & `/api/admin/culture` endpoints, Culture pages & form, AdminQueue & MySubmissions integration, and "Culture & Food" navbar dropdown)

**Stage 1 checkpoint:** [x] A contributor can submit a site with a photo → admin approves → it shows in search, map, and homepage. Events added by admin are visible. Screenshots taken.

---

## Final phase: testing, data, survey, report and demo

- [ ] **F1.** Seed real data
- [ ] **F2.** Testing
- [ ] **F3.** Security and performance review
- [ ] **F4.** Community feedback round
- [ ] **F5.** Documentation
- [ ] **F6.** Project report
- [ ] **F7.** Demo preparation
- [ ] **F8.** Final submission package and deployment

---

## Out of scope (only if time allows)

### Stage 2: Added features

- [ ] **11.** Kannada and English language toggle
- [ ] **12.** Metadata, credits and consent on uploads
- [ ] **13.** Document (PDF) archive
- [ ] **14.** Visitor information per site (Tourist Guide core)
- [ ] **15.** Culture Vault module
- [ ] **16.** Cuisine Explorer module
- [ ] **17.** Tourist Guide: nearby places and itineraries
- [ ] **18.** Festival Calendar upgrades and event submission
- [ ] **19.** Rejection reasons and My Submissions page
- [ ] **20.** Oral history and stories section
- [ ] **21.** Image resize and compression
- [ ] **22.** Favourites
- [ ] **23.** Feedback form and contact page
- [ ] **24.** Mobile-responsive polish and accessibility

**Stage 2 checkpoint:** [ ] Kannada-speaking user on a phone can browse sites, culture, dishes, festivals, read visitor info, and contribute. All modules except Translator are live.

### Stage 3: Polish and stretch

- [ ] **25.** Kannada Translator module
- [ ] **26.** QR code per site
- [ ] **27.** Report an issue for damaged or neglected sites
- [ ] **28.** Heritage quiz and Did you know
- [ ] **29.** Admin dashboard and analytics
- [ ] **30.** Event and festival reminders
- [ ] **31.** Video and audio support
- [ ] **32.** Virtual gallery or 360 view for one or two sites

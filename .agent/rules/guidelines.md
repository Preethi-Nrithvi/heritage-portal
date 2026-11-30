# Karnataka Heritage Portal Guidelines

## Project Name
Karnataka Heritage Portal
Always written as "Karnataka Heritage Portal" in headings and the navbar.

### Acceptable Usage
* Karnataka Heritage Portal
* Heritage Portal (short form, after first use)

### Unacceptable Usage
* karnataka heritage portal (all lowercase in the UI)
* HeritagePortal (no space)
* Any lorem ipsum text, anywhere

## Tech Stack
* Frontend: React (Vite), React Router, Axios, Bootstrap
* Backend: Python Flask, Flask-SQLAlchemy, Flask-JWT-Extended, Flask-Bcrypt
* Database: PostgreSQL (UTF-8 by default; Kannada text works out of the box)
* Driver: psycopg2-binary with Flask-SQLAlchemy; DATABASE_URL in .env
  (e.g. postgresql://postgres:PASSWORD@localhost:5432/heritage_portal)
* Map: Leaflet + OpenStreetMap (no API key)
* Source of truth for tasks: docs/TASKS.md

## Color Palette

### Primary Color
Heritage Maroon
* HEX: #7A1F2B
* Use as: Primary brand color, headers, buttons, navbar

### Secondary Colors
Heritage Gold
* HEX: #D9A21B
* Use as: Accents, hover states, highlights, badges

Deep Brown
* HEX: #3B2A20
* Use as: Footer, dark backgrounds, headings

### Neutral Colors
* Cream (#FAF5EC): Page backgrounds
* White (#FFFFFF): Cards, text on dark backgrounds
* Dark Gray (#4A4A4A): Body text
* Border Gray (#E0E0E0): Dividers, input borders

### Status Colors
* Pending: #D9A21B
* Approved: #2E7D32
* Rejected: #C62828

## Typography

### Fonts
* English: Inter (fallback: Helvetica, Arial)
* Kannada: Noto Sans Kannada (must load on every page)

### Font Weights
* Bold (700): Headings
* Semi-Bold (600): Subheadings, labels
* Regular (400): Body text

### Font Sizes
* H1: 32px
* H2: 24px
* H3: 20px
* Body: 16px (never smaller)
* Small: 14px

### Line Height
* Headings: 1.2
* Body: 1.5 (use 1.7 for Kannada text)

## UI Elements

### Buttons
Primary Button
* Background: Heritage Maroon (#7A1F2B)
* Text: White
* Border Radius: 8px
* Hover: Heritage Gold (#D9A21B)

Secondary Button
* Background: Transparent
* Border: 2px solid Heritage Maroon
* Text: Heritage Maroon

### Cards
* Background: White
* Border Radius: 12px
* Shadow: 0 2px 8px rgba(0, 0, 0, 0.08)
* Show cover image, title (English or Kannada), district

### Input Fields
* Border: 1px solid #E0E0E0
* Border Radius: 8px
* Focus Border: Heritage Maroon
* Show a clear error message under the field when invalid

### Layout
* Design mobile first (360px width), then tablet (768px), then desktop (1280px)
* No horizontal scrolling on any page
* Every page needs: loading state, empty state, error state

## Language Rules

### Do
* Store content in `_en` and `_kn` columns
* Show Kannada when selected, fall back to English if Kannada is missing
* Use react-i18next with files `en.json` and `kn.json`
* Save the chosen language in localStorage

### Don't
* Don't hard-code text in components
* Don't use a font that can't render Kannada

## Content Rules
* Every user-submitted item has status: pending, approved or rejected
* Public pages show approved items only
* Every image shows a credit line: "Photo: name, year, source"
* Uploads require a consent checkbox
* Every fact needs a source (ASI, Karnataka Tourism, books, custodian)

## Roles and Permissions
* Visitor: browse, search, filter
* Contributor: submit sites, photos, stories, events; save favourites
* Admin: approve or reject (with reason), edit or delete anything, manage users
* Role checks must be done on the backend API, not only in the React UI

## Code Rules

Scope is Stage 1 only. Do not build Stage 2 or 3 features unless I ask.

### Do
* Work on ONE task at a time from docs/TASKS.md
* Show a plan before writing code
* Use parameterised queries or the ORM only
* Hash passwords with bcrypt
* Keep secrets in .env (never commit it)
* Validate file type (jpg, jpeg, png, webp, pdf) and size (5 MB images, 10 MB PDFs)
* Rename uploaded files with a random ID
* Keep components small and reusable
* Make one git commit per finished task

### Don't
* Don't add features that are not in the current task
* Don't store passwords or tokens in plain text
* Don't build SQL strings with string concatenation
* Don't insert raw HTML from users into pages
* Don't leave debug mode on for the final demo

## Folder Structure
* backend/: app.py, config.py, models/, routes/, utils/, uploads/, tests/
* frontend/src/: components/, pages/, services/api.js, i18n/, assets/
* docs/: TASKS.md, PROGRESS.md, ER diagram, wireframes, screenshots

## Tone of Voice (all website text)
* Respectful: This is about people's heritage and traditions
* Clear: Simple words, short sentences, no jargon
* Welcoming: Invite people to contribute their photos and stories

## After Every Task, the Agent Must
* Run the app and check the task's "Done when" line
* Update docs/PROGRESS.md
* Tell me how to test it manually

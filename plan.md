# Pre-Legal Master Implementation Plan (Tasks PL-1 to PL-3)

## Project Overview
Pre-Legal is an AI-powered platform designed to help users automate the generation of common legal agreements using verified open-source templates. 

The technical stack for this MVP consists of a Next.js frontend (using Tailwind CSS and TypeScript) and a root-level template directory structure. This master plan guides the development process through three disciplined milestones.

---

## Phase 1: Task PL-1 — Project Initialization & Landing Page

### 1. Objective
Establish the baseline project structure, configure rigorous version control rules, and deploy a polished company landing page.

### 2. Deliverables
* **Boilerplate Setup:** Generate a comprehensive .gitignore file in the root directory. It must explicitly ignore node_modules, .env, .env.local, .next/, out/, .venv/, __pycache__/, and .claude/ cache files if necessary.
* **Frontend Setup:** Create a front-end/ directory and initialize a clean Next.js application with TypeScript, ESLint, and Tailwind CSS.
* **Landing Page:** Modify front-end/src/app/page.tsx (or your main layout) to build a professional, clean landing page for the Pre-Legal platform.
  * **Content:** Display a strong value proposition: "Pre-Legal: Empowering businesses with automated, pre-vetted legal documents before the attorney review." 
  * **UI/UX:** Use a modern dark/light aesthetic with Tailwind CSS, including a hero section and a placeholder call-to-action button ("Launch App").

### 3. Git Workflow
* Create a branch named feature/pl-1-initialization.
* Commit changes locally: feat: initialize next.js boilerplate and landing page for PL-1.
* Push and merge into main (locally or via GitHub PR).

### 4. Definition of Done (PL-1)
* [ ] .gitignore is properly configured and active.
* [ ] Next.js runs cleanly locally via npm run dev inside the front-end/ folder.
* [ ] The initial structure is successfully pushed to the remote GitHub repository.

---

## Phase 2: Task PL-2 — Legal Document Templates Curation

### 1. Objective
A data curation milestone to fetch open-source legal template data, standardize it into clean Markdown, and map its variables into a structured JSON configuration file.

### 2. Deliverables
* **Template Extraction:** Locate the official Common Paper open-source contract repositories on GitHub. Extract the raw Markdown (.md) text of their standard Mutual NDA.
* **Local Storage:** Create a root-level directory called templates/ and save the agreement as templates/mutual-nda.md.
* **License & Attribution:** Create a license.txt file in the project root explicitly acknowledging Common Paper as the source and specifying their Creative Commons Attribution 4.0 International (CC BY 4.0) terms.
* **JSON Catalog Mapping:** Generate a valid catalog.json file in the root directory mapping all variable fields found in the Markdown document (e.g., placeholders for Company 1, Company 2, Effective Date, Governing Law).

* catalog.json structure example:
{
  "templates": [
    {
      "id": "mutual-nda",
      "name": "Mutual Non-Disclosure Agreement",
      "version": "1.0",
      "source": "Common Paper",
      "file_path": "templates/mutual-nda.md",
      "variables": [
        { "id": "company_1", "label": "First Party (Your Company)", "type": "string", "placeholder": "e.g., Bananas Inc." },
        { "id": "company_2", "label": "Second Party (Counterparty)", "type": "string", "placeholder": "e.g., Mangoes Inc." },
        { "id": "effective_date", "label": "Effective Date", "type": "date", "placeholder": "Select date" },
        { "id": "governing_law", "label": "Governing Law / Jurisdiction", "type": "string", "placeholder": "e.g., New York" }
      ]
    }
  ]
}

### 3. Git Workflow
* Create a branch named feature/pl-2-templates.
* Commit changes locally: feat: add curated templates, license, and catalog.json for PL-2.
* Push to GitHub and handle the merge process cleanly.

### 4. Definition of Done (PL-2)
* [ ] templates/mutual-nda.md is present and cleanly formatted.
* [ ] license.txt contains valid CC BY 4.0 attribution terms.
* [ ] catalog.json passes strict validation and correctly lists all variables.

---

## Phase 3: Task PL-3 — Interactive NDA Generator & Extensive Testing

### 1. Objective
Build an interactive, high-fidelity UI view inside the Next.js application that dynamically maps input data, gives a live document preview, exports to a polished PDF document, and is strictly verified by an extensive testing suite.

### 2. UI/UX Requirements
* **Split Layout (Side-by-Side):**
  * **Left Side:** A dynamic input form generated programmatically from the variables defined in catalog.json.
  * **Right Side:** A beautifully stylized, live-updating document preview rendering the legal text of templates/mutual-nda.md.
* **Instant Reactivity:** As the user types into any form input on the left, the corresponding placeholder text in the preview on the right must substitute instantaneously without any page reload.
* **Polished Design:** Apply an elegant UI design using Tailwind CSS. Replace boring text buttons with high-quality icons for interactive actions (e.g., clear form, copy document text).

### 3. Functional Requirements
* **PDF Engine:** Implement a client-side or server-side PDF generation script (e.g., using jspdf, html2pdf, or custom printing layouts).
* **Formatting Rules:** Clicking the "Download PDF" button must generate a professional legal document including:
  * A structured Title/Cover page.
  * Precise corporate margins, headers, and legal font typography.
  * A clear footer on the signature page providing the required CC BY 4.0 attribution to Common Paper.

### 4. Rigorous Quality & Testing Suite (CRITICAL)
You must implement a comprehensive automated testing architecture. Do not skip this phase.
* **Target:** Achieve at least 70+ passing test assertions distributed across at least 5 separate test suites.
* **Testing Scope:**
  * Component initialization and initial data parsing from catalog.json.
  * Reactive text binding (verifying that character inputs instantly update the preview pane).
  * Boundary limits and empty/null states for the PDF engine.
  * Form clearance and state resetting.

### 5. Git Workflow & Finalization
* Create a branch named feature/pl-3-generator.
* Commit changes locally: feat: implement interactive side-by-side app with 70+ tests for PL-3.
* Merge the branch locally or via GitHub PR, push to main, and mark the Jira issue as complete using the Atlassian MCP tool.

### 6. Definition of Done (PL-3)
* [ ] The interactive side-by-side app functions without bugs, layout shifting, or compilation errors.
* [ ] Clicking "Download PDF" downloads a perfectly formatted, multi-page legal document.
* [ ] All 70+ automated tests execute and pass successfully.
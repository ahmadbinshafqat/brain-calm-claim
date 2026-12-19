# Calm Claim

Calm Claim is a tiny browser app that turns a pasted or uploaded insurance receipt / claim letter into a clean, step-by-step checklist with deadlines, required fields, extracted amounts, and one-click status tracking.

This MVP is fully local: receipt parsing, checklist generation, and persistence all happen in the browser using TypeScript and `localStorage`.

## Architecture

```mermaid
flowchart LR
  User[User] -->|Paste text or upload .txt/.csv/.md letter| UI[React Vite UI]
  UI --> Parser[Receipt Parser\nregex + keyword rules]
  Parser --> Claim[Claim Model\nvendor, date, amount, dueDate, fields, checklist]
  Claim --> Store[Browser localStorage]
  Store --> UI
  UI -->|Toggle checklist item status| Store
```

## Core feature

1. Paste a receipt / claim letter or upload a text-like file.
2. Click **Generate claim checklist**.
3. The app extracts:
   - vendor / provider / issuer
   - service or statement date
   - total amount
   - due date or deadline
   - claim number, policy number, member ID, phone, email, address, and document requirements when present
4. The app generates one actionable checklist with due dates.
5. Toggle each item between pending and done; status is saved locally.

## Run instructions

Requires Node.js 18+.

```bash
npm install
npm run dev
```

Open the URL shown in your terminal, usually <http://localhost:5173>.

## Build / smoke test

```bash
npm run smoke
```

This runs the production TypeScript/Vite build.

## Environment variables

Copy `.env.example` to `.env` if you want to set optional local values.

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_APP_TITLE` | No | Optional app title for deployments. |

No real secrets are needed for this MVP.

## Example text to try

```text
Blue Harbor Medical Billing
Statement Date: 05/12/2026
Patient: Jordan Lee
Member ID: M-184992
Policy Number: POL-77821
Claim Number: CLM-552019
Total Amount Due: $248.60
Submit claim form, itemized receipt, and Explanation of Benefits by 06/11/2026.
Questions: claims@blueharbor.example or 800-555-0199
Mail to: 100 Harbor Way, Portland, ME 04101
```

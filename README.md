# LabStock

Reagent inventory and purchase requests for a small research lab, in one static web page set.
Built for Assignment 3 of *Introduction to AI Programming* (KENTECH, Fall 2026).

**Live site:** https://YOUR-PROJECT.vercel.app  <!-- replace after deploying -->

## Overview

Lab members often find a reagent bottle empty in the middle of an experiment, and orders are collected through chat messages.
LabStock keeps the lab's reagent list with minimum stock levels and expiry dates, flags what needs attention,
and tracks each purchase request from *Requested* to *Received*. Receiving an order adds the amount to the inventory.

## Main features

| Page | Features |
| --- | --- |
| Dashboard (`index.html`) | Low stock / expiring / open request counts, spending this month vs budget, "Needs attention" list, quick search |
| Inventory (`inventory.html`) | Live search by name or CAS no., filters by location and status, add / edit / delete reagents, record usage, request more, CSV export |
| Purchases (`requests.html`) | Request form (prefilled from an inventory item), status tabs, Requested → Approved → Ordered → Received, automatic stock update on receive, CSV export |
| About (`about.html`) | How it works, settings (lab name, your name, monthly budget), load sample data, delete all data |

Status rules: **Low stock** when quantity ≤ minimum; **Expiring** within 30 days of the expiry date; **Expired** after it.

Sample data (12 reagents, 4 requests) is loaded on the first visit. Catalogue numbers in the sample data are placeholders (`DEMO-xxxx`).

## Tech stack

- HTML5, CSS3 (custom properties, Flexbox, Grid, media queries), vanilla JavaScript (ES2020)
- `localStorage` for data, `<dialog>` for forms, Blob for CSV export
- No framework, no build step, no backend
- Deployed on Vercel

## Project structure

```
labstock/
├── index.html          Dashboard
├── inventory.html      Inventory
├── requests.html       Purchase requests
├── about.html          About and settings
├── favicon.svg
├── css/
│   └── style.css
└── js/
    ├── store.js        Data layer: items, requests, settings, status rules (localStorage)
    ├── common.js       Shared helpers: navigation, formatting, toast, CSV export
    ├── dashboard.js
    ├── inventory.js
    ├── requests.js
    └── about.js
```

## Run locally

No installation is needed. Any static file server works:

```bash
git clone https://github.com/YOUR-ID/labstock.git
cd labstock
python3 -m http.server 8000
# open http://localhost:8000
```

Or open the folder in VS Code and use the *Live Server* extension. Opening `index.html` directly from the file system also works in most browsers.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On [vercel.com](https://vercel.com), choose **Add New → Project** and import the repository.
3. Framework Preset: **Other**. Leave Build Command and Output Directory empty. Click **Deploy**.
4. Every push to `main` redeploys the site.

## Limitations

- Data is stored only in the browser that created it; lab members do not share one list. A shared database is future work.
- Spending counts requests by the date they were marked *Ordered*.

## AI usage

Developed with Claude (Anthropic) as a coding assistant. Details are in the AI development report submitted with the PRD.

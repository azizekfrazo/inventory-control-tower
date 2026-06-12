# Inventory Ageing & Near-Expiry Control Tower

A demo-ready pharma inventory intelligence dashboard built for Ekfrazo.

## Setup

1. Install dependencies:
   ```
   npm install
   ```

2. Copy env file and add your OpenAI key:
   ```
   copy .env.example .env
   ```
   Then open `.env` and replace `your_openai_api_key_here` with your actual key.

3. Seed demo data:
   ```
   npm run seed
   ```

4. Start the server:
   ```
   npm start
   ```

5. Open: http://localhost:3000

## What's in the demo

- 10 pharma products across 6 therapy areas
- 15 stockists across 6 regions of India
- 17 batches spanning all expiry tiers (5 critical, 4 warning, 3 watch, 5 healthy)
- 34 inventory positions with realistic sales velocity data
- AI assistant powered by OpenAI gpt-4o-mini

## AI features

The AI assistant can answer questions about the inventory data in natural language.
It has full context of all batches, stockists, and expiry positions.

Example questions:
- "Which batches will expire in the next 2 weeks?"
- "Which stockist has the highest financial exposure?"
- "Suggest redistribution for the OncoClear batch"
- "How much cold chain inventory is at risk today?"

## Tech Stack

- Backend: Node.js + Express.js
- Database: SQLite via better-sqlite3
- Frontend: Vanilla HTML + CSS + JavaScript (no build step)
- Charts: Chart.js (CDN)
- AI: OpenAI gpt-4o-mini

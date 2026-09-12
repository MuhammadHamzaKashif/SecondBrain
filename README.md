# SecondBrain

A retrieval-augmented study assistant. Upload a PDF and ask questions about it, get a summary, or generate a flashcard-style quiz. Answers are grounded in the uploaded document and cite the source and page when they can.

![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-API-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-pgvector-3FCF8E?style=flat-square&logo=supabase&logoColor=white)

## Features

- PDF ingestion: text is extracted, split into overlapping chunks, embedded, and stored in Supabase
- Question answering over the stored chunks with the top matching chunks injected into the prompt
- One-click document summary
- Quiz generation with multiple-choice questions, correct answer, and an explanation
- Markdown rendering for answers, with citations to source and page

## How retrieval works

1. `POST /api/ingest` parses the PDF, splits it with LangChain's `RecursiveCharacterTextSplitter` (1000 chars, 200 overlap), and embeds each chunk with `text-embedding-004`.
2. Chunks and vectors are inserted into the `documents` table in Supabase.
3. `POST /api/chat` embeds the question, calls the `match_documents` RPC for a cosine similarity search, and passes the top matches to `gemini-2.5-flash-lite`.

## Stack

- Next.js 14 (App Router), React 18, TypeScript
- LangChain text splitter and Google GenAI embeddings
- Google Gemini for generation
- Supabase Postgres with pgvector for storage and similarity search
- `pdf-parse` for extraction, `react-markdown` + `remark-gfm` for rendering

## Layout

```
src/
  app/
    page.tsx              main client UI (chat, upload, quiz)
    api/ingest/route.ts   upload, chunk, embed, store, clear
    api/chat/route.ts     similarity search + generation
    api/summarize/route.ts
    api/quiz/route.ts
    api/files/route.ts
  lib/supabase.ts         service-role client
```

## Environment

Create `.env.local`:

```
GOOGLE_API_KEY=...
NEXT_PUBLIC_SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
```

The Supabase project needs a `documents` table (content, metadata, embedding) and a `match_documents` RPC function for the vector search.

## Running

```bash
npm install
npm run dev
```

## Notes

- The ingest route uses the service role key, so it runs with full database access. Keep this app server-side and never expose the key to the browser.
- The clear action deletes every row in `documents`, not just the current session. There is no per-user scoping yet.

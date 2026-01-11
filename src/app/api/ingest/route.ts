import { NextRequest, NextResponse } from 'next/server';
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { TaskType } from '@google/generative-ai';
import { supabaseAdmin } from '@/lib/supabase';
// import pdf from 'pdf-parse';

export const runtime = 'nodejs';

export async function GET() {
    return NextResponse.json({ status: 'Ingest route is active' });
}

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const file = formData.get('file') as File;

        if (!file) {
            return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
        }

        console.log(`[Ingest] Received file: ${file.name}, size: ${file.size} bytes`);

        const buffer = Buffer.from(await file.arrayBuffer());
        console.log(`[Ingest] Buffer created, length: ${buffer.length}`);

        // Dynamic import to avoid internal bug in pdf-parse/index.js
        const pdf = require('pdf-parse/lib/pdf-parse.js');
        const pdfData = await pdf(buffer);
        console.log(`[Ingest] PDF parsed. Text length: ${pdfData.text?.length || 0}`);
        const text = pdfData.text;

        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: 1000,
            chunkOverlap: 200,
        });

        const output = await splitter.createDocuments([text]);
        console.log(`[Ingest] Created ${output.length} chunks`);

        if (output.length === 0) {
            return NextResponse.json({ error: 'No text extracted from PDF' }, { status: 400 });
        }

        const embeddings = new GoogleGenerativeAIEmbeddings({
            apiKey: process.env.GOOGLE_API_KEY,
            modelName: "text-embedding-004", // Use standard model name
            taskType: TaskType.RETRIEVAL_DOCUMENT,
        });

        const chunks = output.map(doc => doc.pageContent);
        console.log(`[Ingest] Generating embeddings for ${chunks.length} chunks...`);
        const vectors = await embeddings.embedDocuments(chunks);

        if (!vectors || vectors.length === 0) {
            throw new Error('No embeddings generated');
        }

        console.log(`[Ingest] Generated ${vectors.length} vectors. First vector dimension: ${vectors[0].length}`);

        const rows = output.map((doc, i) => ({
            content: doc.pageContent,
            metadata: { ...doc.metadata, source: file.name },
            embedding: vectors[i],
        }));

        console.log(`[Ingest] Inserting ${rows.length} rows into Supabase...`);
        const { error } = await supabaseAdmin.from('documents').insert(rows);

        if (error) {
            console.error('Supabase error:', error);
            return NextResponse.json({ error: 'Failed to store documents' }, { status: 500 });
        }

        return NextResponse.json({ message: 'Success', count: rows.length });
    } catch (error: any) {
        console.error('Ingestion error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE() {
    try {
        const { error } = await supabaseAdmin.from('documents').delete().neq('content', '___placeholder___');
        if (error) throw error;
        return NextResponse.json({ message: 'Database cleared' });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
    try {
        // 1. Get a representative set of chunks
        const { data: documents, error: dbError } = await supabaseAdmin
            .from('documents')
            .select('content')
            .limit(20); // More context for summary

        if (dbError || !documents || documents.length === 0) {
            return NextResponse.json({ error: 'No documents found to summarize.' }, { status: 404 });
        }

        const context = documents.map(d => d.content).join('\n\n---\n\n');

        // 2. Initialize Gemini
        const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY!);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });

        const prompt = `You are a high-level academic assistant. Provide a comprehensive summary of the following document content. 
        Focus on the main themes, key arguments, and essential takeaways. 
        Use Markdown formatting (bullet points, bold text, headings) for clarity.

        Content:
        ${context}

        Executive Summary:`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const summary = response.text();

        return NextResponse.json({ summary });
    } catch (error: any) {
        console.error('Summary error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

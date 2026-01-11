import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
    try {
        // 1. Get some random chunks from the DB to build the quiz
        // In a real app, we might filter by a specific file, but for now we'll take random samples
        const { data: documents, error: dbError } = await supabaseAdmin
            .from('documents')
            .select('content')
            .limit(10);

        if (dbError || !documents || documents.length === 0) {
            return NextResponse.json({ error: 'No documents found to generate a quiz.' }, { status: 404 });
        }

        const context = documents.map(d => d.content).join('\n\n---\n\n');

        // 2. Initialize Gemini
        const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY!);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });

        const prompt = `You are an expert educator. Based on the provided educational text content, generate 5 multiple-choice questions.
        
        Format the output as a JSON array of objects. Each object must have:
        - "question": The question text
        - "options": An array of 4 plain strings. DO NOT include prefixes like "A)", "1)", or "A." in these strings.
        - "answer": The correct option string (must match one of the options exactly)
        - "explanation": A brief explanation of why that answer is correct.

        If the content is insufficient, try to generate general questions related to the topic.

        Text Content:
        ${context}

        JSON Output:`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        // Clean the text in case Gemini adds markdown formatting
        const cleanedJson = text.replace(/```json|```/g, '').trim();
        const quiz = JSON.parse(cleanedJson);

        return NextResponse.json({ quiz });
    } catch (error: any) {
        console.error('Quiz error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

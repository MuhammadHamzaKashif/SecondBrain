import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { TaskType, GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
    return NextResponse.json({ status: 'Chat route is active' });
}

export async function POST(req: NextRequest) {
    try {
        const { question } = await req.json();

        if (!question) {
            return NextResponse.json({ error: 'Question is required' }, { status: 400 });
        }

        // 1. Generate embedding for the question
        const embeddings = new GoogleGenerativeAIEmbeddings({
            apiKey: process.env.GOOGLE_API_KEY,
            modelName: "text-embedding-004",
            taskType: TaskType.RETRIEVAL_QUERY,
        });

        const queryVector = await embeddings.embedQuery(question);

        // 2. Perform similarity search in Supabase
        const { data: documents, error: searchError } = await supabaseAdmin.rpc('match_documents', {
            query_embedding: queryVector,
            match_threshold: 0.5,
            match_count: 3,
        });

        if (searchError) {
            console.error('Search error:', searchError);
            return NextResponse.json({ error: 'Failed to search documents' }, { status: 500 });
        }

        // 3. Prepare context
        const context = documents
            ?.map((doc: any) => {
                const source = doc.metadata?.source ? ` [Source: ${doc.metadata.source}]` : '';
                const pageInfo = doc.metadata?.page ? ` (Page ${doc.metadata.page})` : '';
                return `Content: ${doc.content}${source}${pageInfo}`;
            })
            .join('\n\n');

        // 4. Generate response using Gemini
        const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY!);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' });

        const systemPrompt = `You are a strict academic assistant. Answer the user question using ONLY the context provided below. If the answer is not in the context, say "I cannot find that information in the provided course material." Do not use outside knowledge. Cite the page number if available in metadata.

Context:
${context || 'No relevant context found.'}`;

        const prompt = `${systemPrompt}\n\nQuestion: ${question}\nAnswer:`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        return NextResponse.json({ answer: text, context: documents });
    } catch (error: any) {
        console.error('Chat error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

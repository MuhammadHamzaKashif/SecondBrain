import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';

export async function GET() {
    try {
        // Query unique source names from metadata using raw SQL or RPC if possible, 
        // but for now we'll do a simple select.
        // In a real app, this should be a dedicated 'files' table.
        const { data, error } = await supabaseAdmin
            .from('documents')
            .select('metadata');

        if (error) throw error;

        const sources = Array.from(new Set(data.map(d => d.metadata?.source).filter(Boolean)));

        return NextResponse.json({ files: sources });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

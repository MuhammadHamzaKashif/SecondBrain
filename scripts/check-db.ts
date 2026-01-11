import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkDocs() {
    const { data, count, error } = await supabase
        .from('documents')
        .select('*', { count: 'exact' });

    if (error) {
        console.error('Error fetching documents:', error);
        return;
    }

    console.log(`Total documents: ${count}`);
    if (data && data.length > 0) {
        console.log('Sample document metadata:', data[0].metadata);
        // We can't easily check dimension of a vector type through JS easily without a query, 
        // but we can see if they exist.
    } else {
        console.log('No documents found in the "documents" table. Did you run the ingestion?');
    }
}

checkDocs();

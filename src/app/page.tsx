'use client';

import { useState, useRef } from 'react';

export default function Home() {
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [ingestStatus, setIngestStatus] = useState<{ message: string; type: 'success' | 'error' | null }>({ message: '', type: null });
    const [question, setQuestion] = useState('');
    const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleUpload = async () => {
        if (!file) return;
        setUploading(true);
        setIngestStatus({ message: 'Ingesting document...', type: null });

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch('/api/ingest', {
                method: 'POST',
                body: formData,
            });

            const data = await res.json();
            if (res.ok) {
                setIngestStatus({ message: `Successfully ingested! ${data.count} chunks created.`, type: 'success' });
                setFile(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
            } else {
                setIngestStatus({ message: `Error: ${data.error}`, type: 'error' });
            }
        } catch (err: any) {
            setIngestStatus({ message: `Failed to upload: ${err.message}`, type: 'error' });
        } finally {
            setUploading(false);
        }
    };

    const handleChat = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!question.trim() || loading) return;

        const userMsg = question;
        setQuestion('');
        setChatHistory(prev => [...prev, { role: 'user', content: userMsg }]);
        setLoading(true);

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question: userMsg }),
            });

            const data = await res.json();
            if (res.ok) {
                setChatHistory(prev => [...prev, { role: 'assistant', content: data.answer }]);
            } else {
                setChatHistory(prev => [...prev, { role: 'assistant', content: `Error: ${data.error}` }]);
            }
        } catch (err: any) {
            setChatHistory(prev => [...prev, { role: 'assistant', content: `Failed to fetch response: ${err.message}` }]);
        } finally {
            setLoading(false);
        }
    };

    const handleClear = async () => {
        if (!confirm('Are you sure you want to clear all documents?')) return;
        try {
            const res = await fetch('/api/ingest', { method: 'DELETE' });
            if (res.ok) {
                setIngestStatus({ message: 'Database cleared successfully.', type: 'success' });
            } else {
                const data = await res.json();
                setIngestStatus({ message: `Failed to clear database: ${data.error}`, type: 'error' });
            }
        } catch (err: any) {
            setIngestStatus({ message: `Error: ${err.message}`, type: 'error' });
        }
    };

    return (
        <main className="container">
            <header className="header">
                <h1>Second<span>Brain</span></h1>
                <p>Your Personal Academic Knowledge Base</p>
            </header>

            <div className="grid">
                {/* Ingestion Section */}
                <section className="card glass">
                    <h2>Ingest Knowledge</h2>
                    <p className="card-desc">Upload a PDF to split it into searchable chunks and generate embeddings.</p>

                    <div className="upload-area">
                        <input
                            type="file"
                            accept=".pdf"
                            onChange={(e) => setFile(e.target.files?.[0] || null)}
                            ref={fileInputRef}
                            id="pdf-upload"
                            hidden
                        />
                        <label htmlFor="pdf-upload" className="upload-label">
                            {file ? file.name : 'Choose PDF File'}
                        </label>

                        <button
                            onClick={handleUpload}
                            disabled={!file || uploading}
                            className="btn btn-primary"
                        >
                            {uploading ? 'Processing...' : 'Ingest Document'}
                        </button>

                        <button
                            onClick={handleClear}
                            className="btn btn-danger"
                            style={{ marginTop: '0.5rem' }}
                        >
                            Clear Database
                        </button>
                    </div>

                    {ingestStatus.message && (
                        <div className={`status-msg ${ingestStatus.type}`}>
                            {ingestStatus.message}
                        </div>
                    )}
                </section>

                {/* Chat Section */}
                <section className="card glass">
                    <h2>Consult Your Brain</h2>
                    <div className="chat-container">
                        <div className="chat-messages">
                            {chatHistory.length === 0 && (
                                <div className="empty-chat">
                                    Ask a question about your uploaded documents!
                                </div>
                            )}
                            {chatHistory.map((msg, i) => (
                                <div key={i} className={`message ${msg.role}`}>
                                    <div className="message-content">{msg.content}</div>
                                </div>
                            ))}
                            {loading && <div className="message assistant loading">Typing...</div>}
                        </div>

                        <form onSubmit={handleChat} className="chat-input-area">
                            <input
                                type="text"
                                value={question}
                                onChange={(e) => setQuestion(e.target.value)}
                                placeholder="Ask something..."
                                disabled={loading}
                            />
                            <button type="submit" disabled={!question.trim() || loading} className="btn btn-accent">
                                Send
                            </button>
                        </form>
                    </div>
                </section>
            </div>

            <style jsx>{`
        .container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 2rem;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
        }

        .header {
          text-align: center;
          margin-bottom: 3rem;
          animation: fadeIn 0.8s ease-out;
        }

        .header h1 {
          font-size: 3.5rem;
          margin-bottom: 0.5rem;
        }

        .header h1 span {
          color: var(--primary);
        }

        .header p {
          color: #94a3b8;
          font-size: 1.1rem;
        }

        .grid {
          display: grid;
          grid-template-columns: 1fr 1.5fr;
          gap: 2rem;
          flex-grow: 1;
        }

        .glass {
          background: var(--glass);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid var(--glass-border);
          border-radius: 24px;
        }

        .card {
          padding: 2rem;
          display: flex;
          flex-direction: column;
          box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.3);
        }

        .card h2 {
          font-size: 1.5rem;
          margin-bottom: 1rem;
          color: var(--primary);
        }

        .card-desc {
          color: #94a3b8;
          margin-bottom: 2rem;
          font-size: 0.95rem;
        }

        .upload-area {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .upload-label {
          padding: 1.5rem;
          border: 2px dashed var(--glass-border);
          border-radius: 12px;
          text-align: center;
          cursor: pointer;
          transition: all 0.2s ease;
          color: #cbd5e1;
        }

        .upload-label:hover {
          background: rgba(255, 255, 255, 0.03);
          border-color: var(--primary);
        }

        .btn {
          padding: 0.8rem 1.5rem;
          border-radius: 12px;
          border: none;
          font-weight: 600;
          font-size: 1rem;
        }

        .btn-primary {
          background: var(--primary);
          color: white;
        }

        .btn-primary:hover:not(:disabled) {
          background: var(--primary-hover);
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);
        }

        .btn-accent {
          background: var(--accent);
          color: white;
        }

        .btn-danger {
          background: rgba(239, 68, 68, 0.2);
          color: var(--error);
          border: 1px solid var(--error);
        }

        .btn-danger:hover {
          background: var(--error);
          color: white;
        }

        .btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        /* Chat Styles */
        .chat-container {
          display: flex;
          flex-direction: column;
          height: 500px;
          gap: 1rem;
        }

        .chat-messages {
          flex-grow: 1;
          overflow-y: auto;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
          border-radius: 12px;
          background: rgba(0, 0, 0, 0.2);
        }

        .message {
          max-width: 80%;
          padding: 0.8rem 1.2rem;
          border-radius: 16px;
          line-height: 1.5;
          font-size: 0.95rem;
        }

        .message.user {
          align-self: flex-end;
          background: var(--primary);
          color: white;
          border-bottom-right-radius: 4px;
        }

        .message.assistant {
          align-self: flex-start;
          background: var(--secondary);
          color: #e2e8f0;
          border-bottom-left-radius: 4px;
          border: 1px solid var(--glass-border);
        }

        .message.loading {
          opacity: 0.7;
          font-style: italic;
        }

        .empty-chat {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          color: #64748b;
          font-style: italic;
        }

        .chat-input-area {
          display: flex;
          gap: 0.5rem;
        }

        .chat-input-area input {
          flex-grow: 1;
          background: var(--secondary);
          border: 1px solid var(--glass-border);
          border-radius: 12px;
          padding: 0.8rem 1rem;
          color: white;
          outline: none;
        }

        .chat-input-area input:focus {
          border-color: var(--accent);
          box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.2);
        }

        .status-msg {
          margin-top: 1rem;
          padding: 1rem;
          border-radius: 8px;
          font-size: 0.9rem;
        }

        .status-msg.success {
          background: rgba(16, 185, 129, 0.1);
          color: var(--success);
          border: 1px solid rgba(16, 185, 129, 0.2);
        }

        .status-msg.error {
          background: rgba(239, 68, 68, 0.1);
          color: var(--error);
          border: 1px solid rgba(239, 68, 68, 0.2);
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 900px) {
          .grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
        </main>
    );
}

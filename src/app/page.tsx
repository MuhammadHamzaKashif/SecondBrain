'use client';

import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Toaster, toast } from 'react-hot-toast';
import {
    FileText,
    Send,
    Upload,
    Trash2,
    BookOpen,
    BrainCircuit,
    ChevronRight,
    Loader2,
    X,
    FileQuestion,
    Sparkles
} from 'lucide-react';

export default function Home() {
    // --- State ---
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);

    const [question, setQuestion] = useState('');
    const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
    const [loading, setLoading] = useState(false);

    const [quiz, setQuiz] = useState<any[]>([]);
    const [showQuiz, setShowQuiz] = useState(false);
    const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);
    const [generatingQuiz, setGeneratingQuiz] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const chatEndRef = useRef<HTMLDivElement>(null);

    // --- Effects ---
    useEffect(() => {
        fetchFiles();
    }, []);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatHistory, loading]);

    // --- API Calls ---
    const fetchFiles = async () => {
        try {
            const res = await fetch('/api/files');
            const data = await res.json();
            if (res.ok) setUploadedFiles(data.files || []);
        } catch (err) {
            console.error('Failed to fetch files');
        }
    };

    const handleUpload = async () => {
        if (!file) return;
        setUploading(true);
        const loadingToast = toast.loading('Ingesting PDF...');

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch('/api/ingest', {
                method: 'POST',
                body: formData,
            });

            const data = await res.json();
            if (res.ok) {
                toast.success(`Ingested! ${data.count} chunks created.`, { id: loadingToast });
                setFile(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
                fetchFiles();
            } else {
                toast.error(data.error || 'Upload failed', { id: loadingToast });
            }
        } catch (err: any) {
            toast.error(err.message, { id: loadingToast });
        } finally {
            setUploading(false);
        }
    };

    const handleChat = async (e?: React.FormEvent) => {
        e?.preventDefault();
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
                toast.error(data.error || 'Chat failed');
            }
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleSummarize = async () => {
        setLoading(true);
        setChatHistory(prev => [...prev, { role: 'user', content: "Summarize the document contents for me." }]);
        const loadingToast = toast.loading('Generating summary...');

        try {
            const res = await fetch('/api/summarize', { method: 'POST' });
            const data = await res.json();
            if (res.ok) {
                setChatHistory(prev => [...prev, { role: 'assistant', content: data.summary }]);
                toast.success('Summary ready', { id: loadingToast });
            } else {
                toast.error(data.error || 'Summary failed', { id: loadingToast });
            }
        } catch (err: any) {
            toast.error(err.message, { id: loadingToast });
        } finally {
            setLoading(false);
        }
    };

    const handleGenerateQuiz = async () => {
        setGeneratingQuiz(true);
        const loadingToast = toast.loading('Crafting your quiz...');
        try {
            const res = await fetch('/api/quiz', { method: 'POST' });
            const data = await res.json();
            if (res.ok) {
                setQuiz(data.quiz);
                setCurrentQuizIndex(0);
                setIsFlipped(false);
                setShowQuiz(true);
                toast.success('Quiz generated!', { id: loadingToast });
            } else {
                toast.error(data.error || 'Quiz generation failed', { id: loadingToast });
            }
        } catch (err: any) {
            toast.error(err.message, { id: loadingToast });
        } finally {
            setGeneratingQuiz(false);
        }
    };

    const handleClear = async () => {
        if (!confirm('Are you sure you want to clear all data?')) return;
        try {
            const res = await fetch('/api/ingest', { method: 'DELETE' });
            if (res.ok) {
                toast.success('Database cleared');
                setUploadedFiles([]);
                setChatHistory([]);
            } else {
                toast.error('Failed to clear database');
            }
        } catch (err: any) {
            toast.error(err.message);
        }
    };


    return (
        <div className="app-layout">
            <Toaster position="bottom-right" toastOptions={{ style: { background: '#1e1e24', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' } }} />

            {showQuiz && quiz.length > 0 && (
                <div className="modal-overlay">
                    <div className="quiz-container">
                        <div className="quiz-header">
                            <div className="quiz-progress-info">
                                <h3>Knowledge Check</h3>
                                <span className="quiz-count">Question {currentQuizIndex + 1} of {quiz.length}</span>
                            </div>
                            <button onClick={() => setShowQuiz(false)} className="close-btn"><X size={24} /></button>
                        </div>

                        <div className="quiz-progress-bar">
                            <div
                                className="quiz-progress-fill"
                                style={{ width: `${((currentQuizIndex + 1) / quiz.length) * 100}%` }}
                            ></div>
                        </div>

                        <div className={`quiz-card ${isFlipped ? 'flipped' : ''}`} onClick={() => setIsFlipped(!isFlipped)}>
                            <div className="quiz-card-front">
                                <div className="question-header">
                                    <Sparkles size={20} className="text-primary" />
                                    <span>CHALLENGE</span>
                                </div>
                                <p className="question-text">{quiz[currentQuizIndex].question}</p>
                                <div className="options-grid">
                                    {quiz[currentQuizIndex].options.map((opt: string, i: number) => (
                                        <div key={i} className="option-item">
                                            <span className="option-letter">{String.fromCharCode(65 + i)}</span>
                                            <span className="option-text">{opt}</span>
                                        </div>
                                    ))}
                                </div>
                                <div className="card-spacer"></div>
                                <div className="flip-hint">
                                    <BrainCircuit size={16} />
                                    <span>Click to reveal answer</span>
                                </div>
                            </div>
                            <div className="quiz-card-back">
                                <div className="result-header">
                                    <div className="result-icon-container">
                                        <Sparkles size={24} />
                                    </div>
                                    <h3>Core Concept</h3>
                                </div>

                                <div className="answer-section">
                                    <span className="label">The Correct Answer</span>
                                    <p className="answer-text">{quiz[currentQuizIndex].answer}</p>
                                </div>

                                <div className="explanation-section">
                                    <span className="label">Why This is Correct</span>
                                    <p className="explanation-text">{quiz[currentQuizIndex].explanation}</p>
                                </div>

                                <div className="card-spacer"></div>
                                <div className="flip-hint">
                                    <Sparkles size={16} />
                                    <span>Click to go back</span>
                                </div>
                            </div>
                        </div>

                        <div className="quiz-footer">
                            <button
                                disabled={currentQuizIndex === 0}
                                onClick={(e) => { e.stopPropagation(); setCurrentQuizIndex(i => i - 1); setIsFlipped(false); }}
                                className="btn btn-secondary"
                            >
                                Previous
                            </button>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (currentQuizIndex < quiz.length - 1) {
                                        setCurrentQuizIndex(i => i + 1);
                                        setIsFlipped(false);
                                    } else {
                                        setShowQuiz(false);
                                    }
                                }}
                                className="btn btn-primary"
                            >
                                {currentQuizIndex < quiz.length - 1 ? (
                                    <>
                                        <span>Next Challenge</span>
                                        <ChevronRight size={18} />
                                    </>
                                ) : 'Complete Session'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-header">
                    <div className="logo">
                        <BrainCircuit className="logo-icon" />
                        <h2>Second<span>Brain</span></h2>
                    </div>
                </div>

                <div className="sidebar-content">
                    <div className="upload-section card glass">
                        <h3><Upload size={16} /> Ingest PDF</h3>
                        <input
                            type="file"
                            accept=".pdf"
                            onChange={(e) => setFile(e.target.files?.[0] || null)}
                            ref={fileInputRef}
                            id="pdf-upload-sidebar"
                            hidden
                        />
                        <label htmlFor="pdf-upload-sidebar" className="upload-zone">
                            {file ? (
                                <div className="file-info text-primary">
                                    <FileText size={20} />
                                    <span className="file-name">{file.name}</span>
                                </div>
                            ) : (
                                <div className="upload-placeholder">
                                    <Upload size={24} className="mb-2 opacity-50" />
                                    <span>Browse or Drop PDF</span>
                                </div>
                            )}
                        </label>
                        <button
                            onClick={handleUpload}
                            disabled={!file || uploading}
                            className="btn btn-primary btn-block"
                        >
                            {uploading ? <Loader2 className="spin" size={18} /> : (
                                <>
                                    <BrainCircuit size={18} />
                                    <span>Upload Knowledge</span>
                                </>
                            )}
                        </button>
                    </div>

                    <div className="sidebar-separator"></div>

                    <div className="files-list">
                        <div className="section-title">
                            <h3><BookOpen size={16} /> Attached Files</h3>
                            <button onClick={handleClear} title="Clear all" className="btn btn-danger btn-icon-only">
                                <Trash2 size={14} />
                            </button>
                        </div>
                        {uploadedFiles.length === 0 ? (
                            <p className="empty-state">No files uploaded yet.</p>
                        ) : (
                            <div className="file-items">
                                {uploadedFiles.map((f, i) => (
                                    <div key={i} className="file-item">
                                        <FileText size={14} className="text-primary" />
                                        <span>{f}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="sidebar-footer">
                    <p>v0.2.0 • Pro Assistant</p>
                </div>
            </aside>

            {/* Main Chat Area */}
            <main className="main-content">
                <header className="main-header">
                    <div className="tools">
                        <button onClick={handleSummarize} disabled={loading || uploadedFiles.length === 0} className="tool-btn">
                            <Sparkles size={16} /> Summarize
                        </button>
                        <button onClick={handleGenerateQuiz} disabled={generatingQuiz || uploadedFiles.length === 0} className="tool-btn">
                            <FileQuestion size={16} /> Generate Quiz
                        </button>
                    </div>
                </header>

                <div className="chat-window">
                    <div className="messages-area">
                        {chatHistory.length === 0 && (
                            <div className="welcome-screen">
                                <div className="welcome-icon-container">
                                    <BrainCircuit size={48} className="pulse" />
                                </div>
                                <h2>How can I help you today?</h2>
                                <p>Upload your study materials and start asking questions, generating summaries, or quizzing yourself.</p>
                                <div className="suggested-prompts">
                                    <button onClick={() => setQuestion("Explain the core concepts of this document.")}>"Explain concepts..."</button>
                                    <button onClick={() => setQuestion("What are the most important takeaways?")}>"Key takeaways..."</button>
                                    <button onClick={() => setQuestion("Summarize this PDF.")}>"Summarize PDF..."</button>
                                </div>
                            </div>
                        )}
                        {chatHistory.map((msg, i) => (
                            <div key={i} className={`chat-bubble-container ${msg.role}`}>
                                <div className="avatar">
                                    {msg.role === 'user' ? 'U' : 'AI'}
                                </div>
                                <div className="chat-bubble">
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                        {msg.content}
                                    </ReactMarkdown>
                                </div>
                            </div>
                        ))}
                        {loading && (
                            <div className="chat-bubble-container assistant">
                                <div className="avatar">AI</div>
                                <div className="chat-bubble loading-bubble">
                                    <span className="dot"></span>
                                    <span className="dot"></span>
                                    <span className="dot"></span>
                                </div>
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </div>

                    <form onSubmit={handleChat} className="input-area">
                        <div className="input-container">
                            <textarea
                                value={question}
                                onChange={(e) => setQuestion(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        handleChat();
                                    }
                                }}
                                placeholder="Ask about your documents..."
                                rows={1}
                            />
                            <button type="submit" disabled={!question.trim() || loading} className="send-btn">
                                <Send size={18} />
                            </button>
                        </div>
                    </form>
                </div>
            </main>

            <style jsx>{`
                .app-layout {
                    display: flex;
                    height: 100vh;
                    background: var(--background);
                    color: var(--foreground);
                }

                /* Sidebar */
                .sidebar {
                    width: 300px;
                    border-right: 1px solid var(--glass-border);
                    display: flex;
                    flex-direction: column;
                    background: #0f1115;
                }

                .sidebar-header {
                    padding: 1.5rem;
                    border-bottom: 1px solid var(--glass-border);
                }

                .logo {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                }

                .logo h2 { font-size: 1.25rem; font-weight: 800; }
                .logo span { color: var(--primary); }
                .logo-icon { color: var(--primary); }

                .sidebar-content {
                    flex-grow: 1;
                    padding: 1.5rem;
                    display: flex;
                    flex-direction: column;
                    gap: 2rem;
                    overflow-y: auto;
                }

                .sidebar-footer {
                    padding: 1rem;
                    text-align: center;
                    font-size: 0.75rem;
                    color: #4b5563;
                }

                .card {
                    padding: 1.25rem;
                    border-radius: 16px;
                }

                .sidebar-separator {
                    height: 1px;
                    background: linear-gradient(90deg, transparent, var(--glass-border), transparent);
                    margin: 0.5rem 0;
                    opacity: 0.5;
                }

                .upload-section h3 {
                    font-size: 0.9rem;
                    margin-bottom: 1rem;
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    color: #94a3b8;
                }

                .upload-zone {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    padding: 1.5rem 1rem;
                    border: 1px dashed var(--glass-border);
                    border-radius: 12px;
                    text-align: center;
                    cursor: pointer;
                    margin-bottom: 1rem;
                    transition: all 0.2s;
                    font-size: 0.85rem;
                    color: #cbd5e1;
                    min-height: 100px;
                }

                .upload-zone:hover { border-color: var(--primary); background: rgba(255,255,255,0.02); }

                .upload-placeholder {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 0.5rem;
                }

                .file-info {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    font-weight: 600;
                }

                .btn-block { width: 100%; }

                .files-list { display: flex; flex-direction: column; gap: 1rem; }
                .section-title { 
                    display: flex; 
                    justify-content: space-between; 
                    align-items: center;
                    color: #94a3b8;
                }
                .section-title h3 { font-size: 0.9rem; display: flex; align-items: center; gap: 0.5rem; }
                .clear-btn { background: none; border: none; color: #4b5563; cursor: pointer; }
                .clear-btn:hover { color: var(--error); }

                .file-items { display: flex; flex-direction: column; gap: 0.5rem; }
                .file-item {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    padding: 0.6rem 0.8rem;
                    background: rgba(255,255,255,0.03);
                    border-radius: 8px;
                    font-size: 0.85rem;
                    border: 1px solid transparent;
                }
                .file-item:hover { border-color: var(--glass-border); }

                /* Main Content */
                .main-content {
                    flex-grow: 1;
                    display: flex;
                    flex-direction: column;
                    background: #0a0a0c;
                }

                .main-header {
                    padding: 1rem 2rem;
                    border-bottom: 1px solid var(--glass-border);
                    display: flex;
                    justify-content: flex-end;
                }

                .tools { display: flex; gap: 0.75rem; }
                .tool-btn {
                    padding: 0.5rem 1rem;
                    border-radius: 10px;
                    background: var(--glass);
                    border: 1px solid var(--glass-border);
                    color: #e2e8f0;
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    font-size: 0.85rem;
                    font-weight: 600;
                    transition: all 0.2s;
                }
                .tool-btn:hover:not(:disabled) { 
                    border-color: var(--primary); 
                    background: rgba(99, 102, 241, 0.1); 
                    transform: translateY(-2px);
                }

                /* Buttons */
                .btn {
                    padding: 0.75rem 1.25rem;
                    border-radius: 12px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s ease-in-out;
                    border: none;
                }

                .btn:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                    transform: none;
                    box-shadow: none;
                }

                .btn-primary {
                    background: var(--primary);
                    color: white;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 0.5rem;
                }

                .btn-primary:hover:not(:disabled) {
                    background: var(--primary-hover);
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);
                }

                .btn-secondary {
                    background: var(--secondary);
                    color: #e2e8f0;
                    border: 1px solid var(--glass-border);
                }

                .btn-secondary:hover:not(:disabled) {
                    border-color: var(--primary);
                    background: rgba(99, 102, 241, 0.1);
                    transform: translateY(-2px);
                }

                .btn-accent {
                    background: var(--accent);
                    color: white;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                .btn-danger {
                    background: rgba(239, 68, 68, 0.1);
                    color: var(--error);
                    border: 1px solid rgba(239, 68, 68, 0.2);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 0.5rem;
                    font-size: 0.8rem;
                    padding: 0.6rem;
                }

                .btn-danger:hover {
                    background: var(--error);
                    color: white;
                }

                .btn-icon-only {
                    width: 36px;
                    height: 36px;
                    padding: 0;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                /* Chat */
                .chat-window {
                    flex-grow: 1;
                    display: flex;
                    flex-direction: column;
                    padding: 0;
                    max-width: 900px;
                    margin: 0 auto;
                    width: 100%;
                    overflow: hidden;
                }

                .messages-area {
                    flex-grow: 1;
                    overflow-y: auto;
                    padding: 2rem;
                    display: flex;
                    flex-direction: column;
                    gap: 2rem;
                }

                .pulse { color: var(--primary); animation: pulse 2s infinite; }

                .chat-bubble-container {
                    display: flex;
                    gap: 1rem;
                    max-width: 85%;
                }

                .chat-bubble-container.user { align-self: flex-end; flex-direction: row-reverse; }
                .chat-bubble-container.assistant { align-self: flex-start; }

                .avatar {
                    width: 32px;
                    height: 32px;
                    border-radius: 8px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 0.7rem;
                    font-weight: 800;
                    flex-shrink: 0;
                }

                .user .avatar { background: var(--primary); color: white; }
                .assistant .avatar { background: var(--secondary); border: 1px solid var(--glass-border); color: #94a3b8; }

                .chat-bubble {
                    padding: 1rem 1.25rem;
                    border-radius: 16px;
                    font-size: 0.95rem;
                    line-height: 1.6;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                }

                .user .chat-bubble { background: var(--primary); color: white; border-bottom-right-radius: 4px; }
                .assistant .chat-bubble { background: var(--secondary); color: #e2e8f0; border-bottom-left-radius: 4px; border: 1px solid var(--glass-border); }

                /* Input */
                .input-area { padding: 1.5rem 2rem; position: relative; }
                .input-container {
                    background: var(--secondary);
                    border: 1px solid var(--glass-border);
                    border-radius: 20px;
                    padding: 0.75rem 1.25rem;
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    transition: all 0.2s ease;
                    box-shadow: 0 10px 25px rgba(0,0,0,0.2);
                }
                .input-container:focus-within { 
                    border-color: var(--primary); 
                    box-shadow: 0 10px 30px rgba(99, 102, 241, 0.2);
                }

                textarea {
                    flex-grow: 1;
                    background: none;
                    border: none;
                    color: white;
                    resize: none;
                    padding: 0.25rem 0;
                    font-size: 1rem;
                    max-height: 200px;
                    outline: none;
                    font-family: inherit;
                }

                .send-btn {
                    width: 40px;
                    height: 40px;
                    padding: 0;
                    border-radius: 12px;
                    background: var(--primary);
                    color: white;
                    border: none;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    transition: all 0.2s;
                }
                .send-btn:hover:not(:disabled) {
                    background: var(--primary-hover);
                    transform: scale(1.05);
                }
                .send-btn:disabled { opacity: 0.4; background: #374151; cursor: not-allowed; }

                .welcome-screen {
                    height: 100%;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    text-align: center;
                    padding: 2rem;
                    animation: fadeIn 0.8s ease-out;
                }

                .welcome-screen h2 { 
                    margin: 1.5rem 0 0.5rem; 
                    font-size: 1.8rem; 
                    font-weight: 800;
                    letter-spacing: -0.02em;
                }
                
                .welcome-screen p { 
                    color: #94a3b8; 
                    max-width: 450px; 
                    line-height: 1.6; 
                    margin-bottom: 2.5rem;
                    font-size: 1rem;
                }

                .welcome-icon-container {
                    background: rgba(99, 102, 241, 0.1);
                    padding: 2.5rem;
                    border-radius: 30px;
                    margin-bottom: 2rem;
                    border: 1px solid rgba(99, 102, 241, 0.2);
                    box-shadow: 0 0 40px rgba(99, 102, 241, 0.1);
                }

                .suggested-prompts {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 0.75rem;
                    justify-content: center;
                    max-width: 600px;
                }

                .suggested-prompts button {
                    background: var(--secondary);
                    border: 1px solid var(--glass-border);
                    color: #cbd5e1;
                    padding: 0.6rem 1.2rem;
                    border-radius: 20px;
                    font-size: 0.85rem;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.2s ease;
                }

                .suggested-prompts button:hover {
                    border-color: var(--primary);
                    background: rgba(99, 102, 241, 0.1);
                    color: white;
                    transform: translateY(-2px);
                }

                /* Flashcards / Quiz Modal */
                .modal-overlay {
                    position: fixed;
                    top: 0; left: 0; right: 0; bottom: 0;
                    background: rgba(4, 5, 10, 0.9);
                    backdrop-filter: blur(20px);
                    z-index: 1000;
                    display: flex;
                    align-items: flex-start;
                    justify-content: center;
                    padding: 2rem;
                    overflow-y: auto;
                    animation: overlayFadeIn 0.3s ease-out;
                }

                @keyframes overlayFadeIn {
                    from { opacity: 0; backdrop-filter: blur(0px); }
                    to { opacity: 1; backdrop-filter: blur(20px); }
                }

                .quiz-container {
                    width: 100%;
                    max-width: 700px;
                    padding: 2.5rem;
                    background: rgba(255, 255, 255, 0.02);
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    border-radius: 32px;
                    box-shadow: 0 40px 100px rgba(0,0,0,0.5);
                    animation: modalScaleIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
                }

                @keyframes modalScaleIn {
                    from { opacity: 0; transform: scale(0.9) translateY(20px); }
                    to { opacity: 1; transform: scale(1) translateY(0); }
                }

                .quiz-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 2rem;
                }

                .quiz-progress-info h3 {
                    font-size: 1.5rem;
                    font-weight: 800;
                    margin: 0;
                    letter-spacing: -0.02em;
                }

                .quiz-count {
                    font-size: 0.85rem;
                    color: #64748b;
                    font-weight: 600;
                }

                .quiz-progress-bar {
                    height: 6px;
                    background: rgba(255, 255, 255, 0.05);
                    border-radius: 10px;
                    margin-bottom: 2.5rem;
                    overflow: hidden;
                }

                .quiz-progress-fill {
                    height: 100%;
                    background: linear-gradient(90deg, var(--primary), var(--accent));
                    border-radius: 10px;
                    transition: width 0.4s ease;
                }

                .quiz-card {
                    display: grid;
                    perspective: 2000px;
                    cursor: pointer;
                    margin-bottom: 2.5rem;
                    min-height: 480px;
                }

                .quiz-card-front, .quiz-card-back {
                    grid-area: 1 / 1;
                    width: 100%;
                    backface-visibility: hidden;
                    transition: transform 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                    border-radius: 24px;
                    padding: 2.5rem;
                    display: flex;
                    flex-direction: column;
                    background: rgba(255, 255, 255, 0.03);
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    box-shadow: inset 0 0 20px rgba(255,255,255,0.02);
                }

                .quiz-card-back { 
                    transform: rotateY(180deg); 
                    background: linear-gradient(135deg, rgba(30, 41, 59, 0.8), rgba(15, 23, 42, 0.9));
                    border: 1px solid rgba(99, 102, 241, 0.3);
                }
                
                .quiz-card.flipped .quiz-card-front { transform: rotateY(180deg); }
                .quiz-card.flipped .quiz-card-back { transform: rotateY(360deg); }

                .question-header {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    margin-bottom: 1.5rem;
                }

                .question-header span {
                    font-size: 0.75rem;
                    font-weight: 800;
                    letter-spacing: 0.2rem;
                    color: #64748b;
                }

                .question-text { 
                    font-size: 1.6rem; 
                    font-weight: 700; 
                    margin-bottom: 2.5rem; 
                    line-height: 1.3;
                    letter-spacing: -0.01em;
                }

                .options-grid { 
                    display: grid; 
                    grid-template-columns: 1fr; 
                    gap: 0.75rem; 
                    width: 100%;
                }

                .option-item { 
                    padding: 1rem 1.25rem; 
                    background: rgba(255,255,255,0.04); 
                    border-radius: 16px; 
                    font-size: 0.95rem; 
                    border: 1px solid rgba(255,255,255,0.08);
                    display: flex;
                    align-items: center;
                    gap: 1rem;
                    transition: all 0.2s ease;
                }

                .option-letter {
                    width: 28px;
                    height: 28px;
                    background: rgba(255,255,255,0.1);
                    border-radius: 8px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 0.75rem;
                    font-weight: 800;
                    color: var(--primary);
                }

                .option-text {
                    font-weight: 500;
                    color: #cbd5e1;
                }

                .result-header {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 1rem;
                    margin-bottom: 2rem;
                }

                .result-icon-container {
                    width: 60px;
                    height: 60px;
                    background: rgba(16, 185, 129, 0.15);
                    color: var(--success);
                    border-radius: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 1px solid rgba(16, 185, 129, 0.3);
                }

                .result-header h3 {
                    font-size: 1.2rem;
                    font-weight: 700;
                    margin: 0;
                    color: var(--success);
                }

                .answer-section { 
                    margin-bottom: 2rem; 
                    background: rgba(16, 185, 129, 0.05);
                    padding: 1.5rem;
                    border-radius: 20px;
                    border: 1px solid rgba(16, 185, 129, 0.1);
                    text-align: center;
                }

                .label { 
                    font-size: 0.7rem; 
                    color: #64748b; 
                    text-transform: uppercase; 
                    letter-spacing: 0.15rem; 
                    font-weight: 800; 
                    display: block; 
                    margin-bottom: 0.75rem; 
                }

                .answer-text { 
                    font-size: 1.5rem; 
                    font-weight: 800; 
                    color: white;
                    margin: 0;
                }

                .explanation-section {
                    text-align: center;
                    padding: 0 1rem;
                }

                .explanation-text { 
                    color: #94a3b8; 
                    font-size: 1rem; 
                    line-height: 1.6; 
                }

                .flip-hint { 
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 0.5rem;
                    color: #4b5563; 
                    font-size: 0.75rem;
                    font-weight: 600;
                    margin-top: 1rem;
                }

                .card-spacer { flex-grow: 1; min-height: 1.5rem; }

                .quiz-footer { 
                    display: flex; 
                    justify-content: space-between; 
                    gap: 1rem; 
                }

                /* Loading Dots */
                .loading-bubble { display: flex; gap: 4px; padding: 1rem !important; }
                .dot { width: 8px; height: 8px; background: #4b5563; border-radius: 50%; display: inline-block; animation: dotPulse 1.5s infinite ease-in-out; }
                .dot:nth-child(2) { animation-delay: 0.2s; }
                .dot:nth-child(3) { animation-delay: 0.4s; }

                @keyframes dotPulse { 0%, 100% { transform: scale(0.8); opacity: 0.5; } 50% { transform: scale(1.2); opacity: 1; } }
                @keyframes pulse { 0% { opacity: 0.6; transform: scale(1); } 50% { opacity: 1; transform: scale(1.05); } 100% { opacity: 0.6; transform: scale(1); } }
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
                .spin { animation: spin 1s linear infinite; }
                
                .close-btn { background: none; border: none; color: #94a3b8; cursor: pointer; }

                /* Markdown Override to look nice */
                :global(.chat-bubble p) { margin-bottom: 0.75rem; }
                :global(.chat-bubble p:last-child) { margin-bottom: 0; }
                :global(.chat-bubble ul, .chat-bubble ol) { margin-left: 1.25rem; margin-bottom: 0.75rem; }
                :global(.chat-bubble li) { margin-bottom: 0.25rem; }
                :global(.chat-bubble h1, .chat-bubble h2, .chat-bubble h3) { margin: 1rem 0 0.5rem; font-size: 1.1rem; }
                :global(.chat-bubble blockquote) { border-left: 2px solid var(--primary); padding-left: 1rem; color: #94a3b8; }
            `}</style>
        </div>
    );
}

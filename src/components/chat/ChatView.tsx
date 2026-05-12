import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Sparkles, 
  User, 
  Bot, 
  Image as ImageIcon,
  Paperclip,
  ArrowDown,
  Wand2,
  ChevronDown,
  Trash2,
  Edit2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { auth, db } from '../../lib/firebase';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  doc,
  updateDoc,
  where,
  deleteDoc,
  getDocs,
  writeBatch
} from 'firebase/firestore';
import { Message, PromptTemplate } from '../../types';
import { streamChat } from '../../services/aiService';
import { handleFirestoreError, OperationType } from '../../lib/firestore-errors';
import PromptTemplatesModal from './PromptTemplatesModal';

interface ChatViewProps {
  projectId: string;
}

export default function ChatView({ projectId }: ChatViewProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [model, setModel] = useState('gemini-3-flash');
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState<PromptTemplate | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query(
      collection(db, `projects/${projectId}/messages`),
      where('ownerId', '==', auth.currentUser?.uid),
      orderBy('timestamp', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate() || new Date()
      })) as Message[]);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `projects/${projectId}/messages`);
    });

    return () => unsubscribe();
  }, [projectId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleClearHistory = async () => {
    if (!window.confirm('Are you sure you want to clear the conversation history? This cannot be undone.')) return;
    
    try {
      const q = query(
        collection(db, `projects/${projectId}/messages`),
        where('ownerId', '==', auth.currentUser?.uid)
      );
      const snapshot = await getDocs(q);
      const batch = writeBatch(db);
      snapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();
    } catch (err) {
      console.error('Failed to clear history:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;

    const userMessage = input;
    setInput('');
    setIsStreaming(true);

    try {
      const uid = auth.currentUser?.uid;
      if (!uid) return;

      // 1. Save user message
      await addDoc(collection(db, `projects/${projectId}/messages`), {
        role: 'user',
        content: userMessage,
        timestamp: serverTimestamp(),
        ownerId: uid
      });

      // 2. Prepare Assistant message
      const assistantDoc = await addDoc(collection(db, `projects/${projectId}/messages`), {
        role: 'assistant',
        content: '',
        timestamp: serverTimestamp(),
        ownerId: uid
      });

      // 3. Stream from AI
      let fullContent = '';
      const history = messages.map(m => ({
        role: m.role === 'user' ? 'user' as const : 'model' as const,
        parts: [{ text: m.content }]
      }));
      
      const chatStream = streamChat(userMessage, history, activeTemplate?.systemInstruction);
      
      let lastUpdateTime = Date.now();
      for await (const chunk of chatStream) {
        fullContent += chunk;
        
        // Throttled updates to reduce write volume and contention
        if (Date.now() - lastUpdateTime > 200) {
          try {
            await updateDoc(doc(db, `projects/${projectId}/messages`, assistantDoc.id), {
              content: fullContent
            });
            lastUpdateTime = Date.now();
          } catch (updateErr) {
            console.error('Streaming update failed:', updateErr);
          }
        }
      }

      // Final update to ensure content is complete
      await updateDoc(doc(db, `projects/${projectId}/messages`, assistantDoc.id), {
        content: fullContent
      });

      // 4. Update project timestamp
      try {
        await updateDoc(doc(db, 'projects', projectId), {
          updatedAt: serverTimestamp()
        });
      } catch (updateErr) {
        // Not a critical failure
      }

      // 5. Materialize artifacts
      parseAndSaveArtifacts(fullContent, projectId);

    } catch (error) {
      if (error instanceof Error && error.message.includes('{')) {
        // Already handled by handleFirestoreError
        throw error;
      }
      console.error('Forge error:', error);
      // Fallback for non-firestore errors
    } finally {
      setIsStreaming(false);
    }
  };

  const parseAndSaveArtifacts = async (text: string, pId: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const artifactRegex = /<artifact\s+type="([^"]+)"\s+title="([^"]+)">([\s\S]*?)<\/artifact>/g;
    let match;
    while ((match = artifactRegex.exec(text)) !== null) {
      const [_, type, title, content] = match;
      try {
        await addDoc(collection(db, `projects/${pId}/artifacts`), {
          title,
          type,
          content: content.trim(),
          version: 1,
          projectId: pId,
          ownerId: uid,
          createdAt: serverTimestamp()
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `projects/${pId}/artifacts`);
      }
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Model Selector Bar */}
      <div className="h-10 flex items-center justify-between px-4 border-b border-gray-100 bg-[#f9f9f9] shrink-0 sticky top-0 z-10">
         <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <select 
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="text-[10px] font-bold uppercase tracking-wider text-gray-500 bg-transparent border-none outline-none cursor-pointer hover:text-gray-900 transition-colors"
              >
                <option value="gemini-3-flash">Gemini 3 Flash</option>
                <option value="gemini-3.1-pro">Gemini 3.1 Pro</option>
                <option value="claude-3.5-sonnet" disabled>Claude 3.5 Sonnet</option>
              </select>
            </div>
            <div className="h-3 w-[1px] bg-gray-200" />
            <button 
              onClick={() => setIsTemplatesOpen(true)}
              className={cn(
                "flex items-center gap-1.5 px-2 py-0.5 rounded-md transition-all font-bold",
                activeTemplate ? "bg-blue-50 text-blue-600" : "text-gray-400 hover:text-gray-600"
              )}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span className="text-[10px] font-bold uppercase tracking-wider truncate max-w-[100px]">
                {activeTemplate?.name || 'Blueprint'}
              </span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {activeTemplate && (
              <button 
                onClick={() => {
                  const newPrompt = window.prompt('Edit Blueprint Instructions:', activeTemplate.systemInstruction);
                  if (newPrompt !== null) {
                    setActiveTemplate({ ...activeTemplate, systemInstruction: newPrompt });
                  }
                }}
                className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                title="Edit Blueprint"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            )}
            <div className="h-3 w-[1px] bg-gray-200" />
            <button 
              onClick={handleClearHistory}
              className="p-1 text-gray-400 hover:text-red-500 transition-colors"
              title="Clear History"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
         </div>
         <div className="flex items-center gap-2">
           <div className="flex items-center gap-1 px-2 py-0.5 bg-green-50 rounded-full border border-green-100">
             <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
             <span className="text-[8px] font-bold text-green-600 uppercase tracking-tighter">Mission Active</span>
           </div>
           <div className="text-[9px] text-gray-400 font-bold uppercase tracking-tight">
             {activeTemplate ? 'Custom Forge' : 'Standard Forge'}
           </div>
         </div>
      </div>

      <PromptTemplatesModal 
        isOpen={isTemplatesOpen} 
        onClose={() => setIsTemplatesOpen(false)}
        onSelect={(t) => {
          setActiveTemplate(t);
          setIsTemplatesOpen(false);
        }}
      />

      {/* Messages */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-6 scroll-smooth"
      >
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center opacity-50 space-y-4 px-8">
            <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-blue-600" />
            </div>
            <div className="space-y-1 text-center">
              <p className="text-sm font-medium">Ignite the Forge</p>
              <p className="text-xs text-gray-500">Ask to build a React component, a data dashboard, or a documentation artifact.</p>
            </div>
          </div>
        )}

        {messages.map((m, idx) => (
          <motion.div
            key={m.id || idx}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "flex gap-4 max-w-[90%]",
              m.role === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
            )}
          >
            <div className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center shrink-0 border",
              m.role === 'user' ? "bg-white border-gray-100" : "bg-gray-900 border-gray-800"
            )}>
              {m.role === 'user' ? <User className="w-4 h-4 text-gray-600" /> : <Bot className="w-4 h-4 text-white" />}
            </div>
            <div className={cn(
              "flex flex-col gap-1.5",
              m.role === 'user' ? "items-end" : "items-start"
            )}>
              <div className={cn(
                "px-4 py-3 rounded-2xl text-sm leading-relaxed",
                m.role === 'user' 
                  ? "bg-blue-600 text-white rounded-tr-none" 
                  : "bg-white border border-gray-100 text-gray-800 shadow-sm rounded-tl-none"
              )}>
                {/* Simplified rendering - in real app would use react-markdown */}
                <div className="whitespace-pre-wrap">
                  {m.content.replace(/<artifact[\s\S]*?<\/artifact>/g, '[Artifact Materialized]')}
                </div>
              </div>
              <span className="text-[10px] text-gray-400 font-medium px-1">
                {m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </motion.div>
        ))}
        {isStreaming && (
          <div className="flex gap-4 mr-auto max-w-[90%]">
             <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 border bg-gray-900 border-gray-800">
               <Bot className="w-4 h-4 text-white" />
             </div>
             <div className="flex flex-col gap-1.5">
               <div className="px-4 py-3 bg-white border border-gray-100 text-gray-800 shadow-sm rounded-2xl rounded-tl-none flex items-center gap-2">
                 <div className="flex gap-1">
                   <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0 }} className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                   <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0.2 }} className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                   <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0.4 }} className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                 </div>
               </div>
             </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white border-t border-gray-100">
        <form 
          onSubmit={handleSubmit}
          className="relative group flex items-end gap-2"
        >
          <div className="flex-1 relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Command the forge..."
              className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all resize-none min-h-[52px] max-h-40"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
            />
            <div className="absolute left-3 -top-10 flex gap-2 opacity-0 group-focus-within:opacity-100 transition-opacity pointer-events-none">
              <span className="px-2 py-1 bg-white border border-gray-200 rounded-md text-[10px] text-gray-400 font-bold uppercase shadow-sm">
                Alt + Enter to multi-line
              </span>
            </div>
          </div>
          <button
            type="submit"
            disabled={!input.trim() || isStreaming}
            className={cn(
              "p-3 rounded-xl transition-all shadow-lg active:scale-95 shrink-0",
              input.trim() && !isStreaming 
                ? "bg-blue-600 text-white" 
                : "bg-gray-100 text-gray-400 grayscale"
            )}
          >
            {isStreaming ? <Sparkles className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </form>
        <div className="flex items-center gap-4 mt-3 px-2">
           <button className="flex items-center gap-1.5 text-gray-400 hover:text-gray-600 transition-colors">
              <Paperclip className="w-3.5 h-3.5" />
              <span className="text-[11px] font-medium">Attach</span>
           </button>
           <button className="flex items-center gap-1.5 text-gray-400 hover:text-gray-600 transition-colors">
              <ImageIcon className="w-3.5 h-3.5" />
              <span className="text-[11px] font-medium">Asset</span>
           </button>
        </div>
      </div>
    </div>
  );
}

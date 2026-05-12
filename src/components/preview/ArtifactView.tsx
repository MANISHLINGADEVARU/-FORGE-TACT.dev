import React, { useState, useEffect } from 'react';
import { 
  Code, 
  Eye, 
  FileText, 
  BarChart3, 
  Copy, 
  Download,
  Maximize2 as Maximize,
  RotateCw,
  Search,
  ExternalLink,
  Terminal,
  Layers,
  Clock,
  Save,
  Undo2,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { auth, db } from '../../lib/firebase';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot,
  where,
  updateDoc,
  doc
} from 'firebase/firestore';
import { Artifact } from '../../types';
import { handleFirestoreError, OperationType } from '../../lib/firestore-errors';
import SandboxPreview from './SandboxPreview';
import CodeEditor from './CodeEditor';

interface ArtifactViewProps {
  projectId: string;
}

export default function ArtifactView({ projectId }: ArtifactViewProps) {
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [activeArtifactId, setActiveArtifactId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'preview' | 'code' | 'split'>('preview');
  const [draftContent, setDraftContent] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, `projects/${projectId}/artifacts`),
      where('ownerId', '==', auth.currentUser?.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const arts = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date()
      })) as Artifact[];
      setArtifacts(arts);
      
      if (arts.length > 0 && !activeArtifactId) {
        setActiveArtifactId(arts[0].id!);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `projects/${projectId}/artifacts`);
    });

    return () => unsubscribe();
  }, [projectId]);

  const activeArtifact = artifacts.find(a => a.id === activeArtifactId) || artifacts[0];

  useEffect(() => {
    if (activeArtifact) {
      setDraftContent(activeArtifact.content);
      setSaveSuccess(false);
    }
  }, [activeArtifactId, activeArtifact?.content]);

  const handleSave = async () => {
    if (!activeArtifact || !activeArtifact.id) return;
    setIsSaving(true);
    try {
      await updateDoc(doc(db, `projects/${projectId}/artifacts`, activeArtifact.id), {
        content: draftContent,
        version: (activeArtifact.version || 0) + 1,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.error('Failed to save artifact:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges = activeArtifact && draftContent !== activeArtifact.content;

  const openFullscreen = () => {
    if (!activeArtifact || activeArtifact.type !== 'ui') return;
    
    const win = window.open('about:blank', '_blank');
    if (!win) {
      alert('Please allow popups to open the sandbox in a new window.');
      return;
    }

    const srcDoc = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>${activeArtifact.title} - Sandbox</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css"/>
          <style>
            body { margin: 0; font-family: sans-serif; background: #fff; }
            #root { height: 100vh; width: 100vw; }
          </style>
        </head>
        <body>
          <div id="root">${activeArtifact.content}</div>
        </body>
      </html>
    `;
    win.document.write(srcDoc);
    win.document.close();
  };

  const copyToClipboard = () => {
    if (!activeArtifact) return;
    navigator.clipboard.writeText(activeArtifact.content);
  };

  if (artifacts.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-12 text-center bg-[#fafafa]">
        <motion.div
           initial={{ opacity: 0, scale: 0.9 }}
           animate={{ opacity: 1, scale: 1 }}
           className="w-24 h-24 bg-white border border-gray-100 rounded-3xl flex items-center justify-center mb-6 shadow-sm shadow-blue-100"
        >
          <RotateCw className="w-10 h-10 text-gray-100" />
        </motion.div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2 tracking-tight">Silent Forge</h3>
        <p className="text-xs text-gray-400 max-w-[240px] leading-relaxed mx-auto">
          The workspace is ready to materialize your thoughts. Command the forge in the chat to see results.
        </p>
      </div>
    );
  }

  const getLanguage = (title: string, type: string) => {
    if (title.endsWith('.html')) return 'html';
    if (title.endsWith('.css')) return 'html'; // CSS fits in HTML extension for CM
    if (title.endsWith('.js') || title.endsWith('.ts') || title.endsWith('.tsx') || title.endsWith('.jsx')) return 'javascript';
    if (type === 'ui') return 'html';
    return 'javascript';
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#fafafa]">
      {/* Tabs */}
      <div className="h-12 flex items-center px-4 bg-white border-b border-gray-100 shrink-0 sticky top-0 z-10">
        <div className="flex gap-1 overflow-x-auto no-scrollbar scroll-smooth">
          {artifacts.map((a) => (
            <button
              key={a.id}
              onClick={() => setActiveArtifactId(a.id!)}
              className={cn(
                "px-4 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap border flex items-center gap-2",
                activeArtifactId === a.id 
                  ? "bg-gray-900 border-gray-900 text-white shadow-sm" 
                  : "bg-white border-gray-200 text-gray-500 hover:border-gray-300 shadow-sm"
              )}
            >
              <ArtifactIcon type={a.type} className="w-3 h-3" />
              {a.title}
              <span className="text-[10px] opacity-50">v{a.version}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col min-h-0">
        {/* Toolbar */}
        <div className="h-14 flex items-center justify-between px-6 bg-white border-b border-gray-100 shrink-0">
            <div className="flex items-center gap-6">
              <div className="flex bg-gray-100 p-1 rounded-lg">
                 <button
                   onClick={() => setViewMode('preview')}
                   className={cn(
                     "flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                     viewMode === 'preview' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                   )}
                 >
                   <Eye className="w-3.5 h-3.5" />
                   {activeArtifact.type === 'ui' ? 'Render' : 'Preview'}
                 </button>
                 <button
                   onClick={() => setViewMode('code')}
                   className={cn(
                     "flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                     viewMode === 'code' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                   )}
                 >
                   <Code className="w-3.5 h-3.5" />
                   Source
                 </button>
                 <button
                   onClick={() => setViewMode('split')}
                   className={cn(
                     "flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                     viewMode === 'split' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                   )}
                 >
                   <Layers className="w-3.5 h-3.5" />
                   Split
                 </button>
              </div>
              <div className="h-4 w-[1px] bg-gray-200" />
              <div>
                <h3 className="text-sm font-semibold text-gray-900 tracking-tight">{activeArtifact.title}</h3>
                <p className="text-[10px] text-gray-400 flex items-center gap-1 font-bold uppercase tracking-widest">
                  <Clock className="w-2.5 h-2.5" />
                  Materialized v{activeArtifact.version}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
               {hasChanges && (
                 <div className="flex items-center gap-1 mr-2 animate-in fade-in slide-in-from-right-4">
                    <button 
                      onClick={() => setDraftContent(activeArtifact.content)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold text-gray-500 hover:text-gray-700 uppercase tracking-widest"
                    >
                      <Undo2 className="w-3 h-3" />
                      Discard
                    </button>
                    <button 
                      onClick={handleSave}
                      disabled={isSaving}
                      className={cn(
                        "flex items-center gap-1.5 px-4 py-1.5 text-[10px] font-bold rounded-lg uppercase tracking-widest transition-all",
                        saveSuccess 
                          ? "bg-green-500 text-white" 
                          : "bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-200"
                      )}
                    >
                      {isSaving ? (
                        <RotateCw className="w-3 h-3 animate-spin" />
                      ) : saveSuccess ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Save className="w-3 h-3" />
                      )}
                      {saveSuccess ? 'Saved' : 'Forge Fix'}
                    </button>
                 </div>
               )}
               <button 
                onClick={copyToClipboard}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-all" 
                title="Copy Content"
               >
                 <Copy className="w-4 h-4" />
               </button>
               <button className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-all" title="Download">
                 <Download className="w-4 h-4" />
               </button>
               <button 
                onClick={openFullscreen}
                disabled={activeArtifact.type !== 'ui'}
                className="ml-2 flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gray-900 rounded-xl hover:bg-black disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg active:scale-95 uppercase tracking-wide"
               >
                 <ExternalLink className="w-3.5 h-3.5" />
                 Eject
               </button>
            </div>
          </div>

          {/* Content Viewport */}
          <div className="flex-1 overflow-hidden p-4 md:p-6 lg:p-8 flex items-center justify-center">
             <div className="w-full h-full bg-white rounded-3xl shadow-2xl shadow-gray-200/50 border border-gray-100 overflow-hidden flex flex-col backdrop-blur-xl transition-all">
               {viewMode === 'split' ? (
                 <div className="flex-1 flex divide-x divide-gray-100 overflow-hidden">
                    <div className="flex-1 overflow-hidden bg-[#1e1e1e]">
                       <CodeEditor 
                        value={draftContent} 
                        onChange={setDraftContent}
                        language={getLanguage(activeArtifact.title, activeArtifact.type)}
                       />
                    </div>
                    <div className="flex-1 overflow-auto bg-white">
                       {activeArtifact.type === 'ui' ? (
                          <SandboxPreview 
                            content={draftContent} 
                            type="ui" 
                            allArtifacts={artifacts} 
                          />
                       ) : (
                          <div className="flex-1 flex flex-col items-center justify-center text-center p-12">
                             <Terminal className="w-12 h-12 text-blue-600/10 mb-4" />
                             <h4 className="text-sm font-bold text-gray-400 uppercase tracking-widest">Preview Unavailable</h4>
                             <p className="text-xs text-gray-300 mt-2">Only UI components can be rendered in split view</p>
                          </div>
                       )}
                    </div>
                 </div>
               ) : viewMode === 'preview' ? (
                 <div className="flex-1 overflow-auto flex flex-col bg-white">
                   {activeArtifact.type === 'ui' ? (
                      <SandboxPreview 
                        content={draftContent} 
                        type="ui" 
                        allArtifacts={artifacts} 
                      />
                   ) : activeArtifact.type === 'markdown' ? (
                     <div className="prose prose-slate max-w-none text-gray-700 p-8 overflow-auto">
                        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                          {activeArtifact.content}
                        </pre>
                     </div>
                   ) : activeArtifact.type === 'chart' ? (
                      <div className="flex-1 flex items-center justify-center p-12 bg-white relative">
                        <BarChart3 className="w-32 h-32 text-blue-600/5 animate-pulse" />
                        <div className="absolute flex flex-col items-center">
                          <h4 className="font-bold text-gray-900 uppercase tracking-widest text-sm">Synthetic Insight</h4>
                          <p className="text-[10px] text-gray-400 font-medium">Data materialized from logic layers</p>
                        </div>
                      </div>
                   ) : (
                      <div className="flex-1 flex flex-col items-center justify-center text-center p-12 bg-gray-100/30">
                        <Terminal className="w-12 h-12 text-blue-600/20 mb-4" />
                        <h4 className="text-lg font-bold text-gray-900 mb-2">Code Artifact</h4>
                        <p className="text-sm text-gray-500 mb-6 max-w-md mx-auto leading-relaxed">
                          This logic block has been forged. Switch to source view to inspect or copy the code.
                        </p>
                        <button 
                          onClick={() => setViewMode('code')}
                          className="px-6 py-2 bg-gray-900 text-white rounded-xl text-xs font-bold shadow-lg hover:bg-black transition-all active:scale-95 uppercase tracking-widest"
                        >
                          View Source
                        </button>
                      </div>
                   )}
                 </div>
               ) : (
                 <div className="flex-1 overflow-hidden bg-[#1e1e1e] relative">
                   <div className="sticky top-0 right-0 z-10 flex justify-end p-2 pointer-events-none">
                     <span className="px-2 py-0.5 bg-gray-800/80 backdrop-blur-sm rounded text-[10px] font-bold text-gray-400 uppercase tracking-widest pointer-events-auto">
                        Materialized v{activeArtifact.version}
                     </span>
                   </div>
                   <CodeEditor 
                    value={draftContent} 
                    onChange={setDraftContent}
                    language={activeArtifact.type === 'ui' ? 'html' : 'javascript'}
                   />
                 </div>
               )}
             </div>
          </div>
      </div>
    </div>
  );
}

function ArtifactIcon({ type, className }: { type: string; className?: string }) {
  switch (type) {
    case 'code': return <Terminal className={className} />;
    case 'ui': return <Layers className={className} />;
    case 'chart': return <BarChart3 className={className} />;
    case 'markdown': return <FileText className={className} />;
    default: return <Search className={className} />;
  }
}

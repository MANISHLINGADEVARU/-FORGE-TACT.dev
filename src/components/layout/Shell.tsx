import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { 
  Plus, 
  MessageSquare, 
  Layers, 
  LogOut, 
  Settings, 
  Menu,
  Terminal,
  Clock,
  Edit2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { db } from '../../lib/firebase';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  updateDoc,
  doc
} from 'firebase/firestore';
import { Project } from '../../types';
import { handleFirestoreError, OperationType } from '../../lib/firestore-errors';
import ChatView from '../chat/ChatView';
import ArtifactView from '../preview/ArtifactView';

interface ShellProps {
  user: User;
  onLogout: () => void;
}

export default function Shell({ user, onLogout }: ShellProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'projects'),
      where('ownerId', '==', user.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const projs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Project[];
      setProjects(projs);
      if (projs.length > 0 && !activeProjectId) {
        setActiveProjectId(projs[0].id!);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'projects');
    });

    return () => unsubscribe();
  }, [user.uid]);

  const createNewProject = async () => {
    try {
      const docRef = await addDoc(collection(db, 'projects'), {
        name: 'New Project',
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setActiveProjectId(docRef.id);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'projects');
    }
  };

  const activeProject = projects.find(p => p.id === activeProjectId);

  return (
    <div className="flex h-screen bg-[#F8F9FA] overflow-hidden font-sans text-gray-900">
      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: isSidebarOpen ? 280 : 0, opacity: isSidebarOpen ? 1 : 0 }}
        className="bg-white border-r border-gray-100 flex flex-col h-full overflow-hidden shrink-0"
      >
        <div className="p-4 border-bottom border-gray-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Terminal className="w-4 h-4 text-white" />
            </div>
            <span className="font-semibold tracking-tight">Aether Forge</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <button
            onClick={createNewProject}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors mb-4"
          >
            <Plus className="w-4 h-4" />
            New Mission
          </button>

          <div className="px-3 py-2 text-[10px] uppercase tracking-widest text-gray-400 font-bold">
            Recent Projects
          </div>
          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => setActiveProjectId(p.id!)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-xl transition-all group",
                activeProjectId === p.id 
                  ? "bg-gray-900 text-white shadow-md shadow-gray-200" 
                  : "text-gray-600 hover:bg-gray-50"
              )}
            >
              <MessageSquare className={cn("w-4 h-4", activeProjectId === p.id ? "text-blue-400" : "text-gray-400")} />
              <span className="truncate flex-1 text-left">{p.name}</span>
            </button>
          ))}
        </div>

        <div className="p-4 border-t border-gray-50 mt-auto">
          <div className="flex items-center gap-3 mb-4">
            <img src={user.photoURL || ''} className="w-8 h-8 rounded-full border border-gray-100" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{user.displayName}</p>
              <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button className="flex items-center justify-center h-9 bg-gray-50 text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
              <Settings className="w-4 h-4" />
            </button>
            <button 
              onClick={onLogout}
              className="flex items-center justify-center h-9 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </motion.aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col h-full bg-white relative overflow-hidden">
        {/* Header toolbar */}
        <header className="h-14 border-b border-gray-100 flex items-center justify-between px-4 bg-white/80 backdrop-blur-md z-10 shrink-0">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 hover:bg-gray-50 rounded-lg text-gray-500"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="h-4 w-[1px] bg-gray-200" />
            <div className="flex items-center gap-2">
              <button 
                onClick={() => {
                  const newName = window.prompt('Rename Mission:', activeProject?.name);
                  if (newName && activeProjectId) {
                    updateDoc(doc(db, 'projects', activeProjectId), { name: newName });
                  }
                }}
                className="group flex items-center gap-2 hover:opacity-80 transition-opacity"
              >
                <span className="text-sm font-medium text-gray-900">{activeProject?.name || 'Awaiting Project...'}</span>
                <Edit2 className="w-3 h-3 text-gray-300 group-hover:text-gray-500" />
              </button>
              {activeProject && (
                <div className="flex items-center gap-1.5 px-2 py-0.5 bg-green-50 text-green-600 rounded-full text-[10px] font-bold uppercase tracking-wider">
                  <div className="w-1 h-1 bg-green-500 rounded-full animate-pulse" />
                  Mission Active
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
             <button className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors border border-gray-200/50">
               <Layers className="w-3.5 h-3.5" />
               Audit Trail
             </button>
             <button className="flex items-center gap-2 px-4 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-sm active:scale-95">
               Deploy
             </button>
          </div>
        </header>

        {/* Workspace Panes */}
        <div className="flex-1 flex overflow-hidden">
          {/* Chat Pane */}
          <div className="w-[450px] border-r border-gray-100 flex flex-col h-full bg-[#fcfcfc] shrink-0">
             {activeProjectId ? (
               <ChatView projectId={activeProjectId} />
             ) : (
               <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-400">
                 <MessageSquare className="w-12 h-12 mb-4 opacity-20" />
                 <p className="text-sm">Select or create a mission to begin forging.</p>
               </div>
             )}
          </div>

          {/* Preview/Artifacts Pane */}
          <div className="flex-1 h-full bg-gray-50 overflow-hidden relative">
             {activeProjectId ? (
               <ArtifactView projectId={activeProjectId} />
             ) : (
               <div className="flex-1 h-full flex flex-col items-center justify-center p-8 text-center text-gray-400">
                 <Layers className="w-12 h-12 mb-4 opacity-20" />
                 <p className="text-sm">Artifacts will materialize here as you forge.</p>
               </div>
             )}
          </div>
        </div>
      </main>
    </div>
  );
}

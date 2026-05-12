import React, { useMemo } from 'react';
import { AlertCircle, Terminal, Coffee } from 'lucide-react';

interface SandboxPreviewProps {
  content: string;
  type: 'ui' | 'code';
  allArtifacts?: any[];
}

export default function SandboxPreview({ content, type, allArtifacts = [] }: SandboxPreviewProps) {
  const srcDoc = useMemo(() => {
    let finalContent = content;
    const isReact = content.includes('import React') || 
                    content.includes('export default') || 
                    content.includes('JSX') || 
                    content.includes('useState') || 
                    content.includes('useEffect') ||
                    content.includes('className=');

    // Multi-file resolution for plain HTML/JS/CSS projects
    if (!isReact && type === 'ui') {
      // Resolve CSS references
      const cssArtifacts = allArtifacts.filter(a => a.type === 'code' && (a.title.endsWith('.css') || a.content.includes('{')));
      cssArtifacts.forEach(css => {
        const titleEscaped = css.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const linkRegex = new RegExp(`<link[^>]+href=["']${titleEscaped}["'][^>]*>`, 'g');
        if (linkRegex.test(finalContent)) {
          finalContent = finalContent.replace(linkRegex, `<style>${css.content}</style>`);
        }
      });

      // Resolve JS references
      const jsArtifacts = allArtifacts.filter(a => a.type === 'code' && (a.title.endsWith('.js') || a.title.endsWith('.ts')));
      jsArtifacts.forEach(js => {
        const titleEscaped = js.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const scriptRegex = new RegExp(`<script[^>]+src=["']${titleEscaped}["'][^>]*>\\s*<\\/script>`, 'g');
        if (scriptRegex.test(finalContent)) {
          finalContent = finalContent.replace(scriptRegex, `<script>${js.content}</script>`);
        }
      });
    }
    
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Aether Sandbox</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css"/>
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
          <script>
            tailwind.config = {
              theme: {
                extend: {
                  fontFamily: {
                    sans: ['Inter', 'sans-serif'],
                    mono: ['JetBrains Mono', 'monospace'],
                  },
                }
              }
            }
          </script>
          ${isReact ? `
            <script src="https://unpkg.com/react@18/umd/react.development.js"></script>
            <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
            <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
            <script src="https://unpkg.com/lucide-react@0.344.0/dist/umd/lucide-react.min.js"></script>
            <script src="https://unpkg.com/recharts/umd/Recharts.js"></script>
            <script src="https://unpkg.com/framer-motion@11.11.13/dist/framer-motion.js"></script>
            <script src="https://unpkg.com/clsx@2.1.0/dist/clsx.min.js"></script>
            <script src="https://unpkg.com/tailwind-merge@2.2.1/dist/bundle-umd.js"></script>
          ` : ''}
          <style>
            body { margin: 0; font-family: 'Inter', sans-serif; background: #fff; color: #1a1a1a; min-height: 100vh; }
            #root { height: 100vh; width: 100vw; overflow: auto; }
            .react-error { position: fixed; bottom: 0; left: 0; right: 0; background: #fff1f2; color: #e11d48; padding: 1rem; font-family: 'JetBrains Mono', monospace; font-size: 12px; border-top: 1px solid #fecdd3; z-index: 9999; box-shadow: 0 -4px 12px rgba(0,0,0,0.05); }
            ::-webkit-scrollbar { width: 8px; height: 8px; }
            ::-webkit-scrollbar-track { background: #f9fafb; }
            ::-webkit-scrollbar-thumb { background: #e5e7eb; border-radius: 4px; }
            ::-webkit-scrollbar-thumb:hover { background: #d1d5db; }
          </style>
        </head>
        <body>
          <div id="root"></div>
          
          <script type="${isReact ? 'text/babel' : 'text/javascript'}" data-presets="react, stage-3">
            window.onerror = function(msg, url, line, col, error) {
              const div = document.createElement('div');
              div.className = 'react-error';
              div.innerHTML = '<strong>RUNTIME ERROR:</strong><br/>' + msg + (line ? '<br/>Line: ' + line : '') + (error && error.stack ? '<pre style="margin-top:8px; opacity:0.8">' + error.stack + '</pre>' : '');
              document.body.appendChild(div);
              return false;
            };

            const content = ${JSON.stringify(finalContent)};
            const type = ${JSON.stringify(type)};
            const isReact = ${isReact};

            if (type !== 'ui') {
              document.getElementById('root').innerHTML = '<div class="h-full flex flex-col items-center justify-center p-12 text-center text-gray-400 font-bold uppercase tracking-widest text-[10px] space-y-4"><div>Logic Layer Materialized</div><div class="px-3 py-1 bg-gray-50 border border-gray-100 rounded text-[9px]">Source: javascript/typescript</div></div>';
            } else if (isReact) {
              try {
                // Setup Globals
                const React = window.React;
                const { useState, useEffect, useMemo, useRef, useCallback, createContext, useContext } = React;
                const Lucide = window.Lucide || {};
                const Recharts = window.Recharts || {};
                const motion = (window.Motion || {}).motion;
                const AnimatePresence = (window.Motion || {}).AnimatePresence;
                const { clsx } = window;
                const { twMerge } = window.tailwindMerge || {};

                // UI Utils common in shadcn
                const cn = (...args) => twMerge ? twMerge(clsx(...args)) : clsx(...args);

                // Component Shim
                const components = {
                   cn
                };

                // Remove imports with broad regex
                let code = content
                  .replace(/import\s+[\s\S]*?from\s+['"].*?['"];?/g, '')
                  .replace(/export\s+default\s+/g, 'const App = ')
                  .replace(/export\s+const\s+/g, 'const ');

                // Fallback for anonymous export
                if (!code.includes('const App =')) {
                   code = 'const App = () => { return (' + code + '); }\\n' + code;
                }

                // Append rendering
                code += '\\n\\nconst root = ReactDOM.createRoot(document.getElementById("root")); root.render(<App />);';
                
                eval(code);
              } catch (err) {
                console.error('Sandboxed Render Error:', err);
                const div = document.createElement('div');
                div.className = 'react-error';
                div.innerHTML = '<strong>SANDBOX RENDER ERROR:</strong><br/>' + err.message;
                document.body.appendChild(div);
              }
            } else {
              document.getElementById('root').innerHTML = content;
            }
          </script>
        </body>
      </html>
    `;
  }, [finalContent, type, allArtifacts]);

  return (
    <div className="w-full h-full bg-white relative flex flex-col overflow-hidden">
       <iframe
          key={finalContent} // Force re-render on content change for clean state
          title="Sandbox Preview"
          srcDoc={srcDoc}
          className="flex-1 w-full h-full border-none"
          sandbox="allow-scripts allow-modals"
       />
       <div className="absolute top-3 right-3 flex gap-2">
         <div className="flex items-center gap-1.5 px-2.5 py-1 bg-white/90 backdrop-blur-sm text-blue-600 rounded-full text-[9px] font-bold uppercase tracking-wider border border-blue-100 shadow-sm">
           <Terminal className="w-3 h-3" />
           Aether Sandbox
         </div>
       </div>
    </div>
  );
}

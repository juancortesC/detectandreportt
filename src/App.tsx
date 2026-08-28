/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { Send, Shield, Info, School } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface Message {
  role: 'user' | 'assistant';
  text: string;
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      text: 'Bienvenido al sistema **Detect and Report**. Soy el asistente virtual oficial encargado del registro y localización de objetos perdidos en el establecimiento. ¿Desea reportar un objeto encontrado o consultar por uno extraviado?'
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userText = input.trim();
    setInput('');
    
    const newMessages: Message[] = [...messages, { role: 'user', text: userText }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ messages: newMessages }),
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const data = await response.json();
      setMessages((prev) => [...prev, { role: 'assistant', text: data.text }]);
    } catch (error) {
      console.error('Error communicating with server:', error);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Se ha producido un error de conexión con el sistema central. Por favor, inténtelo nuevamente más tarde.'
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#F1F5F9] text-[#1E293B] font-sans overflow-hidden">
      {/* Header */}
      <header className="h-16 bg-[#1E3A8A] text-white flex items-center justify-between px-4 sm:px-8 border-b-4 border-[#F59E0B] shadow-md z-10 flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-white rounded-md flex items-center justify-center">
            <span className="text-[#1E3A8A] font-bold text-xl italic">DR</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-widest opacity-80">Asistente Virtual Oficial</span>
            <span className="text-base sm:text-lg font-bold leading-tight">Detect & Report</span>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-6 text-sm font-medium">
          <span>Inspectoría General</span>
          <span className="px-3 py-1 bg-white/10 rounded-full border border-white/20">Ciclo Académico 2024</span>
        </div>
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto w-full max-w-4xl mx-auto p-4 sm:p-6 pb-20">
        <div className="flex flex-col gap-6">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[75%] rounded-lg px-5 py-4 shadow-sm border ${
                  msg.role === 'user'
                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex items-center gap-2 mb-3 pb-3 border-b border-slate-100 text-slate-500">
                    <Shield className="w-4 h-4" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Detect & Report</span>
                  </div>
                )}
                
                {msg.role === 'assistant' ? (
                  <div className="markdown-body prose prose-sm sm:prose-base prose-slate max-w-none 
                    prose-p:leading-relaxed prose-p:my-1 
                    prose-ul:my-2 prose-li:my-0.5 
                    prose-strong:text-slate-900">
                    <ReactMarkdown>{msg.text}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="leading-relaxed whitespace-pre-wrap text-sm">{msg.text}</p>
                )}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-white border border-slate-200 rounded-lg px-5 py-4 shadow-sm flex items-center gap-3">
                <div className="flex gap-1">
                  <div className="w-2 h-2 rounded-full bg-slate-300 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 rounded-full bg-slate-300 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 rounded-full bg-slate-300 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span className="text-sm text-slate-500 font-medium">Procesando consulta...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <footer className="bg-slate-100 border-t border-slate-200 p-4 sm:p-6 z-10 flex-shrink-0">
        <div className="max-w-4xl mx-auto bg-white p-6 border border-slate-200 shadow-sm rounded-lg">
          <h2 className="text-sm font-bold uppercase text-slate-500 mb-4 flex items-center gap-2">
            <Send className="w-4 h-4" /> Nuevo Mensaje
          </h2>
          <form
            onSubmit={handleSubmit}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escriba su mensaje aquí..."
              className="flex-1 bg-slate-50 border border-slate-300 px-4 py-3 text-sm focus:ring-1 focus:ring-blue-500 outline-none rounded-none"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="bg-[#1E3A8A] text-white font-bold px-8 py-3 text-sm uppercase tracking-widest hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? '...' : 'Enviar'}
            </button>
          </form>
          <div className="mt-4 p-3 bg-slate-50 border-l-4 border-blue-600 italic text-xs text-slate-600 leading-relaxed">
            Esta plataforma está destinada únicamente a la localización de objetos perdidos en el establecimiento.
          </div>
        </div>
      </footer>
    </div>
  );
}

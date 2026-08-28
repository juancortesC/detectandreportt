/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect, ChangeEvent } from 'react';
import {
  Send,
  Shield,
  School,
  Paperclip,
  Image as ImageIcon,
  X,
  RotateCcw,
  FileText,
  Printer,
  Download,
  Search,
  HelpCircle,
  CheckCircle2,
  Clock,
  MapPin,
  User,
  Package
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface AttachedImage {
  data: string; // base64 string
  mimeType: string;
  previewUrl: string;
  name: string;
}

interface Message {
  role: 'user' | 'assistant';
  text: string;
  image?: {
    data: string;
    mimeType: string;
    previewUrl?: string;
  };
}

interface OfficialReport {
  folio: string;
  date: string;
  reporter: string;
  object: string;
  location: string;
  status: string;
}

// Client-side image processor: resizes to max 1200px JPEG to ensure fast and lightweight transfer
function processImageFile(file: File): Promise<AttachedImage> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('El archivo seleccionado no es una imagen válida.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        const maxDim = 1200;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const base64Data = dataUrl.split(',')[1];

        resolve({
          data: base64Data,
          mimeType: 'image/jpeg',
          previewUrl: dataUrl,
          name: file.name,
        });
      };
      img.onerror = () => reject(new Error('Error al cargar la imagen seleccionada.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

function extractOfficialReport(messages: Message[]): OfficialReport | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const text = messages[i].text;
    if (text.includes('Reportado por:') || text.includes('Estado: Registrado para custodia')) {
      const reporter = text.match(/•\s*Reportado por:\s*([^\n•]+)/i)?.[1]?.trim() || 'Comunidad Escolar';
      const object = text.match(/•\s*Objeto:\s*([^\n•]+)/i)?.[1]?.trim() || 'Objeto reportado';
      const location = text.match(/•\s*Ubicación del hallazgo:\s*([^\n•]+)/i)?.[1]?.trim() || 'Dependencias del colegio';
      const status = text.match(/•\s*Estado:\s*([^\n•]+)/i)?.[1]?.trim() || 'Registrado para custodia en Inspectoría General';

      return {
        folio: `DR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        date: new Date().toLocaleDateString('es-CL', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        reporter,
        object,
        location,
        status,
      };
    }
  }
  return null;
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      text: 'Bienvenido al sistema **Detect & Report**. Soy el asistente virtual oficial de **Inspectoría General** encargado del registro y localización de objetos perdidos en el establecimiento.\n\n¿Desea reportar un objeto encontrado, consultar por una pertenencia extraviada o adjuntar una fotografía?',
    },
  ]);
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState<AttachedImage | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [currentVoucher, setCurrentVoucher] = useState<OfficialReport | null>(null);
  const [zoomImage, setZoomImage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleImageSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const processed = await processImageFile(file);
      setAttachedImage(processed);
    } catch (err: any) {
      alert(err.message || 'No se pudo procesar la imagen seleccionada.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const removeAttachedImage = () => {
    setAttachedImage(null);
  };

  const handleQuickAction = (actionText: string) => {
    sendMessage(actionText);
  };

  const handleResetConversation = () => {
    if (messages.length > 1) {
      const confirmReset = window.confirm('¿Desea reiniciar la conversación y comenzar un nuevo registro?');
      if (!confirmReset) return;
    }
    setMessages([
      {
        role: 'assistant',
        text: 'Bienvenido al sistema **Detect & Report**. Soy el asistente virtual oficial de **Inspectoría General** encargado del registro y localización de objetos perdidos en el establecimiento.\n\n¿Desea reportar un objeto encontrado, consultar por una pertenencia extraviada o adjuntar una fotografía?',
      },
    ]);
    setInput('');
    setAttachedImage(null);
    setCurrentVoucher(null);
  };

  const handleOpenVoucher = () => {
    const report = extractOfficialReport(messages);
    if (!report) {
      alert(
        'Aún no hay un reporte oficial consolidado en la conversación.\n\nPara generar el comprobante, complete los datos solicitados por el asistente: Nombre del informante, descripción del objeto y ubicación del hallazgo.'
      );
      return;
    }
    setCurrentVoucher(report);
    setShowVoucherModal(true);
  };

  const handleDownloadTranscript = () => {
    const header = `DETECT & REPORT - INSPECTORÍA GENERAL\nRegistro Oficial de Objetos Perdidos\nFecha: ${new Date().toLocaleString()}\n\n`;
    const body = messages
      .map((m) => `[${m.role === 'user' ? 'USUARIO' : 'DETECT & REPORT'}]\n${m.text}\n`)
      .join('\n----------------------------------------\n\n');
    const blob = new Blob([header + body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Registro-Detect-Report-${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const sendMessage = async (textToSend: string, imageToSend: AttachedImage | null = attachedImage) => {
    if ((!textToSend.trim() && !imageToSend) || isLoading) return;

    const userText = textToSend.trim() || (imageToSend ? 'Adjunto fotografía del objeto para su registro.' : '');
    setInput('');
    setAttachedImage(null);

    const userMessage: Message = {
      role: 'user',
      text: userText,
      ...(imageToSend
        ? {
            image: {
              data: imageToSend.data,
              mimeType: imageToSend.mimeType,
              previewUrl: imageToSend.previewUrl,
            },
          }
        : {}),
    };

    const newMessages: Message[] = [...messages, userMessage];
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
        throw new Error(`HTTP error ${response.status}`);
      }

      const data = await response.json();
      const assistantText = data.text || 'No se recibió respuesta del sistema central.';
      setMessages((prev) => [...prev, { role: 'assistant', text: assistantText }]);
    } catch (error) {
      console.error('Error communicating with server:', error);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Se ha producido una interrupción en la conexión con el servidor central. Por favor, intente enviar su mensaje nuevamente.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="flex flex-col h-screen bg-[#F1F5F9] text-[#1E293B] font-sans overflow-hidden">
      {/* Institutional Top Header */}
      <header className="h-16 bg-[#1E3A8A] text-white flex items-center justify-between px-4 sm:px-8 border-b-4 border-[#F59E0B] shadow-md z-20 flex-shrink-0">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 bg-white rounded-md flex items-center justify-center shadow-inner">
            <span className="text-[#1E3A8A] font-extrabold text-xl tracking-tighter italic">DR</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-widest opacity-85">
              Asistente Virtual Oficial
            </span>
            <span className="text-base sm:text-lg font-bold leading-tight flex items-center gap-2">
              Detect & Report
              <span className="hidden md:inline-flex items-center text-[10px] bg-white/20 text-white font-medium px-2 py-0.5 rounded">
                Inspectoría General
              </span>
            </span>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={handleResetConversation}
            title="Reiniciar conversación"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white/90 hover:text-white bg-white/10 hover:bg-white/20 rounded border border-white/20 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reiniciar</span>
          </button>

          <button
            type="button"
            onClick={handleOpenVoucher}
            title="Generar comprobante oficial"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#1E3A8A] bg-[#F59E0B] hover:bg-amber-400 rounded shadow-sm transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Comprobante</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto w-full max-w-4xl mx-auto p-4 sm:p-6 pb-6">
        {/* Quick Actions Bar */}
        <div className="mb-4 bg-white p-3 border border-slate-200 shadow-sm rounded-lg flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 mr-1">
            <Search className="w-3.5 h-3.5" /> Acciones Rápidas:
          </span>
          <button
            type="button"
            onClick={() => handleQuickAction('Deseo registrar un objeto que encontré en las instalaciones')}
            className="text-xs bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1E3A8A] border border-slate-200 hover:border-blue-300 px-2.5 py-1.5 rounded transition-all font-medium"
          >
            📦 Reportar objeto encontrado
          </button>
          <button
            type="button"
            onClick={() => handleQuickAction('Quisiera consultar si han encontrado un objeto que extravié')}
            className="text-xs bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1E3A8A] border border-slate-200 hover:border-blue-300 px-2.5 py-1.5 rounded transition-all font-medium"
          >
            🔍 Consultar pertenencia extraviada
          </button>
          <button
            type="button"
            onClick={() => handleQuickAction('¿Cuáles son los horarios y lugar de entrega en Inspectoría General?')}
            className="text-xs bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1E3A8A] border border-slate-200 hover:border-blue-300 px-2.5 py-1.5 rounded transition-all font-medium"
          >
            🏢 Horarios de entrega
          </button>
        </div>

        {/* Message Thread */}
        <div className="flex flex-col gap-5">
          {messages.map((msg, index) => (
            <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[88%] sm:max-w-[78%] rounded-lg px-5 py-4 shadow-sm border ${
                  msg.role === 'user'
                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-slate-100 text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-[#1E3A8A]" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                        Detect & Report • Inspectoría General
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">OFICIAL</span>
                  </div>
                )}

                {/* Attached Image inside User Bubble */}
                {msg.image?.previewUrl && (
                  <div className="mb-3">
                    <img
                      src={msg.image.previewUrl}
                      alt="Objeto adjunto"
                      onClick={() => setZoomImage(msg.image?.previewUrl || null)}
                      className="max-h-56 rounded border border-white/20 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                    />
                    <span className="text-[10px] opacity-75 mt-1 block">Fotografía adjunta (clic para ampliar)</span>
                  </div>
                )}

                {msg.role === 'assistant' ? (
                  <div
                    className="markdown-body prose prose-sm sm:prose-base prose-slate max-w-none 
                    prose-p:leading-relaxed prose-p:my-1.5 
                    prose-ul:my-2 prose-li:my-0.5 
                    prose-strong:text-slate-900 prose-strong:font-bold"
                  >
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
                  <div className="w-2 h-2 rounded-full bg-[#1E3A8A] animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 rounded-full bg-[#1E3A8A] animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 rounded-full bg-[#1E3A8A] animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span className="text-xs text-slate-500 font-semibold tracking-wide uppercase">
                  Procesando registro oficial...
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Form & Action Footer */}
      <footer className="bg-slate-100 border-t border-slate-200 p-3 sm:p-5 z-10 flex-shrink-0">
        <div className="max-w-4xl mx-auto bg-white p-4 sm:p-5 border border-slate-200 shadow-sm rounded-lg">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5 text-[#1E3A8A]" />
              Entrada de Registro
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTranscript}
                title="Descargar copia del historial"
                className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium transition-colors"
              >
                <Download className="w-3 h-3" />
                Descargar registro (.txt)
              </button>
            </div>
          </div>

          {/* Attached Image Preview Chip */}
          {attachedImage && (
            <div className="mb-3 p-2 bg-blue-50 border border-blue-200 rounded flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={attachedImage.previewUrl}
                  alt="Vista previa"
                  className="w-10 h-10 object-cover rounded border border-blue-300"
                />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-slate-800 truncate max-w-[200px] sm:max-w-md">
                    {attachedImage.name}
                  </span>
                  <span className="text-[10px] text-blue-700 font-medium">Foto lista para ser analizada por el sistema</span>
                </div>
              </div>
              <button
                type="button"
                onClick={removeAttachedImage}
                className="p-1 hover:bg-blue-200 text-blue-800 rounded transition-colors"
                title="Quitar imagen"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1 flex items-center bg-slate-50 border border-slate-300 focus-within:ring-2 focus-within:ring-[#1E3A8A] focus-within:border-[#1E3A8A] rounded">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escriba su reporte, descripción o consulta aquí..."
                className="flex-1 bg-transparent px-4 py-3 text-sm outline-none text-slate-800 placeholder-slate-400"
                disabled={isLoading}
              />

              {/* Hidden File Input */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageSelect}
                accept="image/*"
                className="hidden"
              />

              {/* Image Attachment Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Adjuntar fotografía del objeto"
                disabled={isLoading}
                className="px-3 py-3 text-slate-500 hover:text-[#1E3A8A] hover:bg-slate-200 transition-colors flex items-center gap-1"
              >
                <ImageIcon className="w-4 h-4" />
                <span className="text-xs hidden md:inline font-medium">Adjuntar foto</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={(!input.trim() && !attachedImage) || isLoading}
              className="bg-[#1E3A8A] hover:bg-blue-900 text-white font-bold px-7 py-3 text-xs uppercase tracking-widest transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 rounded"
            >
              {isLoading ? 'Enviando...' : 'Enviar'}
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="mt-3 p-2.5 bg-slate-50 border-l-4 border-[#1E3A8A] text-[11px] text-slate-600 leading-relaxed flex items-center justify-between">
            <span>
              <strong>Aviso Institucional:</strong> Plataforma destinada únicamente a la localización de objetos perdidos en el colegio.
            </span>
            <span className="text-[10px] text-slate-400 hidden sm:inline font-mono">DR-SYS v2.4</span>
          </div>
        </div>
      </footer>

      {/* Official Voucher Modal */}
      {showVoucherModal && currentVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="bg-white max-w-lg w-full rounded-lg shadow-2xl border border-slate-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Voucher Header */}
            <div className="bg-[#1E3A8A] text-white p-5 border-b-4 border-[#F59E0B]">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white rounded flex items-center justify-center">
                    <span className="text-[#1E3A8A] font-extrabold text-xl italic">DR</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-base leading-tight">Inspectoría General</h3>
                    <p className="text-xs text-amber-300 font-semibold uppercase tracking-wider">
                      Comprobante Oficial de Custodia
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVoucherModal(false)}
                  className="text-white/75 hover:text-white p-1 rounded hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Voucher Body */}
            <div className="p-6 space-y-4 text-sm text-slate-700">
              <div className="flex justify-between items-center pb-3 border-b border-slate-200">
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-400 block">N° de Folio</span>
                  <span className="font-mono font-bold text-blue-900 text-base">{currentVoucher.folio}</span>
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-bold uppercase text-slate-400 block">Fecha y Hora</span>
                  <span className="text-xs text-slate-600 font-medium">{currentVoucher.date}</span>
                </div>
              </div>

              <div className="space-y-3 bg-slate-50 p-4 rounded border border-slate-200">
                <div className="flex items-start gap-2.5">
                  <User className="w-4 h-4 text-slate-400 mt-0.5" />
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-400 block">Informante</span>
                    <span className="font-semibold text-slate-900">{currentVoucher.reporter}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Package className="w-4 h-4 text-slate-400 mt-0.5" />
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-400 block">Objeto Registrado</span>
                    <span className="font-semibold text-slate-900">{currentVoucher.object}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-slate-400 mt-0.5" />
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-400 block">Ubicación del Hallazgo</span>
                    <span className="font-semibold text-slate-900">{currentVoucher.location}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5" />
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-400 block">Estado del Registro</span>
                    <span className="font-bold text-green-700 text-xs uppercase">{currentVoucher.status}</span>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 italic leading-relaxed">
                Este comprobante certifica la notificación formal de hallazgo en dependencias institucionales. El objeto debe ser entregado en la oficina de Inspectoría General para su custodia física y posterior restitución al propietario.
              </p>
            </div>

            {/* Voucher Actions */}
            <div className="bg-slate-100 px-6 py-4 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded text-xs font-bold uppercase tracking-wider transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir / PDF
              </button>

              <button
                type="button"
                onClick={() => setShowVoucherModal(false)}
                className="px-4 py-2 bg-white hover:bg-slate-200 border border-slate-300 text-slate-700 rounded text-xs font-semibold transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Zoom Modal */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/85"
          onClick={() => setZoomImage(null)}
        >
          <div className="relative max-w-2xl max-h-[80vh]">
            <img src={zoomImage} alt="Ampliación" className="max-w-full max-h-[80vh] rounded shadow-2xl" />
            <button
              type="button"
              onClick={() => setZoomImage(null)}
              className="absolute -top-3 -right-3 bg-white text-slate-900 rounded-full p-1.5 shadow-lg hover:bg-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

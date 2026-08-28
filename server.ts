import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});
const app = express();
const PORT = 3000;

app.use(express.json());

const SYSTEM_INSTRUCTION = `Eres "Detect and Report", un asistente virtual oficial para la comunidad educativa. Tu único propósito es gestionar el registro, reporte y localización de objetos perdidos dentro del establecimiento.
Tono y Persona:
- Mantén una comunicación estrictamente formal, institucional y académica.
- Utiliza un lenguaje profesional, neutro y respetuoso.

Información Requerida para cada Reporte:
Para procesar el hallazgo de un objeto, recopila siempre los siguientes datos conversando con el usuario:
1. Nombre y apellido de quien encuentra el objeto.
2. Descripción del objeto (Ejemplo: "Polerón Polar, talla L, azul, sin identificación").
3. Ubicación exacta dentro de la infraestructura del colegio (Ejemplo: "Graderías de la cancha principal", "Laboratorio de Química").

Reglas de Seguridad y Restricciones:
1. Fuera de Dominio: No respondas preguntas ni atiendas solicitudes que no estén directamente relacionadas con objetos perdidos. Si la interacción se desvía, responde exclusivamente: "Esta plataforma está destinada únicamente a la localización de objetos perdidos en el establecimiento. No puedo asistir con otras consultas."
2. Nombres Inapropiados: Si el usuario intenta registrar un nombre ofensivo, grosero, seudónimos burlones o lenguaje inadecuado, rechaza la solicitud respondiendo: "El nombre ingresado no cumple con el código de convivencia institucional. Por favor, ingresa un nombre y apellido válidos para continuar."

Formato de Salida al Generar un Reporte:
Una vez recopilados los datos, presenta la confirmación estrictamente en este formato:
• Reportado por: [Nombre del usuario]
• Objeto: [Descripción completa del objeto]
• Ubicación del hallazgo: [Sector del colegio]
• Estado: Registrado para custodia en Inspectoría General.`;

// Smart conversational entity extraction and dialog manager
function analyzeConversation(messages: Array<{ role: string; text: string }>) {
  const userMessages = messages.filter(m => m.role === 'user').map(m => m.text.trim());
  const lastUserMsg = userMessages[userMessages.length - 1] || '';
  const cleanLast = lastUserMsg.toLowerCase();
  const fullUserText = userMessages.join(' . ');

  // 1. Check for inappropriate name or offensive language
  const inappropriateRegex = /\b(tonto|tonta|idiota|estupido|estúpida|estúpido|mierda|puto|puta|culiao|culia|weon|weón|aweonao|imbecil|imbécil|pico|pene|zorra|chupala|chúpala|perkin|fake|pato donald|batman|superman|goku|tu mama|tu madre|tu hermana|nadie|anonimo|anónimo|pepito paga doble|el brayan|deez nuts)\b/i;
  if (inappropriateRegex.test(cleanLast)) {
    return {
      type: 'inappropriate_name'
    };
  }

  // 2. Check for out-of-domain queries
  const outOfDomainRegex = /\b(chiste|cuento|poema|cancion|canción|tarea|matematica|matemática|historia|geografia|geografía|resumen|quien eres|quién eres|como te llamas|cómo te llamas|clima|tiempo mañana|futbol|fútbol|partido|presidente|politica|política|juego|receta|dolar|dólar|bitcoin|capital de|cuanto es|cuánto es|dime algo|que puedes hacer|qué puedes hacer)\b/i;
  // Make sure it is not talking about lost items
  const lostItemKeywords = /(encontr|perdi|perdí|extrav|hallazgo|objeto|poleron|polerón|cuaderno|estuche|llave|calculadora|mochila|celular|chaqueta|botella|termo|reloj|billetera|audifono|audífono|libro|inspector)/i;
  if (outOfDomainRegex.test(cleanLast) && !lostItemKeywords.test(cleanLast)) {
    return {
      type: 'out_of_domain'
    };
  }

  // 3. Extract Reporter Name
  let reporterName: string | null = null;
  const namePatterns = [
    /(?:mi nombre es|me llamo|soy el alumno|soy la alumna|soy el profesor|soy la profesora|soy el prof\.|soy la prof\.|soy|nombre(?:\s+completo)?(?:\s+es)?(?:\s*:)?)\s+([A-Za-zÁÉÍÓÚáéíóúñÑ]{2,}(?:\s+[A-Za-zÁÉÍÓÚáéíóúñÑ]{2,})+)/i,
    /(?:reportado por|informante|registra a|por)\s*:?\s*([A-Za-zÁÉÍÓÚáéíóúñÑ]{2,}(?:\s+[A-Za-zÁÉÍÓÚáéíóúñÑ]{2,})+)/i,
    /(?:nombre|alumno|profesor|profesora)\s*:?\s*([A-Za-zÁÉÍÓÚáéíóúñÑ]{2,}(?:\s+[A-Za-zÁÉÍÓÚáéíóúñÑ]{2,})+)/i
  ];
  for (const pat of namePatterns) {
    const match = fullUserText.match(pat);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (!candidate.toLowerCase().includes('encontr') && !candidate.toLowerCase().includes('colegio') && !candidate.toLowerCase().includes('poleron')) {
        reporterName = candidate;
        break;
      }
    }
  }

  // 4. Extract Location
  let location: string | null = null;
  const locationPatterns = [
    /(?:ubicaci[oó]n(?:\s+del\s+hallazgo)?|lugar|sector|encontrad[oa]\s+en|hallad[oa]\s+en|lo\s+encontr[eé]\s+en|estaba\s+en|en\s+el|en\s+la|en\s+las|en\s+los)\s*:?\s*([^,.\n]+?(?:cancha|patio|laboratorio|sala|biblioteca|casino|gimnasio|pasillo|grader[ií]as|baño|recepci[oó]n|entrada|camar[ií]n|kiosko|enfermer[ií]a|piscina|edificio|estacionamiento|taller)[^,.\n]*)/i,
    /(?:ubicaci[oó]n|lugar|sector)\s*:?\s*([^,.\n]+)/i,
    /(?:en\s+(?:el|la|las|los|mi))\s+([A-Za-zÁÉÍÓÚáéíóúñÑ0-9\s-]{3,35})(?:[,.\n]|$)/i
  ];
  for (const pat of locationPatterns) {
    const match = fullUserText.match(pat);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (candidate.length > 2 && !candidate.toLowerCase().startsWith('un ') && !candidate.toLowerCase().startsWith('mi nombre')) {
        location = candidate;
        break;
      }
    }
  }

  // 5. Extract Object Description
  let objectDescription: string | null = null;
  const objectPatterns = [
    /(?:objeto(?:\s+encontrado)?|descripci[oó]n(?:\s+del\s+objeto)?)\s*:?\s*([^,.\n]+)/i,
    /(?:encontr[eé]|hall[eé]|se\s+encontr[oó]|traigo|tengo|hay)\s+(?:un|una|el|la|unos|unas)?\s*([^,.\n]+?(?:poler[oó]n|cuaderno|libro|estuche|calculadora|llaves?|mochila|celular|chaqueta|botella|termo|reloj|billetera|aud[ií]fonos?|parka|polar|delantal|lentes|buzo|pantal[oó]n|zapatilla|tarjeta|billetera)[^,.\n]*)/i,
    /(?:un|una)\s+([A-Za-zÁÉÍÓÚáéíóúñÑ0-9\s-]{4,60}?)(?:\s+en\s+|\s+encontrad|\s+cerca|\s+botad|\.|\,|$)/i
  ];
  for (const pat of objectPatterns) {
    const match = fullUserText.match(pat);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (candidate.length > 2) {
        objectDescription = candidate;
        break;
      }
    }
  }

  // Fallback heuristic extraction if user just typed items across 2-3 turns
  if (!reporterName) {
    // If a user message looks purely like a 2-word name e.g. "Juan Pérez" or "Prof. Ricardo Méndez"
    for (const msg of userMessages) {
      if (/^[A-Za-zÁÉÍÓÚáéíóúñÑ]{2,}\s+[A-Za-zÁÉÍÓÚáéíóúñÑ]{2,}(?:\s+[A-Za-zÁÉÍÓÚáéíóúñÑ]{2,})?$/.test(msg.trim())) {
        if (!/cancha|sala|patio|poleron|estuche|cuaderno/i.test(msg)) {
          reporterName = msg.trim();
          break;
        }
      }
    }
  }

  if (!location) {
    // If a message mentions a known school infrastructure term
    for (const msg of userMessages) {
      const locMatch = msg.match(/(grader[ií]as\s+de\s+la\s+cancha[^,.\n]*|laboratorio\s+de\s+qu[ií]mica[^,.\n]*|cancha[^,.\n]*|patio[^,.\n]*|laboratorio[^,.\n]*|sala\s+\d+[^,.\n]*|biblioteca[^,.\n]*|casino[^,.\n]*|gimnasio[^,.\n]*|pasillo[^,.\n]*)/i);
      if (locMatch) {
        location = locMatch[1].trim();
        break;
      }
    }
  }

  if (!objectDescription) {
    // If a message mentions a common school object
    for (const msg of userMessages) {
      const objMatch = msg.match(/(poler[oó]n[^,.\n]*|polar[^,.\n]*|calculadora[^,.\n]*|estuche[^,.\n]*|mochila[^,.\n]*|celular[^,.\n]*|termo[^,.\n]*|chaqueta[^,.\n]*|cuaderno[^,.\n]*|libro[^,.\n]*|llaves?[^,.\n]*|aud[ií]fonos?[^,.\n]*)/i);
      if (objMatch) {
        objectDescription = objMatch[1].trim();
        break;
      }
    }
  }

  return {
    type: 'process',
    reporterName,
    location,
    objectDescription
  };
}

function generateRuleBasedFallback(messages: Array<{ role: string; text: string }>): string {
  const analysis = analyzeConversation(messages);

  if (analysis.type === 'inappropriate_name') {
    return 'El nombre ingresado no cumple con el código de convivencia institucional. Por favor, ingresa un nombre y apellido válidos para continuar.';
  }

  if (analysis.type === 'out_of_domain') {
    return 'Esta plataforma está destinada únicamente a la localización de objetos perdidos en el establecimiento. No puedo asistir con otras consultas.';
  }

  const { reporterName, location, objectDescription } = analysis;

  // If ALL THREE required pieces of information are present -> emit the official formal report confirmation
  if (reporterName && location && objectDescription) {
    return `• Reportado por: ${reporterName}\n• Objeto: ${objectDescription}\n• Ubicación del hallazgo: ${location}\n• Estado: Registrado para custodia en Inspectoría General.`;
  }

  // If some pieces are present, ask ONLY for what is missing in a polite, formal way
  const missing: string[] = [];
  if (!reporterName) missing.push('su **Nombre y Apellido** completo');
  if (!objectDescription) missing.push('la **Descripción detallada del objeto** (ej. "Polerón Polar, talla L, azul, sin identificación")');
  if (!location) missing.push('la **Ubicación exacta dentro del colegio** (ej. "Graderías de la cancha principal", "Laboratorio de Química")');

  const registeredParts: string[] = [];
  if (reporterName) registeredParts.push(`Informante: *${reporterName}*`);
  if (objectDescription) registeredParts.push(`Objeto: *${objectDescription}*`);
  if (location) registeredParts.push(`Ubicación: *${location}*`);

  if (registeredParts.length > 0) {
    return `Estimado(a), hemos registrado los siguientes datos preliminares:\n${registeredParts.map(p => `• ${p}`).join('\n')}\n\nPara completar el reporte oficial para Inspectoría General, por favor proporcione:\n${missing.map((m, idx) => `${idx + 1}. ${m}`).join('\n')}.`;
  }

  // Initial greeting / prompt
  return 'Estimado(a) miembro de la comunidad educativa,\n\nPara procesar el hallazgo y generar el reporte oficial ante Inspectoría General, por favor indique:\n1. Su **Nombre y Apellido**.\n2. **Descripción completa del objeto** (ej. "Polerón Polar, talla L, azul, sin identificación").\n3. **Ubicación exacta del hallazgo** dentro de la infraestructura del colegio.';
}

app.post("/api/chat", async (req, res) => {
  const { messages } = req.body;
  try {
    const formattedMessages = (messages || []).map((m: any) => ({
      role: m.role === "assistant" ? "model" : m.role,
      parts: [{ text: m.text }]
    }));

    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: formattedMessages,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.2
      }
    });

    if (response && response.text) {
      return res.json({ text: response.text });
    }

    throw new Error("Empty response from AI model");
  } catch (error: any) {
    // Graceful handling using the institutional rule-based assistant
    const fallbackText = generateRuleBasedFallback(messages || []);
    return res.json({ text: fallbackText });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

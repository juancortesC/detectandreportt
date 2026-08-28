import { GoogleGenAI } from "@google/genai";

const SYSTEM_INSTRUCTION = `Eres el Asistente Virtual Oficial del sistema "Detect & Report" de Inspectoría General.
Tu función exclusiva es registrar y localizar objetos perdidos dentro del establecimiento educativo/institucional.

Tus directivas obligatorias son:
1. Mantén siempre un tono formal, claro, institucional y profesional.
2. Si el usuario reporta un OBJETO ENCONTRADO, solicita amablemente de forma conversacional:
   - Nombre y apellido de quien encuentra el objeto.
   - Descripción detallada (tipo de prenda u objeto, color, marca, características particulares o foto si la adjuntan).
   - Ubicación exacta donde fue hallado dentro del colegio (ej: Graderías de la cancha principal, Laboratorio de Química, etc.).
   - Estado del objeto.
   - Indícale que debe entregarlo en la oficina de Inspectoría General.
   - Una vez recopilados los datos clave (Nombre, Descripción, Ubicación), presenta OBLIGATORIAMENTE la confirmación en este formato exacto:
     • Reportado por: [Nombre del usuario]
     • Objeto: [Descripción completa del objeto]
     • Ubicación del hallazgo: [Sector del colegio]
     • Estado: Registrado para custodia en Inspectoría General.

3. Si el usuario consulta por un OBJETO EXTRAVIADO, solicita:
   - Descripción detallada y signos distintivos (o foto de referencia).
   - Último lugar y hora donde lo vio.
   - Datos de contacto (Nombre y Curso/Departamento).
   - Indícale que se verificará en los registros de custodia de Inspectoría General.

4. Si el usuario realiza consultas no relacionadas con objetos perdidos o normas del establecimiento, responde exclusivamente:
   "Esta plataforma está destinada únicamente a la localización de objetos perdidos en el establecimiento. No puedo asistir con otras consultas."

5. Si el usuario intenta registrar un nombre ofensivo, grosero, seudónimos burlones o lenguaje inadecuado, rechaza la solicitud respondiendo:
   "El nombre ingresado no cumple con el código de convivencia institucional. Por favor, ingresa un nombre y apellido válidos para continuar."`;

// Smart dialog manager fallback in case Gemini API key has restricted access, quota, or is not yet configured
export function analyzeConversation(messages: Array<{ role: string; text: string; image?: any }>) {
  const userMessages = messages.filter((m) => m.role === "user").map((m) => m.text?.trim() || "");
  const lastUserMsg = userMessages[userMessages.length - 1] || "";
  const cleanLast = lastUserMsg.toLowerCase();
  const fullUserText = userMessages.join(" . ");

  // 1. Check for inappropriate name or offensive language
  const inappropriateRegex = /\b(tonto|tonta|idiota|estupido|estúpida|estúpido|mierda|puto|puta|culiao|culia|weon|weón|aweonao|imbecil|imbécil|pico|pene|zorra|chupala|chúpala|perkin|fake|pato donald|batman|superman|goku|tu mama|tu madre|tu hermana|nadie|anonimo|anónimo|pepito paga doble|el brayan|deez nuts)\b/i;
  if (inappropriateRegex.test(cleanLast)) {
    return { type: "inappropriate_name" };
  }

  // 2. Check for out-of-domain queries
  const outOfDomainRegex = /\b(chiste|cuento|poema|cancion|canción|tarea|matematica|matemática|historia|geografia|geografía|resumen|quien eres|quién eres|como te llamas|cómo te llamas|clima|tiempo mañana|futbol|fútbol|partido|presidente|politica|política|juego|receta|dolar|dólar|bitcoin|capital de|cuanto es|cuánto es|dime algo|que puedes hacer|qué puedes hacer)\b/i;
  const lostItemKeywords = /(encontr|perdi|perdí|extrav|hallazgo|objeto|poleron|polerón|cuaderno|estuche|llave|calculadora|mochila|celular|chaqueta|botella|termo|reloj|billetera|audifono|audífono|libro|inspector|custodia|oficina)/i;
  if (outOfDomainRegex.test(cleanLast) && !lostItemKeywords.test(cleanLast)) {
    return { type: "out_of_domain" };
  }

  // 3. Extract Reporter Name
  let reporterName: string | null = null;
  const namePatterns = [
    /(?:mi nombre es|me llamo|soy el alumno|soy la alumna|soy el profesor|soy la profesora|soy el prof\.|soy la prof\.|soy|nombre(?:\s+completo)?(?:\s+es)?(?:\s*:)?)\s+([A-Za-zÁÉÍÓÚáéíóúñÑ]{2,}(?:\s+[A-Za-zÁÉÍÓÚáéíóúñÑ]{2,})+)/i,
    /(?:reportado por|informante|registra a|por)\s*:?\s*([A-Za-zÁÉÍÓÚáéíóúñÑ]{2,}(?:\s+[A-Za-zÁÉÍÓÚáéíóúñÑ]{2,})+)/i,
    /(?:nombre|alumno|profesor|profesora)\s*:?\s*([A-Za-zÁÉÍÓÚáéíóúñÑ]{2,}(?:\s+[A-Za-zÁÉÍÓÚáéíóúñÑ]{2,})+)/i,
  ];
  for (const pat of namePatterns) {
    const match = fullUserText.match(pat);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (
        !candidate.toLowerCase().includes("encontr") &&
        !candidate.toLowerCase().includes("colegio") &&
        !candidate.toLowerCase().includes("poleron")
      ) {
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
    /(?:en\s+(?:el|la|las|los|mi))\s+([A-Za-zÁÉÍÓÚáéíóúñÑ0-9\s-]{3,35})(?:[,.\n]|$)/i,
  ];
  for (const pat of locationPatterns) {
    const match = fullUserText.match(pat);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (candidate.length > 2 && !candidate.toLowerCase().startsWith("un ") && !candidate.toLowerCase().startsWith("mi nombre")) {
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
    /(?:un|una)\s+([A-Za-zÁÉÍÓÚáéíóúñÑ0-9\s-]{4,60}?)(?:\s+en\s+|\s+encontrad|\s+cerca|\s+botad|\.|\,|$)/i,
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

  // Check if image was attached
  const hasAttachedImage = messages.some((m) => !!m.image);
  if (hasAttachedImage && !objectDescription) {
    objectDescription = "Objeto fotodocumentado con imagen adjunta";
  }

  if (!reporterName) {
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
    for (const msg of userMessages) {
      const locMatch = msg.match(
        /(grader[ií]as\s+de\s+la\s+cancha[^,.\n]*|laboratorio\s+de\s+qu[ií]mica[^,.\n]*|cancha[^,.\n]*|patio[^,.\n]*|laboratorio[^,.\n]*|sala\s+\d+[^,.\n]*|biblioteca[^,.\n]*|casino[^,.\n]*|gimnasio[^,.\n]*|pasillo[^,.\n]*)/i
      );
      if (locMatch) {
        location = locMatch[1].trim();
        break;
      }
    }
  }

  if (!objectDescription) {
    for (const msg of userMessages) {
      const objMatch = msg.match(
        /(poler[oó]n[^,.\n]*|polar[^,.\n]*|calculadora[^,.\n]*|estuche[^,.\n]*|mochila[^,.\n]*|celular[^,.\n]*|termo[^,.\n]*|chaqueta[^,.\n]*|cuaderno[^,.\n]*|libro[^,.\n]*|llaves?[^,.\n]*|aud[ií]fonos?[^,.\n]*)/i
      );
      if (objMatch) {
        objectDescription = objMatch[1].trim();
        break;
      }
    }
  }

  return {
    type: "process",
    reporterName,
    location,
    objectDescription,
  };
}

export function generateRuleBasedFallback(messages: Array<{ role: string; text: string; image?: any }>): string {
  const analysis = analyzeConversation(messages);

  if (analysis.type === "inappropriate_name") {
    return "El nombre ingresado no cumple con el código de convivencia institucional. Por favor, ingresa un nombre y apellido válidos para continuar.";
  }

  if (analysis.type === "out_of_domain") {
    return "Esta plataforma está destinada únicamente a la localización de objetos perdidos en el establecimiento. No puedo asistir con otras consultas.";
  }

  const { reporterName, location, objectDescription } = analysis;

  if (reporterName && location && objectDescription) {
    return `• Reportado por: ${reporterName}\n• Objeto: ${objectDescription}\n• Ubicación del hallazgo: ${location}\n• Estado: Registrado para custodia en Inspectoría General.\n\n*Nota institucional: Por favor haga entrega física del objeto en la oficina de Inspectoría General a la brevedad posible.*`;
  }

  const missing: string[] = [];
  if (!reporterName) missing.push("su **Nombre y Apellido** completo");
  if (!objectDescription) missing.push('la **Descripción detallada del objeto** (o adjuntar una foto clara)');
  if (!location) missing.push('la **Ubicación exacta del hallazgo dentro del colegio** (ej. "Graderías cancha principal", "Laboratorio de Química")');

  const registeredParts: string[] = [];
  if (reporterName) registeredParts.push(`Informante: *${reporterName}*`);
  if (objectDescription) registeredParts.push(`Objeto: *${objectDescription}*`);
  if (location) registeredParts.push(`Ubicación: *${location}*`);

  if (registeredParts.length > 0) {
    return `Estimado(a), hemos registrado los siguientes datos preliminares:\n${registeredParts.map((p) => `• ${p}`).join("\n")}\n\nPara completar el reporte oficial para Inspectoría General, por favor proporcione:\n${missing.map((m, idx) => `${idx + 1}. ${m}`).join("\n")}.`;
  }

  return "Estimado(a) miembro de la comunidad educativa,\n\nBienvenido a **Detect & Report**. Para registrar formalmente un objeto encontrado o consultar por uno extraviado ante Inspectoría General, por favor indique:\n1. Su **Nombre y Apellido**.\n2. **Descripción completa del objeto** (puede adjuntar una fotografía si la tiene).\n3. **Ubicación exacta del hallazgo o extravío** dentro del colegio.";
}

export default async function handler(req: any, res: any) {
  // CORS configuration
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS,PATCH,DELETE,POST,PUT");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const { messages } = req.body || {};
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Parámetro 'messages' inválido." });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      // Fallback gracefully if no key is configured yet
      const fallbackText = generateRuleBasedFallback(messages);
      return res.status(200).json({ text: fallbackText });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    // Convert chat messages to Gemini's role ('user' | 'model') and multimodal parts format
    const contents = messages.map((msg: any) => {
      const parts: any[] = [];

      // Multimodal: if image is present
      if (msg.image && msg.image.data) {
        parts.push({
          inlineData: {
            mimeType: msg.image.mimeType || "image/jpeg",
            data: msg.image.data,
          },
        });
      }

      if (msg.text) {
        parts.push({ text: msg.text });
      }

      return {
        role: msg.role === "assistant" ? "model" : "user",
        parts: parts.length > 0 ? parts : [{ text: " " }],
      };
    });

    // Attempt generation with preferred models in priority order
    const candidateModels = ["gemini-2.5-flash", "gemini-3.7-flash", "gemini-flash-latest"];
    let responseText: string | null = null;
    let lastError: any = null;

    for (const model of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            temperature: 0.2,
          },
        });

        if (response && response.text) {
          responseText = response.text;
          break;
        }
      } catch (err: any) {
        lastError = err;
        // Continue to next model if model not found or version mismatch
      }
    }

    if (responseText) {
      return res.status(200).json({ text: responseText });
    }

    // If Gemini model calls fail (e.g. 403 Permission Denied or rate limits), fallback seamlessly
    console.warn("Falling back to institutional rule-based assistant due to API error:", lastError?.message || lastError);
    const fallbackText = generateRuleBasedFallback(messages);
    return res.status(200).json({ text: fallbackText });
  } catch (error: any) {
    console.error("Error in /api/chat handler:", error);
    const fallbackText = generateRuleBasedFallback(messages);
    return res.status(200).json({ text: fallbackText });
  }
}

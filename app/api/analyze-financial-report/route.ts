// app/api/analyze-financial-report/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { extractText, getDocumentProxy } from 'unpdf'; // ✅ library baru

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'google/gemma-2-9b-it:free';
const FALLBACK_MODEL = process.env.OPENROUTER_FALLBACK_MODEL || 'meta-llama/llama-3.2-3b-instruct:free';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  if (!OPENROUTER_API_KEY) {
    return NextResponse.json(
      { success: false, error: 'OpenRouter API key tidak dikonfigurasi.' },
      { status: 500 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    if (!file) throw new Error('File PDF tidak ditemukan');
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      throw new Error('Format file harus PDF');
    }

    // Ekstrak teks dengan unpdf
    const arrayBuffer = await file.arrayBuffer();
    const buffer = new Uint8Array(arrayBuffer);
    const pdf = await getDocumentProxy(buffer);
    const { text } = await extractText(pdf, { mergePages: true });
    let pdfText = text;

    // Batasi panjang teks
    if (pdfText.length > 15000) {
      pdfText = pdfText.slice(0, 15000) + '\n...[teks dipotong karena terlalu panjang]';
    }

    // Bangun prompt
    const prompt = `
Anda adalah analis keuangan profesional yang ahli dalam membaca laporan keuangan perusahaan.
Berikut adalah teks hasil ekstraksi dari laporan keuangan (PDF) sebuah emiten:

\`\`\`
${pdfText}
\`\`\`

Berdasarkan data di atas, berikan analisis komprehensif dalam format JSON valid (tanpa markdown code fences) dengan struktur berikut:
{
  "skorKesehatan": number (0-100),
  "ringkasan": "ringkasan singkat kondisi keuangan emiten (3-5 kalimat)",
  "profitabilitas": "analisis profitabilitas (margin laba, ROE, ROA, dll.)",
  "likuiditas": "analisis likuiditas (current ratio, quick ratio, kas, dll.)",
  "solvabilitas": "analisis solvabilitas (debt ratio, DER, dll.)",
  "pertumbuhan": "analisis pertumbuhan pendapatan dan laba dari tahun ke tahun",
  "risiko": "potensi risiko keuangan yang terlihat dari laporan",
  "rekomendasi": "rekomendasi untuk investor (beli/tahan/jual) disertai alasan singkat",
  "poinPenting": ["poin penting 1", "poin penting 2", "poin penting 3"]
}

Gunakan bahasa Indonesia yang baik dan mudah dipahami. Jangan gunakan markdown formatting.`;

    // Fungsi untuk fetch dengan model tertentu
    async function callOpenRouter(model: string, prompt: string) {
      const response = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'http://localhost:3000',
          'X-Title': 'My Investment Tracker',
        },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.2, max_tokens: 1500 }),
      });
      return response;
    }

    let usedModel = OPENROUTER_MODEL;
    let response = await callOpenRouter(OPENROUTER_MODEL, prompt);
    if (response.status === 429 && FALLBACK_MODEL) {
      console.warn('Rate limit pada model utama, mencoba fallback...');
      usedModel = FALLBACK_MODEL;
      response = await callOpenRouter(FALLBACK_MODEL, prompt);
    }

    if (!response.ok) {
      const errText = await response.text();
      console.error('OpenRouter error:', response.status, errText);
      throw new Error(`OpenRouter API error ${response.status}: ${errText}`);
    }

    const completion = await response.json();
    let content: string = completion.choices?.[0]?.message?.content || '';

    content = content
      .replace(/^```json\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    // Fungsi perbaikan JSON terpotong
    const tryParse = (text: string): any => {
      try { return JSON.parse(text); } catch {}
      const repaired = text.trimEnd();
      const lastBrace = repaired.lastIndexOf('}');
      const lastBracket = repaired.lastIndexOf(']');
      if (lastBracket > lastBrace && !repaired.endsWith(']')) {
        const attempt = repaired + '}]}';
        try { return JSON.parse(attempt); } catch {}
      }
      if (lastBrace > lastBracket && !repaired.endsWith('}')) {
        const attempt = repaired + '}';
        try { return JSON.parse(attempt); } catch {}
        const attempt2 = repaired + ']}';
        try { return JSON.parse(attempt2); } catch {}
      }
      const attemptAll = repaired + '}]}';
      try { return JSON.parse(attemptAll); } catch {}
      throw new Error('Tidak dapat memperbaiki JSON');
    };

    let analysis: any;
    try {
      analysis = tryParse(content);
    } catch (parseError) {
      const cleaned = content.replace(/[\u0000-\u001F]+/g, ' ');
      try {
        analysis = tryParse(cleaned);
      } catch (secondError) {
        console.error('JSON parse error. Original content:', content);
        throw new Error('Respons AI tidak valid. Coba lagi.');
      }
    }

    if (
      typeof analysis.skorKesehatan !== 'number' ||
      typeof analysis.ringkasan !== 'string' ||
      typeof analysis.profitabilitas !== 'string' ||
      typeof analysis.likuiditas !== 'string'
    ) {
      throw new Error('Format respons AI tidak sesuai');
    }

    return NextResponse.json({ success: true, analysis, model: usedModel });
  } catch (error: any) {
    console.error('Financial report analysis error:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal menganalisis laporan: ' + error.message },
      { status: 500 }
    );
  }
}
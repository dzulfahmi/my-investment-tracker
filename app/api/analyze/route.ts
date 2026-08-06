// app/api/analyze/route.ts
import { NextRequest, NextResponse } from 'next/server';

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const MODEL = process.env.OPENROUTER_MODEL || 'google/gemma-2-9b-it:free';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

export async function POST(request: NextRequest) {
  if (!OPENROUTER_API_KEY) {
    return NextResponse.json(
      { success: false, error: 'OpenRouter API key tidak dikonfigurasi. Tambahkan OPENROUTER_API_KEY di .env.local' },
      { status: 500 }
    );
  }

  try {
    const formData = await request.formData();
    const portfolioDataRaw = formData.get('portfolioData') as string;
    if (!portfolioDataRaw) throw new Error('Data portofolio tidak ditemukan');
    const portfolioData = JSON.parse(portfolioDataRaw);

    const file = formData.get('file') as File | null;
    const freeText = formData.get('freeText') as string || ''; // ✅ ambil teks bebas

    let combinedContent = '';

    // Baca file jika ada
    if (file) {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      // Asumsi file teks (csv/txt)
      combinedContent = new TextDecoder().decode(buffer);
      // Potong jika terlalu panjang
      if (combinedContent.length > 8000) {
        combinedContent = combinedContent.slice(0, 8000) + '\n... [dipotong]';
      }
    }

    // Gabung dengan teks bebas
    if (freeText.trim()) {
      if (combinedContent) combinedContent += '\n\n--- Catatan Tambahan ---\n\n';
      combinedContent += freeText.trim();
    }

    // Bangun prompt
    let prompt = `
Anda adalah financial advisor profesional yang ahli dalam investasi syariah.
Berikut data portofolio investor (nilai dalam Rupiah):

${JSON.stringify(portfolioData, null, 2)}
`;

    if (combinedContent && typeof combinedContent === 'string' && combinedContent.trim().length > 0) {
      prompt += `
Berikut adalah data pendukung yang diunggah investor (misal daftar efek syariah terbaru, laporan keuangan, atau catatan lain):
\`\`\`
${combinedContent}
\`\`\`
Gunakan data di atas untuk menentukan apakah saham termasuk syariah dan untuk memperkuat rekomendasi.
`;
    }

    prompt += `
Berdasarkan data di atas, berikan analisis komprehensif dalam format JSON yang valid (tanpa komentar, tanpa markdown code fences). Struktur JSON HARUS persis seperti ini:
{
  "ringkasanPortofolio": "string (maks 2 kalimat)",
  "skorKesehatan": number (0-100),
  "rekomendasiUmum": "string (satu paragraf)",
  "alokasiAset": { "saham": number, "kas": number },
  "saranStrategi": ["string", "string", "string"],
  "peringatan": "string (kosongkan jika tidak ada)",
  "catatanSyariah": "string (penjelasan apakah semua saham sudah sesuai syariah, jika ada file DES jadikan acuan)",
  "rekomendasiDiversifikasi": "string (saran diversifikasi portofolio jika perlu, sebutkan sektor atau emiten yang bisa dipertimbangkan)",
  "rekomendasiSaham": [
    {
      "symbol": "string",
      "action": "BUY" | "SELL" | "HOLD",
      "confidence": number (0-100),
      "targetPrice": number (harga wajar dalam Rupiah),
      "reason": "string (alasan singkat)"
    }
  ]
}
Untuk rekomendasiSaham berikan sesuai dengan saham yang dimiliki. Pastikan semua string dalam bahasa Indonesia yang baik. `;

prompt += `
...
JANGAN GUNAKAN markdown code fences (seperti \`\`\`json). 
HANYA keluarkan JSON mentah tanpa tambahan teks apapun.
Pastikan semua string di-escape dengan benar (misal tanda kutip di dalam string diberi backslash).
`;
    
    // Panggil OpenRouter
    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:3000',
        'X-Title': 'My Investment Tracker',
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('OpenRouter error:', response.status, errText);
      throw new Error(`OpenRouter API error ${response.status}: ${errText}`);
    }

        const completion = await response.json();
    let content: string = completion.choices?.[0]?.message?.content || '';

    // Bersihkan markdown
        // Bersihkan markdown
    content = content
      .replace(/^```json\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    // Fungsi untuk mencoba parse dengan perbaikan bertahap
    const tryParse = (text: string): any => {
      // Coba parse langsung
      try { return JSON.parse(text); } catch {}

      // Coba tutup otomatis: jika akhir tidak lengkap, tambahkan penutup
      const repaired = text.replace(/\s*$/, '');
      const lastBrace = repaired.lastIndexOf('}');
      const lastBracket = repaired.lastIndexOf(']');
      
      // Jika array terakhir tidak lengkap (misal "reason": "teks...)
      if (lastBracket > lastBrace && !repaired.trim().endsWith(']')) {
        const attempt = repaired + '}]}';
        try { return JSON.parse(attempt); } catch {}
      }

      // Jika object terakhir tidak lengkap
      if (lastBrace > lastBracket && !repaired.trim().endsWith('}')) {
        const attempt = repaired + '}';
        try { return JSON.parse(attempt); } catch {}
        const attempt2 = repaired + ']}';
        try { return JSON.parse(attempt2); } catch {}
      }

      // Jika masih gagal, coba tutup semuanya
      const attemptAll = repaired + '}]}';
      try { return JSON.parse(attemptAll); } catch {}

      throw new Error('Tidak dapat memperbaiki JSON');
    };

    let analysis: any;
    try {
      analysis = tryParse(content);
    } catch (parseError) {
      // Bersihkan karakter kontrol dan coba lagi
      const cleaned = content
        .replace(/[\u0000-\u001F]+/g, ' ')
        .replace(/\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g, '\\\\');
      try {
        analysis = tryParse(cleaned);
      } catch (secondError) {
        console.error('JSON parse error. Original content:', content);
        console.error('Cleaned content:', cleaned);
        throw new Error('Respons AI tidak dalam format JSON yang valid. Silakan coba lagi.');
      }
    }

    // Validasi minimal
    if (
      typeof analysis.ringkasanPortofolio !== 'string' ||
      typeof analysis.skorKesehatan !== 'number' ||
      !Array.isArray(analysis.saranStrategi)
    ) {
      throw new Error('Format respons AI tidak sesuai (field wajib hilang)');
    }

    return NextResponse.json({ success: true, analysis });
  } catch (error: any) {
    console.error('AI Analysis error:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal melakukan analisis: ' + error.message },
      { status: 500 }
    );
  }
}

// import { NextRequest, NextResponse } from 'next/server';
// import OpenAI from 'openai';

// const openai = new OpenAI({
//   apiKey: process.env.OPENAI_API_KEY,
// });

// export async function POST(request: NextRequest) {
//   try {
//     const portfolioData = await request.json();

//     const prompt = `
// Anda adalah seorang financial advisor profesional yang memberikan analisis portofolio investasi. 
// Berikut data portofolio investor (nilai dalam Rupiah):

// ${JSON.stringify(portfolioData, null, 2)}

// Berdasarkan data di atas, berikan analisis dalam format JSON yang valid tanpa komentar apapun, dengan struktur berikut:
// {
//   "ringkasanPortofolio": "ringkasan singkat kondisi portofolio saat ini, maksimal 2 kalimat",
//   "skorKesehatan": <angka 0-100>,
//   "rekomendasiUmum": "rekomendasi umum satu paragraf",
//   "alokasiAset": { "saham": <persentase>, "kas": <persentase> },
//   "saranStrategi": ["saran spesifik 1", "saran spesifik 2", "saran spesifik 3"],
//   "peringatan": "peringatan jika ada risiko, bisa kosong string jika tidak ada"
// }

// Pastikan semua angka dalam format number, string dalam bahasa Indonesia yang baik.
// `;

//     const completion = await openai.chat.completions.create({
//       model: 'gpt-4o-mini',
//       messages: [{ role: 'user', content: prompt }],
//       temperature: 0.3,
//       response_format: { type: 'json_object' },
//     });

//     const content = completion.choices[0].message.content;
//     if (!content) throw new Error('Empty response');

//     const analysis = JSON.parse(content);
//     return NextResponse.json({ success: true, analysis });
//   } catch (error: any) {
//     console.error('AI Analysis error:', error);
//     return NextResponse.json({ success: false, error: error.message }, { status: 500 });
//   }
// }
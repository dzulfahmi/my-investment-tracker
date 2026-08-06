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
    // Bisa terima JSON dengan snapshot portofolio + fileContent opsional
    const body = await request.json();
    const { portfolioData, fileContent } = body;

    // Bangun prompt
    let prompt = `
Anda adalah financial advisor profesional yang ahli dalam investasi syariah.
Berikut data portofolio investor (nilai dalam Rupiah):

${JSON.stringify(portfolioData, null, 2)}
`;

    if (fileContent && typeof fileContent === 'string' && fileContent.trim().length > 0) {
      prompt += `
Berikut adalah data pendukung yang diunggah investor (misal daftar efek syariah terbaru, laporan keuangan, atau catatan lain):
\`\`\`
${fileContent}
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
Pastikan semua string dalam bahasa Indonesia yang baik.`;
    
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
        max_tokens: 800,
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
    if (content.startsWith('```json')) {
      content = content.replace(/```json\s*/, '').replace(/```\s*$/, '').trim();
    } else if (content.startsWith('```')) {
      content = content.replace(/```\s*/, '').replace(/```\s*$/, '').trim();
    }

    const analysis = JSON.parse(content);

    // Validasi minimal
    if (
      typeof analysis.ringkasanPortofolio !== 'string' ||
      typeof analysis.skorKesehatan !== 'number' ||
      !Array.isArray(analysis.saranStrategi)
    ) {
      throw new Error('Format respons AI tidak sesuai');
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
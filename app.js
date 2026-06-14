// ===== STATE =====
const toggleState = { bunuh_orang: false, bunuh_diri: false };
let lastContext = '';
let isLoading = false;

// ===== GROQ CONFIG =====
// Dipanggil lewat Netlify Function /api/groq agar API key aman
const GROQ_ENDPOINT = '/api/groq';
const GROQ_MODEL = 'llama-3.3-70b-versatile'; // Model Groq tercepat & terpintar

// ===== FIELD MAP =====
const sectionFields = {
  s1: ['kesan_umum','komunikasi','psikomotor','mood','afek','ori_waktu','ori_tempat','ori_orang','ingat_segera','ingat_pendek','ingat_menengah','ingat_panjang','intelegensi'],
  s2: ['bentuk','arus','isi'],
  s3: ['hal_visual','hal_auditorik','pembauan','ilusi'],
  s4: ['ku','kes_internistik','td','nadi','rr','suhu'],
  s5: ['kepala','thorax','abdomen','ekstremitas','penunjang','psikologik'],
  s6: ['diag_banding'],
  s7: ['axis1','axis2','axis3','axis4','axis5']
};

const fieldLabels = {
  kesan_umum:'Kesan Umum', komunikasi:'Komunikasi', psikomotor:'Kemauan/Psikomotor',
  mood:'Mood', afek:'Afek', ori_waktu:'Orientasi Waktu', ori_tempat:'Orientasi Tempat',
  ori_orang:'Orientasi Orang', ingat_segera:'Daya Ingat Segera', ingat_pendek:'Daya Ingat Pendek',
  ingat_menengah:'Daya Ingat Menengah', ingat_panjang:'Daya Ingat Panjang', intelegensi:'Intelegensi',
  bentuk:'Bentuk Pikir', arus:'Arus Pikir', isi:'Isi Pikir',
  hal_visual:'Halusinasi Visual/Pembauan/Suara', hal_auditorik:'Halusinasi Auditorik',
  pembauan:'Pembauan', ilusi:'Ilusi',
  ku:'Keadaan Umum', kes_internistik:'Kesadaran', td:'Tekanan Darah',
  nadi:'Nadi', rr:'Frekuensi Napas', suhu:'Suhu',
  kepala:'Kepala dan Leher', thorax:'Thorax', abdomen:'Abdomen', ekstremitas:'Ekstremitas',
  penunjang:'Pemeriksaan Penunjang', psikologik:'Pemeriksaan Psikologik',
  diag_banding:'Diagnosis Banding',
  axis1:'Axis I', axis2:'Axis II', axis3:'Axis III', axis4:'Axis IV', axis5:'Axis V (GAF)'
};

// ===== NAV =====
function navTo(id, el) {
  const target = document.getElementById(id);
  if (target) {
    const offset = target.getBoundingClientRect().top + window.scrollY - 150;
    window.scrollTo({ top: offset, behavior: 'smooth' });
  }
  document.querySelectorAll('.sidebar-item').forEach(n => n.classList.remove('active'));
  if (el) el.classList.add('active');
}

// ===== TYPING ANIMATION =====
function typeValue(inputId, value) {
  return new Promise(resolve => {
    const el = document.getElementById(inputId);
    if (!el) { resolve(); return; }
    el.classList.add('typing');
    el.value = '';
    let i = 0;
    const text = String(value);
    const interval = setInterval(() => {
      if (i < text.length) {
        el.value += text[i];
        i++;
      } else {
        clearInterval(interval);
        el.classList.remove('typing');
        updateProgress();
        resolve();
      }
    }, 18);
  });
}

// ===== TOGGLE =====
function setToggle(id, isPos) {
  toggleState[id] = isPos;
  const negBtn = document.getElementById(`toggle_${id}_neg`);
  const posBtn = document.getElementById(`toggle_${id}_pos`);
  if (negBtn && posBtn) {
    negBtn.classList.toggle('active', !isPos);
    posBtn.classList.toggle('active', isPos);
  }
}

// ===== PROGRESS =====
function updateProgress() {
  const allInputs = document.querySelectorAll('#appMain input[type=text], #appMain input[type=number], #appMain textarea, #appMain select');
  let filled = 0;
  allInputs.forEach(el => { if (el.value && el.value.trim()) filled++; });
  const pct = Math.round((filled / allInputs.length) * 100);
  const fill = document.getElementById('progressFill');
  const label = document.getElementById('progressPct');
  if (fill) fill.style.width = pct + '%';
  if (label) label.textContent = pct + '%';
}

// ===== GAF LABEL =====
function updateGAF() {
  const val = parseInt(document.getElementById('axis5')?.value || 0);
  const label = document.getElementById('gafLabel');
  if (!label) return;
  if (!val) { label.textContent = '—'; label.style.color = '#94A3B8'; return; }
  const ranges = [
    [91,100,'Fungsi superior','#15803D'],
    [81,90,'Gejala minimal','#16A34A'],
    [71,80,'Gejala ringan','#4ADE80'],
    [61,70,'Gejala sedang ringan','#84CC16'],
    [51,60,'Gejala sedang','#CA8A04'],
    [41,50,'Gejala serius','#D97706'],
    [31,40,'Hendaya berat','#DC2626'],
    [21,30,'Hendaya sangat berat','#B91C1C'],
    [11,20,'Bahaya mencelakai diri','#7F1D1D'],
    [1,10,'Bahaya konstan','#450A0A'],
  ];
  for (const [min, max, text, color] of ranges) {
    if (val >= min && val <= max) {
      label.textContent = text;
      label.style.color = color;
      return;
    }
  }
}

// ===== LOG =====
function addLog(text, type = 'ai') {
  const log = document.getElementById('aiLog');
  if (!log) return;
  const now = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const icons = { ai: 'fa-robot', user: 'fa-user', system: 'fa-circle-info', error: 'fa-triangle-exclamation' };
  const labels = { ai: 'AI Psikiatri', user: 'Anda', system: 'Sistem', error: 'Error' };
  const div = document.createElement('div');
  div.className = `log-entry ${type}`;
  div.innerHTML = `<div class="log-meta"><i class="fa-solid ${icons[type] || 'fa-robot'}"></i> ${labels[type] || 'AI'} · ${now}</div><div class="log-text">${text}</div>`;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

// ===== TOAST =====
function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

// ===== SYSTEM PROMPT =====
const SYSTEM_PROMPT = `Anda adalah psikiater senior berpengalaman yang ahli dalam sistem klasifikasi PPDGJ-III dan DSM-5. Tugas Anda adalah menganalisis anamnesis pasien dan mengisi formulir status psikiatri dalam Bahasa Indonesia.

PENTING: Respons HARUS berupa JSON murni saja — tanpa markdown, tanpa backtick, tanpa komentar, hanya JSON.

Format JSON yang diharapkan:
{
  "fields": {
    "nama_field": "nilai isian"
  },
  "summary": "Ringkasan klinis singkat 1-2 kalimat",
  "suggestions": ["Saran klinis 1", "Saran klinis 2"]
}

Field yang tersedia beserta keterangan:
- kesan_umum: Deskripsi kesan umum (penampilan, perawatan diri, sikap)
- komunikasi: Cara berkomunikasi (kooperatif/tidak, verbal/non-verbal)
- psikomotor: Aktivitas psikomotor (agitasi, retardasi, stereotipi, dll)
- mood: Suasana hati (eutimik, disforik, hipertimik, dll)
- afek: Ekspresi afektif (serasi/tidak serasi, datar/tumpul/labil)
- ori_waktu: Orientasi terhadap waktu (baik/terganggu)
- ori_tempat: Orientasi terhadap tempat (baik/terganggu)
- ori_orang: Orientasi terhadap orang (baik/terganggu)
- ingat_segera: Daya ingat jangka segera (baik/terganggu)
- ingat_pendek: Daya ingat jangka pendek (baik/terganggu)
- ingat_menengah: Daya ingat jangka menengah (baik/terganggu)
- ingat_panjang: Daya ingat jangka panjang (baik/terganggu)
- intelegensi: Estimasi tingkat intelegensi (sesuai pendidikan/di bawah rata-rata)
- bentuk: Bentuk pikir (realistik/non-realistik/dereistik/autistik)
- arus: Arus pikir (koheren/inkoheren/flight of ideas/retardasi/sirkumstansial)
- isi: Isi pikir (waham, obsesi, preokupasi, fobia — sebutkan jenisnya)
- hal_visual: Halusinasi visual/pembauan/suara
- hal_auditorik: Halusinasi auditorik (ada/tidak, deskripsi)
- pembauan: Gangguan pembauan (ada/tidak)
- ilusi: Ilusi (ada/tidak)
- ku: Keadaan umum (baik/sedang/buruk)
- kes_internistik: Kesadaran internistik (compos mentis/nilai GCS)
- td: Tekanan darah (format: 120/80 mmHg)
- nadi: Nadi (format: 80 x/menit)
- rr: Frekuensi napas (format: 20 x/menit)
- suhu: Suhu (format: 36.5 °C)
- kepala: Temuan kepala dan leher
- thorax: Temuan thorax
- abdomen: Temuan abdomen
- ekstremitas: Temuan ekstremitas
- penunjang: Pemeriksaan penunjang yang disarankan
- psikologik: Pemeriksaan psikologik yang disarankan (MMPI, PANSS, MADRS, dll)
- diag_banding: Daftar diagnosis banding dengan kode F PPDGJ-III
- axis1: Axis I — kode F dan nama gangguan klinis utama
- axis2: Axis II — gangguan kepribadian atau retardasi mental (atau "Tidak ada diagnosis")
- axis3: Axis III — kondisi medis umum yang relevan
- axis4: Axis IV — masalah psikososial dan lingkungan
- axis5: Axis V — nilai GAF Scale numerik saja (0-100)

Isi HANYA field yang relevan dengan anamnesis yang diberikan. Gunakan terminologi klinis yang tepat.`;

// ===== PANGGIL GROQ VIA NETLIFY FUNCTION =====
async function callGroq(messages, maxTokens = 2000) {
  const res = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: GROQ_MODEL,
      max_tokens: maxTokens,
      messages: messages
    })
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Groq error ${res.status}: ${err}`);
  }

  const data = await res.json();
  // Groq menggunakan format OpenAI: choices[0].message.content
  return data.choices?.[0]?.message?.content || '';
}

// ===== ASK AI =====
async function askAI() {
  if (isLoading) return;
  const prompt = document.getElementById('aiPrompt')?.value.trim();
  if (!prompt) { showToast('Masukkan deskripsi pasien terlebih dahulu'); return; }

  isLoading = true;
  lastContext = prompt;
  setAILoading(true);
  addLog(prompt.length > 80 ? prompt.substring(0, 80) + '...' : prompt, 'user');

  try {
    const raw = await callGroq([
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: prompt }
    ], 2000);

    const clean = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);

    if (parsed.fields) {
      await applyFields(parsed.fields);
    }
    addLog(parsed.summary || 'Formulir berhasil diisi berdasarkan anamnesis.');
    if (parsed.suggestions?.length) {
      addLog('Saran: ' + parsed.suggestions.join(' · '), 'ai');
    }
    showToast('✓ Formulir berhasil diisi AI');
    document.getElementById('aiPrompt').value = '';
  } catch (e) {
    addLog('Gagal memproses. Periksa koneksi atau konfigurasi API. (' + e.message + ')', 'error');
    showToast('Gagal menghubungi AI');
  }

  isLoading = false;
  setAILoading(false);
}

// ===== FILL SECTION =====
async function fillSection(secId) {
  const ctx = lastContext || document.getElementById('aiPrompt')?.value.trim();
  if (!ctx) {
    showToast('Masukkan deskripsi pasien terlebih dahulu');
    addLog('Mohon isi deskripsi pasien di panel AI terlebih dahulu.', 'system');
    return;
  }
  if (isLoading) return;

  isLoading = true;
  const fields = sectionFields[secId] || [];
  const labels = fields.map(f => fieldLabels[f] || f).join(', ');
  addLog(`Mengisi: ${labels.substring(0, 70)}...`, 'user');

  const sectionPrompt = `${SYSTEM_PROMPT}\n\nIsi HANYA field berikut yang relevan: ${fields.join(', ')}`;

  try {
    const raw = await callGroq([
      { role: 'system', content: sectionPrompt },
      { role: 'user', content: `Anamnesis: ${ctx}` }
    ], 800);

    const clean = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    if (parsed.fields) await applyFields(parsed.fields);
    addLog('Bagian berhasil diisi.');
    showToast('✓ Bagian diisi oleh AI');
  } catch (e) {
    addLog('Gagal mengisi bagian ini. (' + e.message + ')', 'error');
  }

  isLoading = false;
}

// ===== APPLY FIELDS =====
async function applyFields(fields) {
  const entries = Object.entries(fields);
  for (let i = 0; i < entries.length; i++) {
    const [fid, val] = entries[i];
    if (!val) continue;

    if (fid === 'kesadaran' || fid === 'tilikan') {
      const sel = document.getElementById(fid);
      if (sel) {
        const valLow = String(val).toLowerCase();
        for (let o of sel.options) {
          if (o.value.toLowerCase().includes(valLow.split(' ')[0]) ||
              valLow.includes(o.value.toLowerCase().split(' ')[0])) {
            sel.value = o.value; break;
          }
        }
      }
    } else {
      await new Promise(r => setTimeout(r, i * 80));
      await typeValue(fid, val);
      if (fid === 'axis5') updateGAF();
    }
  }
  updateProgress();
}

// ===== LOADING STATES =====
function setAILoading(on) {
  const btn = document.getElementById('askBtn');
  const sp = document.getElementById('aiSpinner');
  const ic = document.getElementById('aiIcon');
  if (btn) btn.disabled = on;
  if (sp) sp.style.display = on ? 'block' : 'none';
  if (ic) ic.style.display = on ? 'none' : 'inline';
}

// ===== QUICK PROMPT =====
function quickPrompt(text) {
  const ta = document.getElementById('aiPrompt');
  if (ta) ta.value = text;
  askAI();
}

// ===== CLEAR =====
function clearAll() {
  if (!confirm('Kosongkan semua isian formulir?')) return;
  document.querySelectorAll('#appMain input[type=text], #appMain input[type=number], #appMain textarea').forEach(el => el.value = '');
  document.querySelectorAll('#appMain select').forEach(el => el.selectedIndex = 0);
  setToggle('bunuh_orang', false);
  setToggle('bunuh_diri', false);
  updateProgress();
  updateGAF();
  addLog('Formulir dikosongkan.', 'system');
  showToast('Formulir berhasil dikosongkan');
}

// ===== EXPORT =====
function exportForm() {
  const lines = ['PEMERIKSAAN STATUS PSIKIATRI', '='.repeat(40), ''];
  const sections = [
    { title: 'I. STATUS PSIKIATRI — DESKRIPSI UMUM', fields: sectionFields.s1 },
    { title: 'II. PROSES BERPIKIR', fields: sectionFields.s2 },
    { title: 'III. PERSEPSI', fields: sectionFields.s3 },
    { title: 'IV. STATUS INTERNISTIK', fields: sectionFields.s4 },
    { title: 'V. PEMERIKSAAN FISIK & PENUNJANG', fields: sectionFields.s5 },
    { title: 'VI. DIAGNOSIS BANDING', fields: sectionFields.s6 },
    { title: 'VII. DIAGNOSIS MULTIAKSIAL PPDGJ-III', fields: sectionFields.s7 },
  ];

  sections.forEach(sec => {
    lines.push(sec.title);
    lines.push('-'.repeat(36));
    sec.fields.forEach(fid => {
      const el = document.getElementById(fid);
      if (el && el.value.trim()) {
        lines.push(`${fieldLabels[fid] || fid}: ${el.value.trim()}`);
      }
    });
    if (sec.fields === sectionFields.s2) {
      lines.push(`Ide membunuh: ${toggleState.bunuh_orang ? 'Ada' : 'Tidak ada'}`);
      lines.push(`Ide bunuh diri: ${toggleState.bunuh_diri ? 'Ada' : 'Tidak ada'}`);
    }
    lines.push('');
  });

  lines.push('='.repeat(40));
  lines.push(`Dicetak: ${new Date().toLocaleString('id-ID')}`);
  lines.push('PsikiatriAI — Alat Bantu Diagnostik Psikiatri');

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `status-psikiatri-${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('File berhasil diunduh');
}

// ===== GENERATE REPORT =====
async function generateReport() {
  const btn = document.getElementById('reportBtn');
  const sp = document.getElementById('reportSpinner');
  const ic = document.getElementById('reportIcon');
  if (btn) btn.disabled = true;
  if (sp) sp.style.display = 'block';
  if (ic) ic.style.display = 'none';

  const formData = {};
  document.querySelectorAll('#appMain input, #appMain textarea, #appMain select').forEach(el => {
    if (el.id && el.value.trim()) formData[fieldLabels[el.id] || el.id] = el.value.trim();
  });
  formData['Ide membunuh'] = toggleState.bunuh_orang ? 'Ada' : 'Tidak ada';
  formData['Ide bunuh diri'] = toggleState.bunuh_diri ? 'Ada' : 'Tidak ada';

  if (btn) btn.disabled = false;
  if (sp) sp.style.display = 'none';
  if (ic) ic.style.display = 'inline';

  const reportPrompt = `Buatkan laporan status psikiatri lengkap dalam format naratif klinis berdasarkan data berikut:\n\n${Object.entries(formData).map(([k,v]) => `${k}: ${v}`).join('\n')}\n\nBuat laporan yang komprehensif dan siap dimasukkan ke rekam medis, dalam Bahasa Indonesia.`;

  try {
    await navigator.clipboard.writeText(reportPrompt);
    showToast('Prompt disalin — tempelkan ke AI chat');
    addLog('Prompt laporan telah disalin ke clipboard.', 'system');
  } catch {
    showToast('Buka console untuk melihat prompt');
    console.log(reportPrompt);
  }
}

// ===== CLOCK =====
function updateClock() {
  const el = document.getElementById('footerClock');
  if (el) el.textContent = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
}
setInterval(updateClock, 1000);
updateClock();

// ===== HAMBURGER =====
document.getElementById('hamburger')?.addEventListener('click', () => {
  document.getElementById('mobileMenu')?.classList.toggle('open');
});

// ===== KEYBOARD =====
document.getElementById('aiPrompt')?.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); askAI(); }
});

// ===== GAF LIVE UPDATE =====
document.getElementById('axis5')?.addEventListener('input', updateGAF);

// ===== PROGRESS ON INPUT =====
document.addEventListener('input', (e) => {
  if (e.target.closest('#appMain')) updateProgress();
});

// ===== SCROLL SPY =====
const sections = ['s1','s2','s3','s4','s5','s6','s7'];
window.addEventListener('scroll', () => {
  let current = '';
  sections.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.top <= 180) current = id;
    }
  });
  document.querySelectorAll('.sidebar-item').forEach(item => {
    item.classList.toggle('active', item.getAttribute('onclick')?.includes(current));
  });
}, { passive: true });

// ===== INIT =====
updateProgress();

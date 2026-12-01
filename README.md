# Gerak Studio

**Ketik 1 kalimat, jadi video animasi MP4.** Skill untuk asisten AI (Claude Code, Google Antigravity, Gemini CLI) yang menulis naskah, menggambar adegan bergerak, mengisi suara narator, memasang subtitle dan musik, lalu merender video Full HD siap upload.

Panduan bergambar lengkap ada di file **Panduan Cara Pakai (PDF)** yang kamu terima bersama paket ini. README ini adalah ringkasannya.

---

## 1. Yang perlu disiapkan

| Kebutuhan | Keterangan |
|---|---|
| **Node.js 18.18+** | Unduh versi LTS di [nodejs.org](https://nodejs.org). Cek: `node -v` |
| **FFmpeg** | macOS: `brew install ffmpeg` · Windows: `winget install Gyan.FFmpeg` · Linux: `sudo apt install ffmpeg`. Cek: `ffmpeg -version` |
| **Browser Chromium** | Google Chrome, Microsoft Edge, Brave, atau Chromium (dideteksi otomatis) |
| **Asisten AI** | Claude Code, Google Antigravity, atau Gemini CLI, dengan akun/kuota milikmu sendiri |
| **Internet** | Untuk pemasangan pertama dan suara narator gratis |

## 2. Pasang

1. **Ekstrak** file zip yang kamu terima.
2. Klik dua kali installer:
   - **macOS:** `Pasang-Mac.command`
   - **Windows:** `Pasang-Windows.bat`
3. Tunggu sampai muncul **"Selesai!"**.

Kalau muncul peringatan keamanan: di macOS klik kanan file, pilih **Buka**; di Windows klik **More info**, lalu **Run anyway**.

Alternatif lewat terminal (dari folder hasil ekstrak): `node cli/index.mjs`

Installer menyalin skill ke folder asisten AI di komputermu:

| Asisten AI | Folder |
|---|---|
| Claude Code | `~/.claude/skills/gerak-motion` |
| Antigravity | `~/.gemini/config/skills/gerak-motion` |
| Gemini CLI | `~/.gemini/skills/gerak-motion` |

## 3. Aktifkan License Key

License Key dikirim ke **email** yang kamu isi saat membeli. Buka asisten AI lalu ketik:

```text
/gerak-motion aktifkan lisensi saya: LICENSE_KEY_KAMU
```

Atau lewat terminal (contoh Claude Code):

```bash
node ~/.claude/skills/gerak-motion/scripts/activate.mjs --key "LICENSE_KEY_KAMU"
node ~/.claude/skills/gerak-motion/scripts/activate.mjs --status       # cek status
node ~/.claude/skills/gerak-motion/scripts/activate.mjs --deactivate   # hapus dari komputer ini
```

**1 License Key = 1 komputer.** Key terkunci ke komputer pertama tempat ia diaktifkan. Pasang ulang di komputer yang sama boleh kapan saja. Mau pindah ke komputer lain (ganti laptop, servis, instal ulang OS)? Hubungi penjual lewat chat di halaman pesananmu dengan nomor order, lalu kami reset agar key bisa diaktifkan di komputer baru.

Untuk Antigravity ganti `.claude/skills` menjadi `.gemini/config/skills`; untuk Gemini CLI menjadi `.gemini/skills`. Pengecekan ulang ke server lisensi dilakukan otomatis sekali tiap 7 hari (butuh internet). Kalau server tidak terjangkau, skill tetap bisa dipakai.

## 4. Bikin video

Buka asisten AI di folder tempat hasil video ingin disimpan, lalu ketik:

```text
/gerak-motion bikinin video tentang kenapa langit berwarna biru
```

Jawab 8 pilihan singkat satu per satu (gaya visual, ukuran, durasi, narasi, bahasa dan suara, subtitle, musik, efek), atau ketik **`Gas`** untuk memakai semua rekomendasi.

Hasilnya ada di `./gerak-videos/<nama-video>/`:
- `<nama-video>.mp4`: video akhir 1080p, 30 fps, siap upload
- `index.html`: pratinjau interaktif di browser
- `audio/` dan `qa/`: suara narator dan foto pemeriksaan tiap adegan

### 6 gaya visual

| Gaya | Cocok untuk |
|---|---|
| 2D Explainer | Sains, edukasi, konten viral Reels/Shorts |
| Isometrik 3D | Server/cloud, kota pintar, mesin dan pabrik |
| Blueprint Teknis | Teknologi, teknik, potongan CAD |
| Dokumenter Lukis | Sejarah, biografi, peta dan buku bergambar |
| Kartun Potongan Kertas | Trivia dan fakta unik |
| Infografis | Data, peringkat, perbandingan |

### Suara

Suara narator bawaan **gratis** tanpa API key (Indonesia: Ardi/pria dan Gadis/wanita; English: Andrew, Brian, Ava). Opsional: suara Gemini TTS atau ElevenLabs dengan API key milikmu:

```bash
node ~/.claude/skills/gerak-motion/scripts/setup-elevenlabs.mjs --gemini-key "API_KEY_KAMU"
node ~/.claude/skills/gerak-motion/scripts/setup-elevenlabs.mjs --key "API_KEY_KAMU"
node ~/.claude/skills/gerak-motion/scripts/setup-elevenlabs.mjs --clear   # kembali ke suara gratis
```

---

## Pertanyaan umum

**Bisa dipakai di claude.ai (chat web)?** Tidak. Merender MP4 butuh Node.js, Chrome, dan FFmpeg di komputermu, jadi pakai Claude Code, Antigravity, atau Gemini CLI.

**Berapa lama merender video 30 detik?** Biasanya sekitar satu menit di laptop standar.

**File dan videoku diunggah ke mana?** Tidak diunggah. Semua berjalan di komputermu. Hanya teks narasi yang dikirim ke layanan suara saat membuat suara, dan kunci lisensi dicek ke server lisensi.

**Ada masalah?** Hubungi penjual lewat chat di halaman pesananmu. Sertakan nomor order, sistem operasi, asisten AI yang dipakai, dan tangkapan layar pesan error.

---

## Lisensi

Perangkat lunak berlisensi (bukan open source). Lisensi untuk **satu pembeli**, dipakai untuk membuat videomu sendiri. Dilarang membagikan atau menjual ulang kode, file paket, dan License Key. Video yang kamu hasilkan sepenuhnya milikmu. Selengkapnya di file [LICENSE](LICENSE).

© 2026 bernandotorrez. Semua hak dilindungi.

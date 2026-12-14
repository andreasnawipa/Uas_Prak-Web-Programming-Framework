export interface GuideItem {
  id: string;
  text: string;
  detail?: string;
}

export interface SafetyGuide {
  id: string;
  title: string;
  summary: string;
  urgency: "Segera" | "Penting" | "Waspada";
  items: GuideItem[];
  recommendations: string[];
}

export const SAFETY_GUIDES: SafetyGuide[] = [
  {
    id: "suspicious-message",
    title: "Menerima pesan mencurigakan",
    summary: "Pesan, SMS, atau chat yang meminta uang, kode, atau data pribadi dan terasa janggal.",
    urgency: "Waspada",
    items: [
      { id: "stop", text: "Berhenti dulu: jangan balas, jangan klik tautan, jangan buka lampiran.", detail: "Penipu mengandalkan reaksi cepat. Menahan diri sudah memutus sebagian besar serangan." },
      { id: "screenshot", text: "Simpan tangkapan layar pesan dan nomor/akun pengirim sebagai bukti." },
      { id: "verify", text: "Verifikasi lewat kanal resmi yang kamu cari sendiri, bukan nomor atau tautan di dalam pesan." },
      { id: "scan", text: "Jalankan pesan di Scam Scanner dan tautannya di URL Checker." },
      { id: "block", text: "Blokir pengirim dan laporkan akun/nomor lewat fitur laporan platform." },
      { id: "report", text: "Kirim laporan lewat menu Report Scam agar pola penipuan bisa ditinjau." },
      { id: "warn", text: "Peringatkan keluarga atau teman bila pesan menyamar sebagai institusi atau orang yang sama-sama kalian kenal." },
    ],
    recommendations: [
      "Pihak resmi tidak meminta OTP, PIN, atau password lewat chat.",
      "Bila pesan mengaku dari bank atau marketplace, buka aplikasi resminya secara manual untuk memeriksa notifikasi.",
    ],
  },
  {
    id: "clicked-link",
    title: "Terlanjur mengklik tautan",
    summary: "Kamu membuka tautan dari pesan yang ternyata mencurigakan, atau sempat mengunduh file darinya.",
    urgency: "Penting",
    items: [
      { id: "close", text: "Tutup halaman tersebut sekarang. Jangan isi formulir apa pun di dalamnya." },
      { id: "no-download", text: "Bila ada file yang terunduh (terutama .apk, .exe, .zip), jangan dibuka. Hapus file tersebut." },
      { id: "offline", text: "Bila sempat memasang aplikasi dari tautan, putuskan internet lalu copot aplikasinya." },
      { id: "scan-device", text: "Jalankan pemindaian dengan antivirus atau fitur keamanan bawaan perangkat." },
      { id: "change-password", text: "Ganti password akun penting (email, bank, e-wallet) dari perangkat yang bersih." },
      { id: "2fa", text: "Aktifkan verifikasi dua langkah di akun penting." },
      { id: "monitor", text: "Pantau mutasi rekening dan notifikasi login selama beberapa minggu ke depan." },
      { id: "report-link", text: "Laporkan tautan tersebut lewat menu Report Scam." },
    ],
    recommendations: [
      "Hanya membuka tautan belum tentu berbahaya, tetapi mengisi data atau memasang file membuat risikonya tinggi.",
      "Bila perangkat terasa aneh (cepat panas, iklan muncul sendiri), pertimbangkan reset pabrik setelah mencadangkan data.",
    ],
  },
  {
    id: "shared-credentials",
    title: "Terlanjur membagikan password atau OTP",
    summary: "Kamu memberikan password, PIN, atau kode OTP kepada pihak yang belum jelas.",
    urgency: "Segera",
    items: [
      { id: "change-now", text: "Ganti password akun terkait sekarang dari perangkat yang kamu percaya.", detail: "Gunakan password baru yang unik, minimal 12 karakter." },
      { id: "logout-all", text: "Keluarkan semua sesi login aktif (fitur 'logout dari semua perangkat')." },
      { id: "contact-provider", text: "Hubungi layanan resmi bank/e-wallet/platform melalui aplikasi atau nomor resmi untuk memblokir sementara akun." },
      { id: "check-activity", text: "Periksa riwayat transaksi dan login. Catat transaksi yang tidak kamu kenal." },
      { id: "reuse", text: "Ganti juga password lain yang memakai kata sandi serupa." },
      { id: "2fa-secure", text: "Aktifkan verifikasi dua langkah dengan aplikasi autentikator bila tersedia." },
      { id: "email-phone", text: "Periksa email dan nomor pemulihan akun; pastikan belum diubah oleh pihak lain." },
      { id: "report-cred", text: "Kirim laporan lewat menu Report Scam dan simpan bukti percakapan." },
    ],
    recommendations: [
      "Kecepatan menentukan: semakin cepat password diganti dan akun diblokir, semakin kecil kerugian.",
      "Jangan menjawab pesan 'bantuan pemulihan' dari pihak tak dikenal; itu bisa menjadi penipuan lanjutan.",
    ],
  },
  {
    id: "sent-money",
    title: "Terlanjur mengirim uang",
    summary: "Kamu sudah mentransfer uang atau membayar kepada pihak yang kemudian terindikasi penipu.",
    urgency: "Segera",
    items: [
      { id: "stop-pay", text: "Hentikan pembayaran lanjutan, termasuk 'biaya admin' atau 'dana pembuka blokir'." },
      { id: "call-bank", text: "Hubungi bank atau penyedia e-wallet lewat kanal resmi secepatnya; minta bantuan menahan atau menelusuri transaksi." },
      { id: "evidence", text: "Kumpulkan bukti: bukti transfer, nomor rekening tujuan, percakapan, tautan, dan profil pelaku." },
      { id: "check-account", text: "Periksa rekening tujuan lewat layanan cek rekening resmi pemerintah (cekrekening.id)." },
      { id: "police", text: "Buat laporan ke kepolisian dengan membawa seluruh bukti." },
      { id: "platform", text: "Laporkan akun pelaku ke platform tempat kamu berinteraksi (marketplace, media sosial, aplikasi chat)." },
      { id: "secure", text: "Amankan akun dan perangkat bila pelaku sempat meminta data login atau kode OTP." },
      { id: "report-money", text: "Kirim laporan lewat menu Report Scam agar tercatat di TRUSTGUARD." },
    ],
    recommendations: [
      "Pengembalian dana tidak dijamin. Waspada pihak yang menawarkan 'jasa pengembalian dana' dengan biaya di muka.",
      "Untuk pengaduan jasa keuangan, kamu juga bisa menghubungi Kontak OJK 157. Pastikan kamu memakai kanal resmi mereka.",
    ],
  },
];

export const GUIDE_IDS = SAFETY_GUIDES.map((g) => g.id);

export function getGuide(id: string): SafetyGuide | undefined {
  return SAFETY_GUIDES.find((g) => g.id === id);
}

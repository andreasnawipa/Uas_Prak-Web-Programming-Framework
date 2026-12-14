# Izin per Role

Diperiksa di API Go pada setiap permintaan; role dibaca ulang dari database.

| Aksi | Tamu | USER | ADMIN |
|---|:-:|:-:|:-:|
| Daftar dan login | ya | ya | ya |
| Scan teks/file, cek URL | - | ya | ya |
| Lihat dan hapus riwayat scan sendiri | - | ya | ya |
| Jawab challenge, checklist panduan, achievement | - | ya | ya |
| Kirim laporan, lihat laporan sendiri | - | ya | ya |
| Ubah profil dan password sendiri | - | ya | ya |
| Lihat semua laporan dan buktinya | - | - | ya |
| Ubah status dan catatan laporan | - | - | ya |
| Lihat daftar kategori (termasuk nonaktif) | - | - | ya |
| Tambah, ubah, hapus kategori | - | - | ya |
| Kelola aturan deteksi dan challenge | - | - | ya |
| Kelola pengguna (role, status) | - | - | ya |
| Ringkasan admin dan log tindakan | - | - | ya |

Admin tidak bisa mengubah role atau status akunnya sendiri.

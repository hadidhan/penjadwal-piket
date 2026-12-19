# Penjadwal Piket

Web untuk menyusun dan mengacak jadwal piket sore, kerja bakti, dan rumah tangga mes, lalu mengekspornya jadi gambar PNG untuk grup.

Data disimpan di Google Sheet lewat Apps Script dan dilindungi login. Tanpa koneksi spreadsheet, web tetap bisa dipakai dengan data di perangkat sendiri.

## Menyambungkan Google Sheet

1. Buat Google Sheet baru di akun yang mau dipakai untuk data.
2. Di spreadsheet itu buka **Ekstensi → Apps Script**.
3. Hapus isi `Code.gs`, tempel isi [`apps-script/Code.gs`](apps-script/Code.gs), lalu simpan.
4. **Terapkan → Deployment baru → Aplikasi web**
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
5. Izinkan aksesnya, lalu salin **URL aplikasi web** (berakhiran `/exec`).
6. Buka web ini → **Setelan → Spreadsheet**, tempel URL-nya, tekan **Sambungkan**.
7. Buat akun admin pertama di layar yang muncul.
8. Masukkan data: **Setelan → Cadangan → Pulihkan**, tempel teks cadangan, lalu tekan **Simpan**.

## Akun dan peran

- **Admin**: boleh mengacak, mengubah, dan menyimpan jadwal, serta mengatur akun.
- **Anggota**: hanya melihat jadwal dan mengekspor gambar.

Admin menambah akun di **Setelan → Akun**. Akun juga bisa diisi langsung di tab `Akun` spreadsheet: tulis password sebagai teks biasa, nanti otomatis diubah jadi hash saat akun itu pertama kali masuk.

Untuk tim, pakai **Setelan → Salin link untuk tim**. Link itu sudah berisi alamat spreadsheet, jadi mereka cukup login.

Tab `Data` berisi data mentah aplikasi, jangan diubah manual. Tab `Orang` dan `Jadwal` hanya ringkasan untuk dibaca.

Kalau kode Apps Script diubah, terapkan ulang lewat **Terapkan → Kelola deployment → Edit → Versi baru** supaya URL tetap sama.

## Tanggal dan riwayat

- Kolom **Tanggal** di kanan atas memilih jadwal mana yang ditampilkan. Hari ini dan tanggal ke depan menampilkan jadwal aktif; tanggal lampau menampilkan riwayat terakhir yang tercatat sampai tanggal itu (hanya dilihat, bisa **Pakai lagi**).
- Riwayat tercatat otomatis setiap **Simpan** kalau jadwalnya berubah, memakai tanggal perubahan. Perubahan berkali-kali di hari yang sama dicatat sebagai satu riwayat.

## Aturan kerja bakti

- Tiap pekerjaan bertanda **Berat** atau **Ringan** (ketuk untuk ganti di menu Pekerjaan). Pekerjaan berat diisi lebih dulu; kalau orang kurang, pekerjaan ringan yang dilewati. Pekerjaan berat diutamakan untuk cowo (isi L/P di tab Orang), dan orang yang sudah dapat berat 2 minggu berturut-turut minggu berikutnya dapat ringan.
- Pekerjaan kembar (mis. kamar mandi A/B/C/D, cermin lantai 1 dan 2, menyapu, mengepel, tralis) punya **kelompok tugas** yang sama, dan orang yang mengerjakan suatu pekerjaan baru bisa mendapatkannya lagi di minggu ketiga (jeda 2 minggu).
- Pekerjaan bisa diatur **2 minggu sekali**: kalau minggu lalu sudah dikerjakan, minggu ini otomatis jeda.

## Memasukkan riwayat lama

Buka menu **Riwayat → + Tambah riwayat**. Isi templat yang muncul, atau tempel teks dengan format ini (boleh beberapa riwayat sekaligus, masing-masing diawali baris `Tanggal:`):

```
Tanggal: 2026-12-07

Senin
- Sapu Lt 1 + buang sampah: Lani
- Pel Lt 1: Putri

Selasa
- Sapu Lt 1 + buang sampah: Hasti
```

Untuk kerja bakti cukup baris `- Pekerjaan: Nama, Nama` tanpa nama hari. Untuk rumah tangga, tulis nama bagian (mis. `Kelompok`, `Masak nasi dan urus katering`) lalu `- Kelompok 1: Nama, Nama` atau `- Senin – Selasa: Kelompok 2`. Tekan **Periksa** untuk melihat apa yang terbaca sebelum menyimpan.

## Menyimpan

Perubahan tidak langsung terkirim. Tekan **Simpan** (atau Ctrl+S) setelah selesai mengatur. Titik merah di tombol Simpan berarti ada perubahan yang belum tersimpan.

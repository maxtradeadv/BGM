# Bantu Gak Macet

Simulasi lalu lintas Three.js di Karawang. Jalur yang ditandai pada peta pengguna diterapkan sebagai satu loop **1 → 26 → 1**, mulai dari Perumnas dan memutar melalui BDAMI, KIIC, Rolling Hills, San Diego Hills, dan Permata Raya. Tol, flyover MBZ, dan ramp digambar sebagai latar tertutup.

Nomor panorama mengikuti sisi angka pada gambar. Klik minimap atau tekan **M**, lalu pilih **1–26** untuk membuka sudut kamera 3D sementara. Posisi kamera siap disesuaikan dengan foto panorama masing-masing lokasi. Data garis dan posisi label ada di `annotated-loop.js`. Dimensi jalan, elevasi, serta volume kendaraan masih memakai parameter simulasi.

## Jalankan

```sh
npm ci
npm run dev
```

Pilih **Start**, lalu **Pickup Kun** atau **Truk Kun**. Gunakan WASD atau tombol panah untuk menyetir dan Spasi untuk rem. Klik area permainan untuk melihat sekeliling dengan mouse. Tekan Esc untuk melepas kursor. Tekan V untuk mengganti kamera dan M atau klik minimap untuk melihat urutan lokasi.

Buka kontrol dari ikon di pojok kanan atas. Tekan **0** untuk nyetir bebas, **1** lalu maju untuk memasang deretan pembatas otomatis, **2** lalu maju untuk mendorong pembatas dengan guide depan kanan, atau **3** lalu mundur untuk menariknya ke rak. Hadapkan kendaraan ke arah sebaliknya untuk menggeser ke sisi lain jalan. Pembatas mengarahkan NPC ke ruang yang masih bisa dilewati. Coin menunjukkan penghematan bersih dibanding skenario tanpa kun dengan jadwal kendaraan yang sama, dihitung di balik layar selama sesi. Menit kota berjalan 100 kali lebih cepat dan menentukan profil arus serta kondisi visual. Gerak kendaraan tetap pada kecepatan gameplay. **Simpan & keluar** menyimpan sesi di browser yang sama.

```sh
npm test
npm run build
```

Jam kota juga mengatur cahaya matahari dan lampu jalan. Cerah, mendung, dan hujan mengikuti jadwal acak yang tersimpan bersama sesi. Aspal tetap basah sesaat setelah hujan reda. Layar pembuka menampilkan contoh suasana hujan menjelang malam.

## Profil lalu lintas Indonesia

Pakai jadwal di `traffic-profile.js` kembali untuk simulasi jalan raya. Waktu mengikuti jam lokal Indonesia.

- Super padat pukul 06.30–07.30 dan 16.00–18.00
- Padat pukul 09.00–10.00 dan 11.30–12.30
- Sedang pukul 08.00–09.00 dan 15.00–15.30
- Sepi di luar rentang tersebut

BGM membatasi kendaraan aktif baru sesuai kepadatan, dengan batas masuk 64, 46, 30, dan 18 kendaraan untuk masing-masing tingkat. Kendaraan yang sudah berada di jalan menyelesaikan rutenya saat tingkat kepadatan turun.

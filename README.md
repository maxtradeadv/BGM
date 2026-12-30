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

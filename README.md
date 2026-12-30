# Bantu Gak Macet

Prototipe permainan Three.js untuk akses BDAMI–KIIC, Karawang. Peta skematik memadatkan jarak antara pendekat BDAMI, percabangan, lintasan bawah tol, dan Arteri KIIC. Geometri, volume kendaraan, dan perilaku pengemudi adalah parameter skenario permainan berdasarkan referensi visual, tanpa kalibrasi lapangan.

## Jalankan

```sh
npm ci
npm run dev
```

Pilih **Start**, lalu **Pickup Kun** atau **Truk Kun**. Gunakan WASD atau tombol panah untuk menyetir dan Spasi untuk rem. Tombol 1, 2, dan 3 memilih pasang, geser, dan ambil. Tekan R untuk memilih sisi guide. Dalam mode pasang, arahkan mobil hingga penanda ada di aspal, lalu tekan E untuk meluncurkan kun dari papan belakang. Dalam mode geser, sejajarkan penanda guide depan dengan kun dan maju pelan agar kun terdorong ke samping. Dalam mode ambil, sejajarkan penarik belakang dengan deretan kun dan mundur untuk menariknya satu per satu ke rak. Tekan V untuk berpindah antara kamera peta dan kamera sopir.

Untuk mencoba pengaturan arus, tempatkan tiga kun di dekat garis tengah pada pendekat gabung. Perhatikan perubahan antrean dan coin. Coin menunjukkan penghematan bersih dibanding skenario tanpa kun dengan jadwal kendaraan yang sama, dihitung di balik layar selama sesi. Menit kota berjalan 100 kali lebih cepat dan hanya memilih profil arus. Gerak kendaraan tetap pada kecepatan gameplay. **Simpan & keluar** menyimpan sesi di browser yang sama.

```sh
npm test
npm run build
```

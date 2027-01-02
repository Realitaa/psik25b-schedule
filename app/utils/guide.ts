/** Teks di antara ** ditampilkan tebal: nama tombol, menu, dan kolom persis seperti di layar */
/** Dibuat dengan data contoh: public/images/guide/<name>-light.webp dan <name>-dark.webp */
export interface GuideImage {
  name: string
  width: number
  height: number
  alt: string
}

export interface GuideTopic {
  title: string
  text?: string
  steps?: string[]
  note?: string
  image?: GuideImage
}

export interface GuideSection {
  id: string
  title: string
  text: string
  topics: GuideTopic[]
}

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'students',
    title: 'Untuk mahasiswa',
    text: 'Anda tidak perlu akun. Semua yang Anda butuhkan ada di beranda.',
    topics: [
      {
        title: 'Membaca jadwal',
        text: 'Judul di paling atas adalah kuliah berikutnya. Di bawahnya ada perubahan minggu ini dan minggu depan, lalu jadwal per minggu. Pertemuan yang dipindah atau ditiadakan tetap ditandai di waktu aslinya.',
        image: { name: 'week', width: 1600, height: 1926, alt: 'Beranda dengan kuliah berikutnya, perubahan jadwal, dan deretan minggu semester' }
      },
      {
        title: 'Menerima notifikasi',
        text: 'Bagian ini tampil bila notifikasi sudah diaktifkan di situs ini.',
        steps: [
          'Buka bagian **Notifikasi** di bawah beranda.',
          'Nyalakan **Kirim notifikasi ke perangkat ini**, lalu izinkan saat browser bertanya.',
          'Pilih yang ingin diterima. Pilihannya langsung tersimpan dan bisa diubah kapan saja.'
        ],
        image: { name: 'notifications', width: 1568, height: 835, alt: 'Sakelar notifikasi menyala dengan enam pilihan di bawahnya' },
        note: 'Di iPhone dan iPad, buka menu Bagikan di Safari dan pilih Tambah ke Layar Utama dulu. Notifikasi hanya bisa dinyalakan dari aplikasi yang terpasang.'
      },
      {
        title: 'Saat tidak ada internet',
        text: 'Jadwal terakhir yang Anda buka tetap bisa dilihat, tetapi perubahan terbaru belum terlihat.'
      }
    ]
  },
  {
    id: 'start',
    title: 'Mulai sebagai admin',
    text: 'Semua pekerjaan admin dilakukan di halaman Kelola. Mahasiswa hanya melihat beranda dan tidak perlu akun.',
    topics: [
      {
        title: 'Masuk pertama kali',
        steps: [
          'Minta username dan password ke superadmin.',
          'Buka **Masuk** di kanan atas, lalu isi keduanya.',
          'Buka **Akun saya** dan ganti password-nya dengan milik Anda sendiri.'
        ]
      },
      {
        title: 'Menyiapkan semester baru',
        text: 'Kerjakan berurutan, karena setiap langkah memakai data dari langkah sebelumnya.',
        steps: [
          'Di **Blok**, tekan **Tambah semester**, isi nomornya, lalu centang **Jadikan semester aktif**.',
          'Masih di **Blok**, isi nama dan tanggal tiap blok, lalu tekan **Simpan blok**. Tekan **Tambah blok** untuk blok berikutnya.',
          'Di **Dosen**, pastikan semua dosen semester ini sudah ada.',
          'Di **Mata kuliah dan tugas**, tekan **Tambah mata kuliah**, lalu pilih dosennya.',
          'Di halaman mata kuliah itu, tekan **Tambah ke blok**, lalu isi hari, jam, dan ruangnya.'
        ],
        image: { name: 'blocks', width: 1600, height: 1668, alt: 'Halaman Blok dengan dua blok dan mata kuliah di linimasa semester' },
        note: 'Beranda hanya menampilkan semester yang aktif. Data semester lama tetap tersimpan, dan bisa dihapus lewat **Semua semester**.'
      }
    ]
  },
  {
    id: 'schedule',
    title: 'Mengubah jadwal',
    text: 'Halaman Jadwal menampilkan satu minggu. Pakai panah di atasnya untuk pindah minggu, lalu tekan Ubah di pertemuan yang dimaksud.',
    topics: [
      {
        title: 'Memindah satu pertemuan',
        steps: [
          'Tekan **Ubah** di pertemuan itu.',
          'Pilih **Ubah sekali**, lalu isi tanggal, jam, dan ruang barunya. Centang **Kuliah daring** bila tidak tatap muka.',
          'Periksa bagian **Hasilnya**, lalu tekan **Simpan perubahan**.'
        ],
        image: { name: 'change', width: 1600, height: 2588, alt: 'Formulir Ubah sekali dengan bagian Hasilnya per minggu' },
        note: 'Minggu lain tidak berubah.'
      },
      {
        title: 'Memindah untuk seterusnya',
        steps: [
          'Tekan **Ubah** di pertemuan pertama yang memakai jadwal baru.',
          'Pilih **Pindah seterusnya**, lalu isi hari, jam, dan ruangnya.',
          'Tekan **Simpan perubahan**.'
        ],
        note: 'Perubahan sekali jalan sesudah tanggal itu ikut dihapus. Jumlahnya tertulis sebelum Anda menyimpan.'
      },
      {
        title: 'Meniadakan pertemuan',
        steps: [
          'Tekan **Ubah** di pertemuan itu.',
          'Pilih **Tiadakan**, lalu tekan **Simpan perubahan**.'
        ]
      },
      {
        title: 'Menambah kuliah pengganti atau tambahan',
        steps: [
          'Di **Jadwal**, tekan **Tambah kuliah sekali**.',
          'Pilih mata kuliah, tanggal, jam, dan ruangnya, lalu simpan.'
        ]
      },
      {
        title: 'Membatalkan perubahan',
        text: 'Tekan **Kembalikan** di pertemuan yang dipindah atau ditiadakan. Untuk kuliah tambahan, tekan **Hapus**.',
        image: { name: 'changes', width: 1600, height: 2100, alt: 'Daftar pertemuan satu minggu dengan tombol Kembalikan di pertemuan yang berubah' }
      },
      {
        title: 'Kalau muncul peringatan bertabrakan',
        text: 'Dua kuliah tidak bisa disimpan di waktu yang sama. Pilih waktu lain, atau pindahkan dulu kuliah yang disebut di peringatan.'
      },
      {
        title: 'Pindahkan atau Betulkan?',
        text: 'Di halaman mata kuliah ada dua tombol yang mirip. **Pindahkan** dipakai saat jadwalnya memang berubah, dan minggu yang sudah lewat tetap seperti semula. **Betulkan** hanya untuk salah ketik, karena semua minggu ikut berubah.',
        image: { name: 'subject', width: 1600, height: 926, alt: 'Waktu kuliah satu mata kuliah dengan tombol Pindahkan dan Betulkan' }
      }
    ]
  },
  {
    id: 'blocks',
    title: 'Blok dan masa kuliah',
    text: 'Mata kuliah mengikuti tanggal bloknya, kecuali Anda mengatur masa kuliahnya sendiri.',
    topics: [
      {
        title: 'Kuliah selesai lebih cepat atau lewat dari blok',
        steps: [
          'Buka mata kuliahnya di **Mata kuliah dan tugas**.',
          'Tekan **Atur masa kuliah** di blok itu.',
          'Isi **Pertemuan terakhir**, lalu simpan. Kosongkan lagi bila ingin mengikuti tanggal blok.'
        ]
      },
      {
        title: 'Kuliah lebih dari sekali seminggu',
        text: 'Tekan **Tambah waktu kuliah** di bawah bloknya, sekali untuk setiap hari.'
      },
      {
        title: 'Mengeluarkan mata kuliah dari blok',
        text: 'Tombol **Keluarkan** menghapus semua waktu kuliahnya di blok itu, termasuk riwayatnya. Kalau kuliahnya hanya selesai lebih cepat, pakai **Atur masa kuliah**.'
      }
    ]
  },
  {
    id: 'tasks',
    title: 'Tugas, event, dan info',
    text: 'Ketiganya ada di Mata kuliah dan tugas. Anda juga bisa menambahkannya dari halaman satu mata kuliah.',
    topics: [
      {
        title: 'Memilih daftar yang tepat',
        text: '**Tugas** untuk yang harus dikumpulkan dan punya batas waktu. **Event** untuk ujian, presentasi, dan acara lain yang punya tanggal. **Info** untuk pengumuman.'
      },
      {
        title: 'Menambahkan',
        steps: [
          'Tekan **Tambah tugas**, **Tambah event**, atau **Tambah info**.',
          'Isi judulnya. Kalau dibuka dari halaman satu mata kuliah, mata kuliahnya sudah terpilih. Selain itu, pilih dulu mata kuliahnya.',
          'Isi batas waktu atau tanggalnya. Tombol **Pakai pertemuan berikutnya** mengisinya dari jadwal.',
          'Tulis petunjuknya di **Rincian**. Gambar bisa dipilih lewat tombol **Gambar**, ditempel, atau diseret ke sana.',
          'Tekan **Simpan**.'
        ],
        image: { name: 'task', width: 1120, height: 1708, alt: 'Formulir tambah tugas' },
        note: 'Yang sudah lewat pindah ke **Sudah lewat**, jadi tidak perlu dihapus.'
      },
      {
        title: 'Mengganti warna dan ikon',
        text: 'Warna dan ikon awalnya mengikuti daftarnya. Tekan **Ganti** di bagian **Warna dan ikon** untuk mengubahnya, misalnya supaya ujian mudah dibedakan dari presentasi.'
      }
    ]
  },
  {
    id: 'transcript',
    title: 'Transkrip rekaman kuliah',
    text: 'Halaman Transkrip mengubah rekaman kuliah menjadi teks, lalu menambahkannya sebagai tugas, event, atau info.',
    topics: [
      {
        title: 'Mengubah rekaman menjadi teks',
        steps: [
          'Pilih bahasa yang dipakai di rekaman.',
          'Tekan **Pilih audio atau video**. Transkripsi langsung dimulai.',
          'Periksa dan betulkan teksnya di **Hasil transkrip**.'
        ],
        note: 'Rekaman diproses di perangkat Anda dan tidak dikirim ke mana pun. Saat pertama dipakai, model bahasanya diunduh sekitar 35 MB, lalu disimpan. Jangan pindah halaman sampai transkripsinya selesai.'
      },
      {
        title: 'Menambahkan tanpa AI',
        text: 'Pilih mata kuliahnya, lalu tekan **Tanpa AI**. Formulir tambah tugas terbuka dengan teks transkrip di rinciannya. Ganti **Masuk daftar** untuk menjadikannya event atau info. Teksnya juga bisa Anda ketik atau tempel sendiri, tanpa rekaman.'
      },
      {
        title: 'Menambahkan dengan AI',
        steps: [
          'Pilih mata kuliahnya, lalu tekan **Dengan AI**.',
          'Baca penjelasan dan kutipan sumber setiap saran.',
          'Betulkan isinya, atau tekan **Hapus** untuk saran yang tidak perlu.',
          'Tekan **Simpan semua**.'
        ],
        note: 'Teks transkripnya dikirim ke layanan AI, sedangkan rekamannya tidak. AI bisa keliru, jadi selalu periksa tanggalnya.'
      },
      {
        title: 'Menyiapkan layanan AI',
        text: 'Khusus superadmin. Di **Setelan AI**, isi alamat API, nama model, dan kunci API dari layanan yang mengikuti format OpenAI. Tekan **Uji koneksi** sebelum **Simpan**.'
      }
    ]
  },
  {
    id: 'notifications',
    title: 'Notifikasi ke mahasiswa',
    text: 'Mahasiswa memilih sendiri notifikasi yang ingin diterima di bagian bawah beranda. Bagian ini berlaku bila notifikasi sudah diaktifkan di situs ini.',
    topics: [
      {
        title: 'Kapan notifikasi dikirim',
        text: 'Saat Anda menyimpan perubahan jadwal atau menambah tugas, event, dan info, selama sakelar **Kirim notifikasi** menyala. Matikan sakelarnya bila hanya merapikan data.'
      },
      {
        title: 'Saat mengubah tugas atau event',
        text: 'Sakelarnya mati sejak awal, karena biasanya hanya pembetulan. Nyalakan bila yang berubah penting, misalnya batas waktunya.'
      },
      {
        title: 'Yang dikirim otomatis',
        text: 'Pengingat sekitar 30 menit sebelum kuliah, dan pengingat sore hari sebelum tugas dikumpulkan atau event berlangsung. Perubahan yang dibatalkan juga diberitahukan, bila perubahannya dulu diberitahukan.'
      }
    ]
  },
  {
    id: 'lecturers-holidays',
    title: 'Dosen dan hari libur',
    text: 'Keduanya tampil di beranda untuk semua orang.',
    topics: [
      {
        title: 'Data dosen',
        text: 'Nomor HP menjadi tautan WhatsApp di beranda dan bisa dilihat siapa saja. Isi hanya bila dosennya setuju.'
      },
      {
        title: 'Mengambil hari libur dari sumbernya',
        steps: [
          'Di **Hari libur**, pilih tahunnya, lalu tekan **Sinkronkan**.',
          'Centang perubahan yang benar. Yang tidak dicentang tidak berubah.',
          'Tekan **Terapkan**.'
        ],
        image: { name: 'holidays', width: 1600, height: 1829, alt: 'Halaman Hari libur dengan tombol Sinkronkan dan daftar tanggalnya' }
      },
      {
        title: 'Hari libur tidak meniadakan kuliah',
        text: 'Jadwal tetap tampil seperti biasa, hanya pengingat kuliah rutinnya yang tidak dikirim. Kalau kuliahnya memang libur, tiadakan pertemuannya di **Jadwal**.'
      }
    ]
  },
  {
    id: 'account',
    title: 'Akun Anda',
    text: 'Semua pengaturannya ada di Akun saya.',
    topics: [
      {
        title: 'Mengganti nama atau password',
        text: 'Nama tampil sebagai pembuat tugas, event, dan info. Setelah password diganti, perangkat lain harus masuk lagi.'
      },
      {
        title: 'Lupa password',
        text: 'Minta superadmin membuatkan password baru, lalu ganti sendiri setelah masuk.'
      },
      {
        title: 'Berhenti menjadi admin',
        text: 'Tekan **Hapus akun saya**. Data yang pernah Anda buat tetap ada. Akun superadmin tidak bisa dihapus.'
      }
    ]
  },
  {
    id: 'admins',
    title: 'Mengelola admin',
    text: 'Hanya untuk superadmin, di halaman Admin.',
    topics: [
      {
        title: 'Menambah admin',
        steps: [
          'Tekan **Tambah admin**, lalu isi nama, username, dan password sementara.',
          'Sampaikan username dan password-nya langsung ke orangnya.',
          'Minta ia mengganti password-nya di **Akun saya**.'
        ],
        image: { name: 'admins', width: 1600, height: 732, alt: 'Halaman Admin dengan daftar admin dan tombol Tambah admin' },
        note: 'Username tidak bisa diubah setelah disimpan.'
      },
      {
        title: 'Admin lupa password',
        text: 'Tekan **Ganti password** di namanya. Ia langsung keluar dari semua perangkat dan masuk dengan password baru.'
      },
      {
        title: 'Menghapus admin',
        text: 'Tekan **Hapus** di namanya. Ia langsung kehilangan akses, tetapi data yang pernah ia buat tetap ada.'
      }
    ]
  }
]

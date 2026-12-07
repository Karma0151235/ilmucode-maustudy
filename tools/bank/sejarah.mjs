import { build } from '../qb.mjs';
const P = 'trial-2026-w.p.kualalumpur-sejarah-K2';
// Sejarah is BM-only in the game, so no EN side.
const m = (no, d, q, o, why) => ['mcq', no, d, q, o, null, null, 0, why, null];
const t = (no, d, def, term, acc) => ['term', no, d, def, term, null, null, acc];
const f = (no, d, s, a, acc) => ['fill', no, d, s, a, null, null, acc];
console.log(build(P, 'sejarah', [
  m(1, 'easy', 'Masyarakat Kesultanan Melayu Melaka terbahagi kepada dua golongan, iaitu golongan pemerintah dan golongan', ['diperintah', 'bangsawan', 'pedagang asing', 'ulama'], 'Golongan diperintah termasuk peniaga, petani, tukang, nelayan dan hamba.'),
  m(1, 'medium', 'Antara berikut, yang manakah tergolong dalam golongan diperintah di Melaka?', ['Petani dan nelayan', 'Sultan dan Bendahara', 'Laksamana dan Temenggung', 'Pembesar Empat Lipatan'], 'Pembesar ialah golongan pemerintah.'),
  t(1, 'medium', 'Sistem tenaga kerja di Melaka yang mewajibkan rakyat berkhidmat kepada pemerintah, termasuk sebagai tentera.', 'sistem kerah', ['kerah']),
  t(2, 'medium', 'Jawatankuasa yang menghimpunkan pemimpin utama pelbagai kaum untuk membincangkan isu hubungan kaum sebelum kemerdekaan.', 'Jawatankuasa Hubungan Antara Kaum', ['CLC', 'Communities Liaison Committee']),
  m(2, 'medium', 'Antara berikut, yang manakah isu yang dibincangkan dalam CLC?', ['Kedudukan istimewa orang Melayu dan kewarganegaraan bukan Melayu', 'Penubuhan ASEAN', 'Pembinaan Lebuhraya Utara-Selatan', 'Dasar Pandang ke Timur'], 'CLC membincangkan politik, ekonomi, kewarganegaraan dan pendidikan.'),
  f(2, 'medium', 'Sebelum merdeka, sistem persekolahan berbeza-beza mengikut kaum dengan bahasa pengantar dan ___ yang berlainan.', 'sukatan pelajaran', ['buku teks']),
  m(3, 'easy', 'Siapakah yang memilih Yang di-Pertuan Agong?', ['Majlis Raja-Raja', 'Dewan Rakyat', 'Perdana Menteri', 'Jemaah Menteri'], 'YDPA dipilih oleh Majlis Raja-Raja dalam kalangan sembilan raja yang memerintah.'),
  f(3, 'easy', 'Yang di-Pertuan Agong dipilih secara bergilir setiap ___ tahun sekali.', 'lima', ['5']),
  m(3, 'medium', 'Dalam menjalankan kuasa eksekutif, Yang di-Pertuan Agong bertindak mengikut nasihat', ['Jemaah Menteri', 'Majlis Raja-Raja', 'Ketua Hakim Negara', 'Suruhanjaya Pilihan Raya'], 'YDPA ialah raja berperlembagaan.'),
  t(3, 'easy', 'Pemerintah tertinggi seluruh Angkatan Tentera Malaysia.', 'Yang di-Pertuan Agong', ['YDPA', 'Agong']),
  m(3, 'hard', 'Kuasa pengampunan Yang di-Pertuan Agong dijalankan atas nasihat', ['Lembaga Pengampunan', 'Peguam Negara', 'Dewan Negara', 'Mahkamah Persekutuan'], 'Lembaga Pengampunan menasihati YDPA tentang permohonan ampun.'),
  m(4, 'medium', 'Antara berikut, yang manakah cabaran pembangunan di Sarawak dan Sabah selepas pembentukan Malaysia?', ['Kebergantungan pada sistem pengangkutan air', 'Kekurangan tanah pertanian', 'Kepadatan penduduk yang tinggi', 'Kekurangan sumber petroleum'], 'Saiz negeri yang besar menyukarkan perhubungan darat.'),
  f(4, 'medium', 'Kerajaan memajukan Sarawak dan Sabah dengan mempelbagaikan pertanian komersial seperti kelapa sawit, getah dan ___.', 'koko'),
  t(4, 'easy', 'Pertanian untuk menampung keperluan keluarga sendiri, bukan untuk dijual.', 'pertanian sara diri', ['sara diri']),
], new URL('../../papers/_out/' + P + '.json', import.meta.url).pathname));

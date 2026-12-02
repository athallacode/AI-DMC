import { Award, BookOpen, Briefcase, FileText, FlaskConical, Folder, GraduationCap, HeartHandshake, Image as ImageIcon, type LucideIcon } from 'lucide-react';
import { Document } from './api';

// Nama dan ikon kategori untuk tampilan. Kode dan nama panjang mengikuti pipeline/config/taxonomy.json.
export type Kategori = { kode: string; nama: string; singkat: string; Ikon: LucideIcon };
export const KATEGORI: Kategori[] = [
  { kode: 'PND', nama: 'Pendidikan dan Pengajaran', singkat: 'Pendidikan', Ikon: GraduationCap },
  { kode: 'PNL', nama: 'Penelitian', singkat: 'Penelitian', Ikon: FlaskConical },
  { kode: 'PKM', nama: 'Pengabdian kepada Masyarakat', singkat: 'Pengabdian', Ikon: HeartHandshake },
  { kode: 'PUB', nama: 'Publikasi dan HKI', singkat: 'Publikasi', Ikon: BookOpen },
  { kode: 'PNJ', nama: 'Penunjang', singkat: 'Penunjang', Ikon: Award },
  { kode: 'ADM', nama: 'Administrasi Kepegawaian dan Kualifikasi', singkat: 'Administrasi', Ikon: Briefcase },
  { kode: 'LAINNYA', nama: 'Lainnya', singkat: 'Lainnya', Ikon: Folder },
];

export function kategori(kode?: string | null) {
  return KATEGORI.find(item => item.kode === kode);
}

/** Ikon kategori dokumen. Dokumen yang belum punya kategori (diproses atau gagal) memakai ikon tipe berkas. */
export function IkonDokumen({ doc, size = 18 }: { doc: Document; size?: number }) {
  const item = kategori(doc.kategori);
  const Ikon = item?.Ikon || (/\.(png|jpe?g)$/i.test(doc.nama_berkas) ? ImageIcon : FileText);
  return <span className="file-icon" title={item?.nama}><Ikon size={size} aria-hidden="true" /></span>;
}

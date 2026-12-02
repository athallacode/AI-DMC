'use client';
import Link from 'next/link';
import { ChevronDown, FolderOpen, LayoutList, SlidersHorizontal } from 'lucide-react';
import { KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import Shell from '@/components/shell';
import { Correction } from '@/components/correction';
import { Empty, ErrorMessage, Modal, Preview, Status } from '@/components/ui';
import { api, date, Document, statusLabels, token, User } from '@/lib/api';
import { judulDokumen } from '@/lib/format';
import { IkonDokumen, kategori, KATEGORI } from '@/lib/kategori';

type Tampilan = 'daftar' | 'kategori';
const KUNCI_TAMPILAN = 'ai-dmc-tampilan-arsip';
const PER_HALAMAN = 20;

export default function ArchivePage() {
  const [docs,setDocs] = useState<Document[]>([]); const [category,setCategory] = useState(''); const [status,setStatus] = useState('terverifikasi'); const [year,setYear] = useState(''); const [error,setError] = useState(''); const [loading,setLoading] = useState(true); const [selected,setSelected] = useState<Document | null>(null); const [search,setSearch] = useState('');
  const [filtersOpen,setFiltersOpen] = useState(false); const [fresh,setFresh] = useState<Document[]>([]); const [correcting,setCorrecting] = useState<Document | null>(null); const [confirming,setConfirming] = useState(''); const [reload,setReload] = useState(0);
  // Dua model tampilan untuk dicoba dosen: satu daftar dengan filter, atau tab per kategori. Pilihan diingat di browser ini.
  const [view,setView] = useState<Tampilan>('daftar'); const [tab,setTab] = useState('PND'); const [limit,setLimit] = useState(PER_HALAMAN);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => { try { const saved = localStorage.getItem(KUNCI_TAMPILAN); if (saved === 'daftar' || saved === 'kategori') setView(saved); } catch {} }, []);
  function chooseView(value: Tampilan) { setView(value); try { localStorage.setItem(KUNCI_TAMPILAN, value); } catch {} }

  // Pencarian dan pemisahan kategori di sisi frontend: cocok untuk arsip pribadi yang ukurannya masih kecil.
  const terms = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matched = terms.length ? docs.filter(doc => {const text = [doc.judul,doc.nama_berkas,doc.nomor_dokumen,doc.jenis,doc.kategori,kategori(doc.kategori)?.nama,doc.periode].filter(Boolean).join(' ').toLowerCase(); return terms.every(term => text.includes(term));}) : docs;
  // Dokumen tanpa kategori yang dikenal (masih diproses atau gagal) masuk tab Lainnya supaya tidak hilang dari tampilan Per kategori.
  const kodeTab = (doc: Document) => kategori(doc.kategori) ? doc.kategori : 'LAINNYA';
  const counts = Object.fromEntries(KATEGORI.map(item => [item.kode, matched.filter(doc => kodeTab(doc) === item.kode).length]));
  const shown = view === 'kategori' ? matched.filter(doc => kodeTab(doc) === tab) : category ? matched.filter(doc => kodeTab(doc) === category) : matched;
  const visible = shown.slice(0, limit);
  const activeFilters = (view === 'daftar' && category ? 1 : 0) + (status !== 'terverifikasi' ? 1 : 0) + (year ? 1 : 0);
  // Kategori yang sedang dibuka: tab di Per kategori, atau pilihan filter di Daftar. Tampilannya dibuat sama.
  const current = view === 'kategori' ? kategori(tab) : kategori(category);

  useEffect(() => { setLimit(PER_HALAMAN); }, [view, category, tab, status, year, search]);
  useEffect(() => {if(!token()) return; let active=true; const query = new URLSearchParams(); if(status) query.set('status',status); if(year) query.set('tahun',year); setLoading(true); setError(''); api<Document[]>(`/documents?${query}`).then(data => {if(active) setDocs(data);}).catch(e => {if(active) setError(e.message);}).finally(() => {if(active) setLoading(false);}); return () => {active=false;};}, [status,year,reload]);
  // Dokumen yang lolos otomatis belum dicek dosen: dosen terkaitnya masih berstatus belum dikonfirmasi.
  // Hanya dokumen unggahan sendiri, karena hanya pengunggah yang boleh menyetujui atau mengoreksi.
  const loadFresh = useCallback(async () => { if (!token()) return; try { const [me, all] = await Promise.all([api<User>('/auth/me'), api<Document[]>('/documents?status=terverifikasi')]); const recent = all.filter(doc => doc.owner_id === me.id).slice(0, 20); const details = await Promise.all(recent.map(doc => api<Document>(`/documents/${doc.id}`))); setFresh(details.filter(doc => doc.dosen_terkait?.some(d => !d.dikonfirmasi))); } catch {} }, []);
  useEffect(() => { void loadFresh(); }, [loadFresh, reload]);
  async function confirm(doc: Document) { setConfirming(doc.id); setError(''); try { await api(`/documents/${doc.id}/approve`, {method:'POST'}); setFresh(items => items.filter(item => item.id !== doc.id)); } catch(e) { setError(e instanceof Error ? e.message : 'Konfirmasi belum berhasil.'); } finally { setConfirming(''); } }
  // Tab bisa dipindah dengan panah kiri dan kanan, seperti tab bawaan sistem.
  function tabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0; if (!step) return;
    event.preventDefault(); const next = (index + step + KATEGORI.length) % KATEGORI.length; setTab(KATEGORI[next].kode); tabRefs.current[next]?.focus();
  }

  const sub = (doc: Document) => current ? doc.subkategori : kategori(doc.kategori)?.singkat;
  const emptyText = terms.length ? `Tidak ada dokumen yang cocok dengan "${search.trim()}".` : current ? `Belum ada dokumen ${current.singkat} dengan filter ini.` : 'Belum ada dokumen yang sesuai filter.';

  return <Shell><div className="page-heading archive-heading"><div><h1>Arsip Saya</h1><p>Temukan dokumen berdasarkan kategori, status, dan tahun terbit.</p></div>
      <div className="segmented view-switch" role="group" aria-label="Model tampilan"><button aria-pressed={view === 'daftar'} onClick={() => chooseView('daftar')}><LayoutList size={16} aria-hidden="true" />Daftar</button><button aria-pressed={view === 'kategori'} onClick={() => chooseView('kategori')}><FolderOpen size={16} aria-hidden="true" />Per kategori</button></div></div>
    {fresh.length > 0 && <section className="card fresh" aria-labelledby="judul-baru-ai"><h2 id="judul-baru-ai">Baru diarsipkan AI</h2><p className="meta">Dokumen ini masuk arsip tanpa dicek. Mohon lihat sekilas.</p><ul>{fresh.map(doc => <li key={doc.id}><div className="list-text"><strong>{judulDokumen(doc)}</strong><span className="meta">{doc.jenis || 'Jenis belum terbaca'} · {date(doc.tanggal_terbit)}</span></div><div className="fresh-actions"><button className="secondary" disabled={confirming === doc.id} onClick={() => void confirm(doc)}>{confirming === doc.id ? 'Menyimpan…' : 'Sudah benar'}</button><button className="neutral" onClick={() => setCorrecting(doc)}>Periksa</button></div></li>)}</ul></section>}
    {/* Pencarian, filter atau tab kategori, judul, dan tabel jadi satu kartu di kedua model tampilan. */}
    <div className="archive-panel card">
    <div className={`filter-toolbar ${filtersOpen ? 'open' : ''}`}>
      <label className="archive-search">Cari dokumen<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Judul, nomor dokumen, atau nama berkas" /></label>
      <button className="neutral filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(open => !open)}><SlidersHorizontal size={16} aria-hidden="true" />Filter{activeFilters > 0 && <span className="nav-count">{activeFilters}</span>}</button>
      {view === 'kategori' && <div className="category-tabs" role="tablist" aria-label="Kategori dokumen">{KATEGORI.map(({kode,nama,singkat,Ikon},i) => <button key={kode} ref={el => {tabRefs.current[i] = el;}} role="tab" id={`tab-${kode}`} aria-controls="panel-kategori" aria-selected={tab === kode} tabIndex={tab === kode ? 0 : -1} title={nama} className={counts[kode] ? '' : 'empty-tab'} onClick={() => setTab(kode)} onKeyDown={e => tabKey(e,i)}><Ikon size={18} aria-hidden="true" /><span>{singkat}</span><span className="tab-count">{loading ? '' : counts[kode]}</span></button>)}</div>}
      {view === 'daftar' && <div className="category-filter segmented" role="group" aria-label="Filter kategori"><button className={category === '' ? 'selected' : ''} aria-pressed={category === ''} onClick={() => setCategory('')}>Semua</button>{KATEGORI.map(({kode,nama,singkat,Ikon}) => <button key={kode} title={nama} className={category === kode ? 'selected' : ''} aria-pressed={category === kode} onClick={() => setCategory(kode)}><Ikon size={18} aria-hidden="true" />{singkat}<span className="tab-count">{loading ? '' : counts[kode]}</span></button>)}</div>}
      <div className="filter-fields"><label>Status<span className="select-wrap"><select value={status} onChange={e => setStatus(e.target.value)}><option value="">Semua status</option>{Object.entries(statusLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown size={16} aria-hidden="true" /></span></label><label>Tahun terbit<span className="select-wrap"><select aria-label="Tahun terbit" value={year} onChange={e => setYear(e.target.value)}><option value="">Semua tahun</option>{Array.from({length:301},(_,i) => 2200-i).map(value => <option key={value} value={value}>{value}</option>)}</select><ChevronDown size={16} aria-hidden="true" /></span></label></div>
    </div>
    <ErrorMessage message={error} />
    {current
      ? <div className="category-heading"><span className="app-icon small"><current.Ikon size={20} aria-hidden="true" /></span><div><h2>{current.nama}</h2><p className="results-count" aria-live="polite">{loading ? 'Memuat arsip…' : `${shown.length} dokumen`}{status && !loading ? ` · ${statusLabels[status]?.toLowerCase()}` : ''}</p></div></div>
      : <p className="results-count" aria-live="polite">{loading ? 'Memuat arsip…' : `${shown.length} dokumen ditemukan`}{terms.length > 0 && status && !loading ? ` di status ${statusLabels[status]?.toLowerCase()}` : ''}</p>}
    <section className="card archive" id="panel-kategori" role={view === 'kategori' ? 'tabpanel' : undefined} aria-labelledby={view === 'kategori' ? `tab-${tab}` : undefined}><table><thead><tr><th>Nama dokumen</th><th>Jenis</th><th>Tanggal terbit</th><th>Status</th></tr></thead><tbody>{visible.map(doc => <tr key={doc.id} onClick={() => setSelected(doc)}><td><div className="name-cell"><IkonDokumen doc={doc} /><div className="list-text"><button className="document-link" onClick={() => setSelected(doc)}>{judulDokumen(doc)}</button><span className={sub(doc) ? 'meta' : 'meta missing'}>{sub(doc) || 'Tidak ditemukan'}</span></div></div></td><td className={!doc.jenis ? 'missing' : ''}>{doc.jenis || 'Tidak ditemukan'}</td><td className={!doc.tanggal_terbit ? 'missing' : ''}>{date(doc.tanggal_terbit)}</td><td><Status status={doc.status} /></td></tr>)}</tbody></table>
      <div className="archive-mobile">{visible.map(doc => <article key={doc.id} onClick={() => setSelected(doc)}><IkonDokumen doc={doc} /><div className="list-text"><button className="document-link" onClick={() => setSelected(doc)}>{judulDokumen(doc)}</button><p className="meta">{doc.jenis || 'Jenis belum terbaca'} · <span className={!doc.tanggal_terbit ? 'missing' : undefined}>{date(doc.tanggal_terbit)}</span></p></div><Status status={doc.status} /></article>)}</div>
      {!loading && shown.length === 0 && <Empty text={emptyText}><Link className="secondary button" href="/unggah">Unggah dokumen</Link></Empty>}</section>
    </div>
    {shown.length > visible.length && <div className="show-more"><button className="neutral" onClick={() => setLimit(value => value + PER_HALAMAN)}>Tampilkan lebih banyak</button><span className="meta">{visible.length} dari {shown.length} dokumen</span></div>}
    {selected && <Modal title={selected.nama_berkas} onClose={() => setSelected(null)} wide><Preview doc={selected} allowExpand={false} /></Modal>}
    {correcting && <Correction doc={correcting} onClose={() => setCorrecting(null)} onSaved={() => setReload(value => value + 1)} />}</Shell>;
}

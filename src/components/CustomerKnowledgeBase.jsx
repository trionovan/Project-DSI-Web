import { useMemo, useState } from 'react'
import {
  BookOpen, Check, ChevronDown, CircleHelp, CreditCard, FolderKanban,
  MessageCircle, Search, ThumbsDown, ThumbsUp,
} from 'lucide-react'

const articles = [
  {
    id: 'payment-proof',
    category: 'Pembayaran',
    title: 'Bagaimana cara mengirim bukti pembayaran?',
    summary: 'Kirim bukti transfer agar tim Finance dapat memeriksa pembayaran Anda.',
    icon: CreditCard,
    steps: [
      'Buka menu Billing dan pilih invoice yang berstatus Belum Dibayar atau Terlambat.',
      'Pilih Kirim bukti, lalu isi metode pembayaran dan unggah bukti transfer.',
      'Setelah berhasil dikirim, status invoice akan menunggu verifikasi tim Finance.',
    ],
  },
  {
    id: 'project-progress',
    category: 'Proyek',
    title: 'Di mana saya bisa melihat progres proyek?',
    summary: 'Lihat tahap yang sedang berjalan dan target penyelesaian proyek.',
    icon: FolderKanban,
    steps: [
      'Buka menu Proyek untuk melihat daftar proyek perusahaan Anda.',
      'Periksa persentase progres, tahap saat ini, dan target selesai yang tercantum.',
      'Jika memerlukan penjelasan, ajukan konsultasi atau kirim tiket support.',
    ],
  },
  {
    id: 'consultation',
    category: 'Konsultasi',
    title: 'Bagaimana cara mengajukan konsultasi?',
    summary: 'Kirim pertanyaan dan jadwal yang Anda inginkan melalui portal.',
    icon: MessageCircle,
    steps: [
      'Buka menu Konsultasi, lalu pilih Ajukan konsultasi.',
      'Isi subjek, kategori, jadwal pilihan bila ada, dan detail kebutuhan Anda.',
      'Pilih Kirim permintaan. Anda dapat membaca balasan melalui halaman percakapan yang sama.',
    ],
  },
  {
    id: 'support-ticket',
    category: 'Support',
    title: 'Bagaimana cara membuat tiket support?',
    summary: 'Laporkan kendala dan pantau balasan tim Support dalam satu percakapan.',
    icon: CircleHelp,
    steps: [
      'Buka menu Support dan pilih Buat tiket.',
      'Isi subjek, kategori, prioritas, dan penjelasan kendala. Lampiran bersifat opsional.',
      'Pilih Kirim tiket. Buka tiket dari daftar untuk membaca balasan dan menambahkan informasi.',
    ],
  },
]

const categories = ['Semua panduan', ...new Set(articles.map(article => article.category))]

export default function CustomerKnowledgeBase({ onNavigate }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(categories[0])
  const [openArticle, setOpenArticle] = useState('')
  const [feedback, setFeedback] = useState({})

  const visibleArticles = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('id')
    return articles.filter(article =>
      (category === categories[0] || article.category === category)
      && (!normalizedQuery || `${article.title} ${article.summary} ${article.category}`.toLocaleLowerCase('id').includes(normalizedQuery)),
    )
  }, [category, query])

  return <section className="knowledge-base">
    <div className="knowledge-search">
      <Search size={20} aria-hidden="true" />
      <input value={query} onChange={event => setQuery(event.target.value)} aria-label="Cari panduan" placeholder="Cari pembayaran, proyek, konsultasi..." />
      {query && <button type="button" onClick={() => setQuery('')} aria-label="Hapus pencarian"><span>×</span></button>}
    </div>
    <div className="knowledge-category-list" aria-label="Kategori panduan">
      {categories.map(item => <button key={item} type="button" className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}
    </div>
    <div className="knowledge-layout">
      <section className="knowledge-article-list" aria-label="Daftar panduan">
        <header><span>PANDUAN POPULER</span><strong>{visibleArticles.length} artikel</strong></header>
        {visibleArticles.length
          ? visibleArticles.map(article => {
            const Icon = article.icon
            const expanded = openArticle === article.id
            return <article className={`knowledge-article ${expanded ? 'expanded' : ''}`} key={article.id}>
              <button type="button" className="knowledge-article-trigger" aria-expanded={expanded} onClick={() => setOpenArticle(expanded ? '' : article.id)}>
                <span className="knowledge-article-icon"><Icon size={19} aria-hidden="true" /></span>
                <span className="knowledge-article-copy"><small>{article.category}</small><strong>{article.title}</strong><span>{article.summary}</span></span>
                <ChevronDown size={18} aria-hidden="true" />
              </button>
              {expanded && <div className="knowledge-article-body">
                <ol>{article.steps.map(step => <li key={step}>{step}</li>)}</ol>
                <div className="knowledge-feedback"><span>{feedback[article.id] ? 'Terima kasih atas masukan Anda.' : 'Apakah panduan ini membantu?'}</span>
                  <button type="button" aria-label="Panduan ini membantu" aria-pressed={feedback[article.id] === 'yes'} onClick={() => setFeedback(current => ({ ...current, [article.id]: 'yes' }))}><ThumbsUp size={15} /><span>Ya</span></button>
                  <button type="button" aria-label="Panduan ini tidak membantu" aria-pressed={feedback[article.id] === 'no'} onClick={() => setFeedback(current => ({ ...current, [article.id]: 'no' }))}><ThumbsDown size={15} /><span>Tidak</span></button>
                  {feedback[article.id] && <Check size={15} aria-hidden="true" />}
                </div>
              </div>}
            </article>
          })
          : <div className="knowledge-empty"><BookOpen size={24} /><strong>Panduan tidak ditemukan</strong><span>Coba kata kunci lain atau pilih kategori berbeda.</span></div>}
      </section>
      <aside className="knowledge-contact-card">
        <span><CircleHelp size={20} aria-hidden="true" /></span>
        <h2>Belum menemukan jawaban?</h2>
        <p>Tim kami siap membantu melalui konsultasi atau tiket support.</p>
        <button type="button" className="secondary-button" onClick={() => onNavigate('Konsultasi')}>Ajukan konsultasi <MessageCircle size={15} /></button>
        <button type="button" className="knowledge-support-link" onClick={() => onNavigate('Support')}>Buat tiket support</button>
      </aside>
    </div>
  </section>
}

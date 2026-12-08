import { useState } from 'react'
import { X } from 'lucide-react'

function PaymentProofDialog({ invoice, busy, onClose, onSubmit }) {
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')

  const submit = async event => {
    event.preventDefault()
    if (!file) {
      setError('Pilih file bukti pembayaran terlebih dahulu.')
      return
    }
    setError('')
    const formData = new FormData(event.currentTarget)
    try {
      await onSubmit({ file, method: String(formData.get('method') || ''), notes: String(formData.get('notes') || '') })
    } catch (submitError) {
      setError(submitError.message || 'Bukti pembayaran gagal dikirim.')
    }
  }

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !busy && onClose()}>
    <section className="app-modal payment-proof-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-proof-title">
      <header><div><span>PEMBAYARAN</span><h2 id="payment-proof-title">Kirim bukti pembayaran</h2></div><button onClick={onClose} disabled={busy} aria-label="Tutup"><X size={19} /></button></header>
      <form onSubmit={submit}>
        <p className="payment-proof-invoice">{invoice.number} · {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(invoice.total) || 0)}</p>
        <label>Metode pembayaran<select name="method" defaultValue="bank_transfer"><option value="bank_transfer">Transfer bank</option><option value="cash">Tunai</option><option value="other">Lainnya</option></select></label>
        <label>Bukti pembayaran (PDF/JPG/PNG, maks. 10 MB)<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={event => setFile(event.target.files?.[0] || null)} required /></label>
        <label>Catatan (opsional)<textarea name="notes" maxLength="2000" rows="3" placeholder="Nomor referensi atau keterangan pembayaran" /></label>
        {error && <p className="business-dialog-error" role="alert">{error}</p>}
        <footer><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Batal</button><button type="submit" className="primary-button" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim bukti'}</button></footer>
      </form>
    </section>
  </div>
}

export default PaymentProofDialog

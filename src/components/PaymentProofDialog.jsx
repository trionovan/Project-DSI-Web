import { useState } from 'react'
import { X } from 'lucide-react'
import { formatCurrencyForLanguage, useI18n } from '../i18n.jsx'

function PaymentProofDialog({ invoice, busy, onClose, onSubmit }) {
  const { t } = useI18n()
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')

  const submit = async event => {
    event.preventDefault()
    if (!file) {
      setError(t('Pilih file bukti pembayaran terlebih dahulu.'))
      return
    }
    setError('')
    const formData = new FormData(event.currentTarget)
    try {
      await onSubmit({ file, method: String(formData.get('method') || ''), notes: String(formData.get('notes') || '') })
    } catch (submitError) {
      setError(submitError.message || t('Bukti pembayaran gagal dikirim.'))
    }
  }

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !busy && onClose()}>
    <section className="app-modal payment-proof-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-proof-title">
      <header><div><span>{t('PEMBAYARAN')}</span><h2 id="payment-proof-title">{t('Kirim bukti pembayaran')}</h2></div><button onClick={onClose} disabled={busy} aria-label={t('Tutup')}><X size={19} /></button></header>
      <form onSubmit={submit}>
        <p className="payment-proof-invoice">{invoice.number} · {formatCurrencyForLanguage(invoice.total)}</p>
        <label>{t('Metode pembayaran')}<select name="method" defaultValue="bank_transfer"><option value="bank_transfer">{t('Transfer bank')}</option><option value="cash">{t('Tunai')}</option><option value="other">{t('Lainnya')}</option></select></label>
        <label>{t('Bukti pembayaran (PDF/JPG/PNG, maks. 10 MB)')}<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={event => setFile(event.target.files?.[0] || null)} required /></label>
        <label>{t('Catatan (opsional)')}<textarea name="notes" maxLength="2000" rows="3" placeholder={t('Nomor referensi atau keterangan pembayaran')} /></label>
        {error && <p className="business-dialog-error" role="alert">{error}</p>}
        <footer><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>{t('Batal')}</button><button type="submit" className="primary-button" disabled={busy}>{busy ? t('Mengirim...') : t('Kirim bukti')}</button></footer>
      </form>
    </section>
  </div>
}

export default PaymentProofDialog

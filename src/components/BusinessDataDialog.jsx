import { useMemo, useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import {
  addBusinessProjectMember,
  createBusinessInvoice,
  createBusinessPhase,
  createBusinessProject,
  createBusinessTask,
  deleteBusinessPhase,
  deleteBusinessProject,
  deleteBusinessTask,
  removeBusinessProjectMember,
  updateBusinessPhase,
  updateBusinessProject,
  updateBusinessTask,
} from '../services/businessService'
import { formatCurrencyForLanguage, useI18n } from '../i18n.jsx'
import { ConfirmDialog } from './PortalUI'

const phaseStatuses = [
  ['pending', 'Belum dimulai'],
  ['in_progress', 'Sedang berjalan'],
  ['completed', 'Selesai'],
  ['blocked', 'Terhambat'],
]
const defaultIssueDate = new Date().toISOString().slice(0, 10)

function toInputDate(value) {
  return value ? value.slice(0, 10) : ''
}

function BusinessDataDialog({ mode, project, businessData, profile, onClose, onSaved }) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmProjectDelete, setConfirmProjectDelete] = useState(false)
  const [phases, setPhases] = useState(() => [...(project?.phases || [])]
    .sort((left, right) => left.sort_order - right.sort_order)
    .map(phase => ({ ...phase, draftKey: null })))
  const [removedPhaseIds, setRemovedPhaseIds] = useState([])
  const [phaseDraftSequence, setPhaseDraftSequence] = useState(0)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskAssigneeId, setTaskAssigneeId] = useState('')
  const [taskDueDate, setTaskDueDate] = useState('')
  const [memberProfileId, setMemberProfileId] = useState('')
  const [memberRole, setMemberRole] = useState('member')
  const [items, setItems] = useState([{ description: '', qty: '1', unit_price: '' }])
  const isProjectManager = profile.role === 'project_manager'
  const projectTasks = useMemo(
    () => businessData.tasks.filter(task => task.project_id === project?.id),
    [businessData.tasks, project?.id],
  )
  const projectMembers = useMemo(
    () => businessData.members.filter(member => member.project_id === project?.id),
    [businessData.members, project?.id],
  )
  const invoiceTotal = items.reduce((sum, item) => sum + Number(item.qty || 0) * Number(item.unit_price || 0), 0)

  const addPhase = () => {
    const sortOrder = Math.max(0, ...phases.map(phase => phase.sort_order)) + 1
    setPhases(current => [...current, {
      id: null,
      draftKey: phaseDraftSequence,
      name: '',
      sort_order: sortOrder,
      status: 'pending',
      due_date: null,
    }])
    setPhaseDraftSequence(current => current + 1)
  }

  const updatePhase = (phase, changes) => {
    setPhases(current => current.map(item => (
      item.id ? item.id === phase.id : item.draftKey === phase.draftKey
    ) ? { ...item, ...changes } : item))
  }

  const removePhase = phase => {
    setPhases(current => current.filter(item => (
      item.id ? item.id !== phase.id : item.draftKey !== phase.draftKey
    )))
    if (phase.id) setRemovedPhaseIds(current => [...current, phase.id])
  }

  const runAction = async (action, result) => {
    setBusy(true)
    setError('')
    try {
      await action()
      await onSaved(result)
    } catch (actionError) {
      setError(actionError?.message || t('Gagal menyimpan data. Coba lagi.'))
      setBusy(false)
      return false
    }
    setBusy(false)
    return true
  }

  const saveNewProject = async event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const created = await runAction(() => createBusinessProject({
      companyId: String(form.get('company_id') || ''),
      name: String(form.get('name') || ''),
      description: String(form.get('description') || ''),
      startDate: String(form.get('start_date') || ''),
      targetDate: String(form.get('target_date') || ''),
      managerId: isProjectManager ? profile.id : String(form.get('project_manager_id') || ''),
    }))
    if (created) onClose()
  }

  const saveProject = async event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const projectChanges = {
      name: String(form.get('name') || '').trim(),
      description: String(form.get('description') || ''),
      status: String(form.get('status') || 'active'),
      start_date: String(form.get('start_date') || '') || null,
      target_date: String(form.get('target_date') || '') || null,
    }
    if (!isProjectManager) {
      projectChanges.project_manager_id = String(form.get('project_manager_id') || '') || null
    }
    const saved = await runAction(async () => {
      await updateBusinessProject(project.id, projectChanges)
      for (const phaseId of removedPhaseIds) {
        const removed = await deleteBusinessPhase(phaseId)
        if (!removed) throw new Error(t('Tahap tidak ditemukan atau tidak punya izin untuk menghapusnya.'))
        setRemovedPhaseIds(current => current.filter(id => id !== phaseId))
      }
      for (const phase of phases) {
        const phaseChanges = {
          name: phase.name.trim(),
          status: phase.status,
          due_date: phase.due_date || null,
        }
        if (phase.id) {
          await updateBusinessPhase(phase.id, phaseChanges)
        } else {
          const id = await createBusinessPhase(project.id, { ...phaseChanges, sort_order: phase.sort_order })
          setPhases(current => current.map(item => (
            item.draftKey === phase.draftKey ? { ...item, id } : item
          )))
        }
      }
    })
    if (saved) onClose()
  }

  const removeProject = async () => {
    setConfirmProjectDelete(false)
    const deleted = await runAction(async () => {
      const removed = await deleteBusinessProject(project.id)
      if (!removed) throw new Error(t('Proyek tidak ditemukan atau tidak punya izin untuk menghapusnya.'))
    }, 'deleted')
    if (deleted) onClose()
  }

  const saveInvoice = async event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const invoiceItems = items.map(item => ({
      description: item.description.trim(),
      qty: Number(item.qty),
      unit_price: Number(item.unit_price),
    }))
    const created = await runAction(() => createBusinessInvoice({
      companyId: String(form.get('company_id') || ''),
      number: String(form.get('number') || '').trim(),
      issueDate: String(form.get('issue_date') || ''),
      dueDate: String(form.get('due_date') || ''),
      items: invoiceItems,
    }))
    if (created) onClose()
  }

  const addTask = async event => {
    event.preventDefault()
    const saved = await runAction(async () => {
      await createBusinessTask({
        projectId: project.id,
        title: taskTitle.trim(),
        assigneeId: taskAssigneeId,
        dueDate: taskDueDate,
      })
      setTaskTitle('')
      setTaskAssigneeId('')
      setTaskDueDate('')
    })
    if (!saved) return
  }

  const addMember = async event => {
    event.preventDefault()
    const saved = await runAction(() => addBusinessProjectMember({
      projectId: project.id,
      profileId: memberProfileId,
      roleInProject: memberRole.trim(),
    }))
    if (saved) {
      setMemberProfileId('')
      setMemberRole('member')
    }
  }

  const updateTask = async (taskId, changes) => {
    await runAction(() => updateBusinessTask(taskId, changes))
  }

  const removeTask = async taskId => {
    await runAction(() => deleteBusinessTask(taskId))
  }

  const removeMember = async profileId => {
    await runAction(() => removeBusinessProjectMember(project.id, profileId))
  }

  const title = mode === 'create-project'
    ? t('Buat proyek')
    : mode === 'create-invoice'
      ? t('Buat invoice')
      : t('Kelola proyek')

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <section className="app-modal business-data-dialog" role="dialog" aria-modal="true" aria-labelledby="business-dialog-title">
      <header><div><span>ESIKATERP · DSI</span><h2 id="business-dialog-title">{title}</h2></div><button onClick={onClose} aria-label={t('Tutup')}><X size={19} /></button></header>
      {error && <p className="business-dialog-error" role="alert">{error}</p>}

      {mode === 'create-project' && <form onSubmit={saveNewProject}>
        <label>{t('Perusahaan')}<select name="company_id" required defaultValue=""><option value="" disabled>{t('Pilih perusahaan')}</option>{businessData.companies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>{t('Nama proyek')}<input name="name" required maxLength="200" autoFocus /></label>
        <label>{t('Deskripsi')}<textarea name="description" rows="3" maxLength="5000" /></label>
        <div className="form-row"><label>{t('Tanggal mulai')}<input name="start_date" type="date" /></label><label>{t('Target selesai')}<input name="target_date" type="date" /></label></div>
        {!isProjectManager && <label>{t('Project manager')}<select name="project_manager_id" defaultValue=""><option value=""> {t('Belum ditentukan')}</option>{businessData.assignees.map(member => <option key={member.id} value={member.id}>{member.full_name} · {t(member.role.replaceAll('_', ' '))}</option>)}</select></label>}
        <footer><button type="button" className="secondary-button" onClick={onClose}>{t('Batal')}</button><button type="submit" className="primary-button" disabled={busy}>{busy ? t('Menyimpan...') : t('Buat proyek')}</button></footer>
      </form>}

      {mode === 'manage-project' && project && <>
        <form onSubmit={saveProject}>
          <label>{t('Nama proyek')}<input name="name" required maxLength="200" defaultValue={project.name} /></label>
          <label>{t('Deskripsi')}<textarea name="description" rows="3" maxLength="5000" defaultValue={project.description || ''} /></label>
          <div className="form-row"><label>{t('Status')}<select name="status" defaultValue={project.status}><option value="active">{t('Berjalan')}</option><option value="on_hold">{t('Ditahan')}</option><option value="completed">{t('Selesai')}</option><option value="cancelled">{t('Dibatalkan')}</option></select></label><label>{t('Target selesai')}<input name="target_date" type="date" defaultValue={toInputDate(project.target_date)} /></label></div>
          <div className="form-row"><label>{t('Tanggal mulai')}<input name="start_date" type="date" defaultValue={toInputDate(project.start_date)} /></label>{!isProjectManager && <label>{t('Project manager')}<select name="project_manager_id" defaultValue={project.project_manager_id || ''}><option value="">{t('Belum ditentukan')}</option>{businessData.assignees.map(member => <option key={member.id} value={member.id}>{member.full_name} · {t(member.role.replaceAll('_', ' '))}</option>)}</select></label>}</div>
          <h3 className="business-dialog-section-title">{t('Tahapan proyek')}</h3>
          <div className="business-phase-editor">{phases.map((phase, index) => <div key={phase.id || `new-${phase.draftKey}`} className="business-phase-row">
            <input className="business-phase-name" aria-label={t('Nama tahap nomor {number}', { number: index + 1 })} placeholder={t('Nama tahap')} value={phase.name} onChange={event => updatePhase(phase, { name: event.target.value })} maxLength="120" required disabled={busy} />
            <select aria-label={t('Status {phase}', { phase: phase.name || index + 1 })} value={phase.status} onChange={event => updatePhase(phase, { status: event.target.value })} disabled={busy}>{phaseStatuses.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select>
            <input className="business-phase-date" aria-label={t('Batas waktu {phase}', { phase: phase.name || index + 1 })} type="date" value={toInputDate(phase.due_date)} onChange={event => updatePhase(phase, { due_date: event.target.value || null })} disabled={busy} />
            <button type="button" className="business-phase-delete" aria-label={t('Hapus tahap {phase}', { phase: phase.name || index + 1 })} onClick={() => removePhase(phase)} disabled={busy}><Trash2 size={14} /></button>
          </div>)}</div>
          <button type="button" className="business-add-phase" onClick={addPhase} disabled={busy}><Plus size={14} />{t('Tambah tahap')}</button>
          <footer><button type="button" className="secondary-button business-project-delete" onClick={() => setConfirmProjectDelete(true)} disabled={busy}><Trash2 size={14} />{t('Hapus proyek')}</button><button type="button" className="secondary-button" onClick={onClose}>{t('Batal')}</button><button type="submit" className="primary-button" disabled={busy}>{busy ? t('Menyimpan...') : t('Simpan proyek')}</button></footer>
        </form>

        <section className="business-dialog-section">
          <h3 className="business-dialog-section-title">{t('Tugas internal')}</h3>
          {projectTasks.map(task => <div key={task.id} className="business-dialog-list-row">
            <span>{task.title}</span>
            <select aria-label={t('Status tugas {task}', { task: task.title })} value={task.status} onChange={event => void updateTask(task.id, { status: event.target.value })}>{phaseStatuses.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select>
            <button type="button" aria-label={t('Hapus tugas {task}', { task: task.title })} onClick={() => void removeTask(task.id)}><Trash2 size={14} /></button>
          </div>)}
          <form className="business-inline-form" onSubmit={addTask}>
            <input aria-label={t('Nama tugas')} placeholder={t('Tugas baru')} value={taskTitle} onChange={event => setTaskTitle(event.target.value)} required maxLength="200" />
            <select aria-label={t('Penanggung jawab tugas')} value={taskAssigneeId} onChange={event => setTaskAssigneeId(event.target.value)}><option value=""> {t('Pilih staf')}</option>{businessData.assignees.map(member => <option key={member.id} value={member.id}>{member.full_name}</option>)}</select>
            <input aria-label={t('Tenggat tugas')} type="date" value={taskDueDate} onChange={event => setTaskDueDate(event.target.value)} />
            <button type="submit" disabled={busy} aria-label={t('Tambah tugas')}><Plus size={15} /></button>
          </form>
        </section>

        <section className="business-dialog-section">
          <h3 className="business-dialog-section-title">{t('Anggota proyek')}</h3>
          {projectMembers.map(member => <div key={member.profile_id} className="business-dialog-list-row">
            <span>{businessData.assignees.find(person => person.id === member.profile_id)?.full_name || member.profile_id} · {member.role_in_project}</span>
            <button type="button" aria-label={t('Hapus anggota proyek')} onClick={() => void removeMember(member.profile_id)}><Trash2 size={14} /></button>
          </div>)}
          <form className="business-inline-form" onSubmit={addMember}>
            <select aria-label={t('Pilih anggota proyek')} value={memberProfileId} onChange={event => setMemberProfileId(event.target.value)} required><option value=""> {t('Pilih staf')}</option>{businessData.assignees.filter(person => !projectMembers.some(member => member.profile_id === person.id)).map(member => <option key={member.id} value={member.id}>{member.full_name}</option>)}</select>
            <input aria-label={t('Peran anggota')} value={memberRole} onChange={event => setMemberRole(event.target.value)} placeholder={t('Peran')} required maxLength="80" />
            <button type="submit" disabled={busy} aria-label={t('Tambah anggota')}><Plus size={15} /></button>
          </form>
        </section>
      </>}

      {mode === 'create-invoice' && <form onSubmit={saveInvoice}>
        <label>{t('Perusahaan')}<select name="company_id" required defaultValue=""><option value="" disabled>{t('Pilih perusahaan')}</option>{businessData.companies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>{t('Nomor invoice')}<input name="number" required maxLength="80" autoFocus /></label>
        <div className="form-row"><label>{t('Tanggal terbit')}<input name="issue_date" type="date" required defaultValue={defaultIssueDate} /></label><label>{t('Jatuh tempo')}<input name="due_date" type="date" required /></label></div>
        <h3 className="business-dialog-section-title">{t('Rincian invoice')}</h3>
        {items.map((item, index) => <div key={index} className="business-invoice-item">
          <label>{t('Deskripsi')}<input value={item.description} onChange={event => setItems(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, description: event.target.value } : line))} required maxLength="240" /></label>
          <div className="form-row"><label>{t('Qty')}<input type="number" min="0.01" step="0.01" value={item.qty} onChange={event => setItems(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, qty: event.target.value } : line))} required /></label><label>{t('Harga satuan')}<input type="number" min="0" step="1" value={item.unit_price} onChange={event => setItems(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, unit_price: event.target.value } : line))} required /></label></div>
          {items.length > 1 && <button className="business-remove-line" type="button" onClick={() => setItems(current => current.filter((_, lineIndex) => lineIndex !== index))}><Trash2 size={13} />{t('Hapus rincian')}</button>}
        </div>)}
        <button className="business-add-line" type="button" onClick={() => setItems(current => [...current, { description: '', qty: '1', unit_price: '' }])}><Plus size={14} />{t('Tambah rincian')}</button>
        <p className="business-invoice-total">{t('Total:')} <strong>{formatCurrencyForLanguage(invoiceTotal)}</strong></p>
        <footer><button type="button" className="secondary-button" onClick={onClose}>{t('Batal')}</button><button type="submit" className="primary-button" disabled={busy}>{busy ? t('Menyimpan...') : t('Buat invoice')}</button></footer>
      </form>}
    </section>
    {confirmProjectDelete && <ConfirmDialog
      title={t('Konfirmasi hapus proyek', { name: project.name })}
      description={t('Penghapusan proyek permanen', { name: project.name })}
      confirmLabel={t('Hapus proyek')}
      cancelLabel={t('Batal')}
      busy={busy}
      onCancel={() => setConfirmProjectDelete(false)}
      onConfirm={() => void removeProject()}
    />}
  </div>
}

export default BusinessDataDialog

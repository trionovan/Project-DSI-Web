import { useMemo, useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import {
  addBusinessProjectMember,
  createBusinessInvoice,
  createBusinessProject,
  createBusinessTask,
  deleteBusinessTask,
  removeBusinessProjectMember,
  updateBusinessPhase,
  updateBusinessProject,
  updateBusinessTask,
} from '../services/businessService'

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
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [phases, setPhases] = useState(() => project?.phases || [])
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

  const runAction = async action => {
    setBusy(true)
    setError('')
    try {
      await action()
      await onSaved()
    } catch (actionError) {
      setError(actionError?.message || 'Gagal menyimpan data. Coba lagi.')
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
      for (const phase of phases) {
        await updateBusinessPhase(phase.id, phase.status, phase.due_date)
      }
    })
    if (saved) onClose()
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
    ? 'Buat proyek'
    : mode === 'create-invoice'
      ? 'Buat invoice'
      : 'Kelola proyek'

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <section className="app-modal business-data-dialog" role="dialog" aria-modal="true" aria-labelledby="business-dialog-title">
      <header><div><span>ESIKATERP · DSI</span><h2 id="business-dialog-title">{title}</h2></div><button onClick={onClose} aria-label="Tutup"><X size={19} /></button></header>
      {error && <p className="business-dialog-error" role="alert">{error}</p>}

      {mode === 'create-project' && <form onSubmit={saveNewProject}>
        <label>Perusahaan<select name="company_id" required defaultValue=""><option value="" disabled>Pilih perusahaan</option>{businessData.companies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Nama proyek<input name="name" required maxLength="200" autoFocus /></label>
        <label>Deskripsi<textarea name="description" rows="3" maxLength="5000" /></label>
        <div className="form-row"><label>Tanggal mulai<input name="start_date" type="date" /></label><label>Target selesai<input name="target_date" type="date" /></label></div>
        {!isProjectManager && <label>Project manager<select name="project_manager_id" defaultValue=""><option value="">Belum ditentukan</option>{businessData.assignees.map(member => <option key={member.id} value={member.id}>{member.full_name} · {member.role.replaceAll('_', ' ')}</option>)}</select></label>}
        <footer><button type="button" className="secondary-button" onClick={onClose}>Batal</button><button type="submit" className="primary-button" disabled={busy}>{busy ? 'Menyimpan...' : 'Buat proyek'}</button></footer>
      </form>}

      {mode === 'manage-project' && project && <>
        <form onSubmit={saveProject}>
          <label>Nama proyek<input name="name" required maxLength="200" defaultValue={project.name} /></label>
          <label>Deskripsi<textarea name="description" rows="3" maxLength="5000" defaultValue={project.description || ''} /></label>
          <div className="form-row"><label>Status<select name="status" defaultValue={project.status}><option value="active">Berjalan</option><option value="on_hold">Ditahan</option><option value="completed">Selesai</option><option value="cancelled">Dibatalkan</option></select></label><label>Target selesai<input name="target_date" type="date" defaultValue={toInputDate(project.target_date)} /></label></div>
          <div className="form-row"><label>Tanggal mulai<input name="start_date" type="date" defaultValue={toInputDate(project.start_date)} /></label>{!isProjectManager && <label>Project manager<select name="project_manager_id" defaultValue={project.project_manager_id || ''}><option value="">Belum ditentukan</option>{businessData.assignees.map(member => <option key={member.id} value={member.id}>{member.full_name} · {member.role.replaceAll('_', ' ')}</option>)}</select></label>}</div>
          <h3 className="business-dialog-section-title">Tahapan proyek</h3>
          <div className="business-phase-editor">{phases.map((phase, index) => <div key={phase.id} className="business-phase-row">
            <strong>{phase.sort_order}. {phase.name}</strong>
            <select aria-label={`Status ${phase.name}`} value={phase.status} onChange={event => setPhases(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, status: event.target.value, completed_at: event.target.value === 'completed' ? new Date().toISOString() : null } : item))}>{phaseStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            <input aria-label={`Batas waktu ${phase.name}`} type="date" value={toInputDate(phase.due_date)} onChange={event => setPhases(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, due_date: event.target.value || null } : item))} />
          </div>)}</div>
          <footer><button type="button" className="secondary-button" onClick={onClose}>Batal</button><button type="submit" className="primary-button" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan proyek'}</button></footer>
        </form>

        <section className="business-dialog-section">
          <h3 className="business-dialog-section-title">Tugas internal</h3>
          {projectTasks.map(task => <div key={task.id} className="business-dialog-list-row">
            <span>{task.title}</span>
            <select aria-label={`Status tugas ${task.title}`} value={task.status} onChange={event => void updateTask(task.id, { status: event.target.value })}>{phaseStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            <button type="button" aria-label={`Hapus tugas ${task.title}`} onClick={() => void removeTask(task.id)}><Trash2 size={14} /></button>
          </div>)}
          <form className="business-inline-form" onSubmit={addTask}>
            <input aria-label="Nama tugas" placeholder="Tugas baru" value={taskTitle} onChange={event => setTaskTitle(event.target.value)} required maxLength="200" />
            <select aria-label="Penanggung jawab tugas" value={taskAssigneeId} onChange={event => setTaskAssigneeId(event.target.value)}><option value="">Pilih staf</option>{businessData.assignees.map(member => <option key={member.id} value={member.id}>{member.full_name}</option>)}</select>
            <input aria-label="Tenggat tugas" type="date" value={taskDueDate} onChange={event => setTaskDueDate(event.target.value)} />
            <button type="submit" disabled={busy} aria-label="Tambah tugas"><Plus size={15} /></button>
          </form>
        </section>

        <section className="business-dialog-section">
          <h3 className="business-dialog-section-title">Anggota proyek</h3>
          {projectMembers.map(member => <div key={member.profile_id} className="business-dialog-list-row">
            <span>{businessData.assignees.find(person => person.id === member.profile_id)?.full_name || member.profile_id} · {member.role_in_project}</span>
            <button type="button" aria-label="Hapus anggota proyek" onClick={() => void removeMember(member.profile_id)}><Trash2 size={14} /></button>
          </div>)}
          <form className="business-inline-form" onSubmit={addMember}>
            <select aria-label="Pilih anggota proyek" value={memberProfileId} onChange={event => setMemberProfileId(event.target.value)} required><option value="">Pilih staf</option>{businessData.assignees.filter(person => !projectMembers.some(member => member.profile_id === person.id)).map(member => <option key={member.id} value={member.id}>{member.full_name}</option>)}</select>
            <input aria-label="Peran anggota" value={memberRole} onChange={event => setMemberRole(event.target.value)} placeholder="Peran" required maxLength="80" />
            <button type="submit" disabled={busy} aria-label="Tambah anggota"><Plus size={15} /></button>
          </form>
        </section>
      </>}

      {mode === 'create-invoice' && <form onSubmit={saveInvoice}>
        <label>Perusahaan<select name="company_id" required defaultValue=""><option value="" disabled>Pilih perusahaan</option>{businessData.companies.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Nomor invoice<input name="number" required maxLength="80" autoFocus /></label>
        <div className="form-row"><label>Tanggal terbit<input name="issue_date" type="date" required defaultValue={defaultIssueDate} /></label><label>Jatuh tempo<input name="due_date" type="date" required /></label></div>
        <h3 className="business-dialog-section-title">Rincian invoice</h3>
        {items.map((item, index) => <div key={index} className="business-invoice-item">
          <label>Deskripsi<input value={item.description} onChange={event => setItems(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, description: event.target.value } : line))} required maxLength="240" /></label>
          <div className="form-row"><label>Qty<input type="number" min="0.01" step="0.01" value={item.qty} onChange={event => setItems(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, qty: event.target.value } : line))} required /></label><label>Harga satuan<input type="number" min="0" step="1" value={item.unit_price} onChange={event => setItems(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, unit_price: event.target.value } : line))} required /></label></div>
          {items.length > 1 && <button className="business-remove-line" type="button" onClick={() => setItems(current => current.filter((_, lineIndex) => lineIndex !== index))}><Trash2 size={13} />Hapus rincian</button>}
        </div>)}
        <button className="business-add-line" type="button" onClick={() => setItems(current => [...current, { description: '', qty: '1', unit_price: '' }])}><Plus size={14} />Tambah rincian</button>
        <p className="business-invoice-total">Total: <strong>{new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(invoiceTotal)}</strong></p>
        <footer><button type="button" className="secondary-button" onClick={onClose}>Batal</button><button type="submit" className="primary-button" disabled={busy}>{busy ? 'Menyimpan...' : 'Buat invoice'}</button></footer>
      </form>}
    </section>
  </div>
}

export default BusinessDataDialog

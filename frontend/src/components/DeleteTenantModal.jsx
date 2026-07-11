import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import Modal from './Modal.jsx';
import { Button, Input } from './ui.jsx';

export default function DeleteTenantModal({ tenant, isOpen, onClose, onDeleted }) {
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  // Clear the typed confirmation whenever the modal is opened or switched to another company
  useEffect(() => {
    if (isOpen) setConfirmText('');
  }, [isOpen, tenant?._id]);

  if (!tenant) return null;

  const matches =
    confirmText.trim().toLowerCase() === tenant.name.trim().toLowerCase();

  const handleClose = () => {
    if (deleting) return;
    setConfirmText('');
    onClose();
  };

  const handleDelete = async () => {
    if (!matches || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/tenants/${tenant._id}`, {
        data: { confirmName: confirmText },
      });
      toast.success(`${tenant.name} deleted successfully.`);
      onDeleted?.();
      setConfirmText('');
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete company');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      ariaLabel="Delete Company"
      title={<span style={{ color: 'var(--red)' }}>Delete Company</span>}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={deleting}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete} disabled={!matches} loading={deleting}>
            Permanently Delete
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-control bg-red-50 px-4 py-3" style={{ color: 'var(--red)' }}>
          <AlertTriangle size={20} className="mt-0.5 shrink-0" />
          <p className="text-sm">
            This will permanently delete <strong>{tenant.name}</strong> and ALL of its
            data — every employee, attendance record, and payroll record. This cannot be undone.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            Type <strong>{tenant.name}</strong> to confirm
          </label>
          <Input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="Type the company name to confirm"
            autoFocus
          />
        </div>
      </div>
    </Modal>
  );
}

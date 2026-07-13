import { useEffect, useState } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import Modal from './Modal.jsx';
import { Button, Input } from './ui.jsx';

export default function DeleteEmployeeModal({
  employee, isOpen, onClose, onDeleted, onDeactivateInstead,
}) {
  const [confirmText, setConfirmText] = useState('');
  const [blockedMessage, setBlockedMessage] = useState(null);
  const [nameError, setNameError] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Reset all transient state whenever the modal opens or switches to another employee.
  useEffect(() => {
    if (isOpen) {
      setConfirmText('');
      setBlockedMessage(null);
      setNameError(false);
    }
  }, [isOpen, employee?._id]);

  if (!employee) return null;

  const matches =
    confirmText.trim().toLowerCase() === employee.name.trim().toLowerCase();

  const handleClose = () => {
    if (isDeleting) return;
    onClose();
  };

  const handleDelete = async () => {
    if (!matches || isDeleting) return;
    setNameError(false);
    setIsDeleting(true);
    try {
      await api.delete(`/employees/${employee._id}`, {
        data: { confirmName: confirmText },
      });
      toast.success(`${employee.name} deleted successfully.`);
      onDeleted?.();
      onClose();
    } catch (err) {
      const status = err.response?.status;
      const message = err.response?.data?.error;
      if (status === 409) {
        // Expected, informative outcome — finalized payroll blocks permanent deletion.
        // Swap the modal into an info state; do NOT show it as a red error toast.
        setBlockedMessage(message || 'This employee cannot be permanently deleted.');
      } else if (status === 400) {
        // Backend name-match safety net rejected it — show inline, let them retry.
        setNameError(true);
      } else {
        toast.error(message || 'Failed to delete employee');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeactivateInstead = () => {
    onClose();
    onDeactivateInstead?.(employee);
  };

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      ariaLabel="Delete Employee"
      title={
        blockedMessage
          ? <span className="text-ink">Cannot Delete Employee</span>
          : <span style={{ color: 'var(--red)' }}>Delete Employee</span>
      }
      footer={
        blockedMessage ? (
          <>
            <Button variant="secondary" onClick={handleClose}>Cancel</Button>
            <Button onClick={handleDeactivateInstead}>Deactivate Instead</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={handleClose} disabled={isDeleting}>Cancel</Button>
            <Button variant="danger" onClick={handleDelete} disabled={!matches} loading={isDeleting}>
              Permanently Delete
            </Button>
          </>
        )
      }
    >
      {blockedMessage ? (
        <div className="py-2 text-center">
          <Info size={40} className="mx-auto mb-3 text-vault" />
          <p className="text-sm text-steel">{blockedMessage}</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className="flex items-start gap-3 rounded-control bg-red-50 px-4 py-3"
            style={{ color: 'var(--red)' }}
          >
            <AlertTriangle size={20} className="mt-0.5 shrink-0" />
            <p className="text-sm">
              This will permanently delete <strong>{employee.name}</strong> and all of their
              attendance and draft payroll records. This cannot be undone.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">
              Type <strong>{employee.name}</strong> to confirm
            </label>
            <Input
              type="text"
              value={confirmText}
              onChange={(e) => {
                setConfirmText(e.target.value);
                if (nameError) setNameError(false);
              }}
              placeholder="Type the employee's name to confirm"
              autoFocus
            />
            {nameError && (
              <p className="mt-1 text-xs" style={{ color: 'var(--red)' }}>
                Employee name does not match.
              </p>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

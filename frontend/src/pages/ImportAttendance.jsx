import { useState, useRef } from 'react';
import { UploadCloud, FileText, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { PageHeader, Card, Button } from '../components/ui.jsx';

const ALLOWED = ['.dat', '.txt', '.csv'];
const MAX_BYTES = 5 * 1024 * 1024;

export default function ImportAttendance() {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  const validateFile = (f) => {
    const lower = f.name.toLowerCase();
    const okExt = ALLOWED.some((ext) => lower.endsWith(ext));
    if (!okExt) {
      toast.error('Only .dat, .txt and .csv files are allowed.');
      return false;
    }
    if (f.size > MAX_BYTES) {
      toast.error('File exceeds the 5MB limit.');
      return false;
    }
    return true;
  };

  const pickFile = (f) => {
    if (f && validateFile(f)) {
      setFile(f);
      setResult(null);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    pickFile(e.dataTransfer.files?.[0]);
  };

  const handleImport = async () => {
    if (!file) return;
    const formData = new FormData();
    formData.append('attlog', file);

    setImporting(true);
    try {
      const res = await api.post('/attendance/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data);
      toast.success('Import successful');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div>
      <PageHeader
        title="Import Attendance"
        subtitle="Upload the ATTLOG.DAT or CSV file exported from your biometric device"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-card border-2 border-dashed px-6 py-12 text-center transition ${
              dragOver ? 'border-navy bg-app-bg' : 'border-app-border bg-app-bg hover:border-navy/30'
            }`}
          >
            <UploadCloud size={40} className="mb-3 text-navy" />
            <p className="text-sm font-medium text-ink">
              Drag & drop your file here, or click to browse
            </p>
            <p className="mt-1 text-xs text-ink-muted">.dat, .txt or .csv · max 5MB</p>
            <input
              ref={inputRef}
              type="file"
              accept=".dat,.txt,.csv"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
          </div>

          {file && (
            <div className="mt-4 flex items-center justify-between rounded-control border border-app-border bg-white px-4 py-3">
              <div className="flex items-center gap-3">
                <FileText size={20} className="text-navy" />
                <div>
                  <p className="text-sm font-medium text-ink">{file.name}</p>
                  <p className="text-xs text-ink-muted">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
              <button onClick={(e) => { e.stopPropagation(); reset(); }} className="text-ink-muted hover:text-brand-red">
                <X size={16} />
              </button>
            </div>
          )}

          <div className="mt-4 flex justify-end gap-2">
            {file && <Button variant="secondary" onClick={reset}>Clear</Button>}
            <Button onClick={handleImport} disabled={!file} loading={importing}>
              Import & Process
            </Button>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="mb-4 text-sm font-semibold text-ink">Import Summary</h3>
          {!result ? (
            <p className="text-sm text-ink-muted">
              Upload a file to see how many punches were found and matched.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <ResultStat label="Punches Found" value={result.totalPunches} />
                <ResultStat label="Matched" value={result.matchedPunches} accent="text-green-600" />
                <ResultStat label="Unmatched" value={result.unmatchedCodes.length} accent={result.unmatchedCodes.length ? 'text-orange-600' : 'text-ink'} />
              </div>

              <div className="flex items-start gap-2 rounded-control bg-green-50 px-4 py-3 text-sm text-green-700">
                <CheckCircle2 size={18} className="mt-0.5" />
                <div>
                  <p className="font-medium">{result.message}</p>
                  <p className="text-xs text-green-600">
                    Processed dates: {result.datesProcessed.join(', ') || '—'}
                  </p>
                </div>
              </div>

              {result.unmatchedCodes.length > 0 && (
                <div className="rounded-control bg-orange-50 px-4 py-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-orange-700">
                    <AlertTriangle size={16} />
                    Unmatched device codes
                  </div>
                  <p className="mt-1 text-xs text-orange-600">
                    These codes are not assigned to any employee. Add employees with matching codes, then re-import.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {result.unmatchedCodes.map((c) => (
                      <span key={c} className="rounded-md bg-white px-2 py-0.5 font-mono text-xs text-orange-700">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

const ResultStat = ({ label, value, accent = 'text-ink' }) => (
  <div className="rounded-control bg-app-bg p-3 text-center">
    <p className={`text-2xl font-bold ${accent}`}>{value}</p>
    <p className="text-xs text-ink-muted">{label}</p>
  </div>
);

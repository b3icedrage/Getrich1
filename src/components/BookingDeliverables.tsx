import React, { useEffect, useState } from 'react';
import { auth, collection, db, getBlob, onSnapshot, ref, storage, Timestamp, uploadBytes, doc, setDoc, serverTimestamp } from '../firebase';
import type { ServiceBooking } from '../utils/marketplace';

interface Deliverable {
  id: string;
  fileName: string;
  storagePath: string;
  size: number;
  expiresAt: string;
}

export function BookingDeliverables({
  booking,
  isSeller,
  onSellerDelivered,
}: {
  booking: ServiceBooking;
  isSeller: boolean;
  onSellerDelivered: (bookingId: string, expiresAt: Date) => Promise<void>;
}) {
  const [files, setFiles] = useState<Deliverable[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState('');

  useEffect(() => {
    const filesQuery = collection(db, 'bookings', booking.id, 'deliverables');
    return onSnapshot(filesQuery, (snapshot) => {
      const next: Deliverable[] = [];
      snapshot.forEach((item) => {
        const d = item.data();
        next.push({
          id: item.id,
          fileName: String(d.fileName ?? 'File'),
          storagePath: String(d.storagePath ?? ''),
          size: Number(d.size ?? 0),
          expiresAt: d.expiresAt?.toDate?.()?.toISOString?.() ?? '',
        });
      });
      setFiles(next);
    }, (e) => setError(e.message || 'Could not load delivery files.'));
  }, [booking.id]);

  const upload = async (selectedFiles?: FileList | null) => {
    const filesToUpload = selectedFiles ? Array.from(selectedFiles) : [];
    if (!filesToUpload.length) return;
    if (filesToUpload.some((file) => file.size > 100 * 1024 * 1024)) {
      setError('Each file must be 100 MB or smaller.');
      return;
    }
    setUploading(true);
    setError('');
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in again before uploading work.');
      const idToken = await user.getIdToken();
      const prepareResponse = await fetch('/api/bookings/prepare-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
        body: JSON.stringify({ bookingId: booking.id }),
      });
      const prepareResult = await prepareResponse.json().catch(() => ({}));
      if (!prepareResponse.ok) throw new Error(prepareResult.error || 'Could not authorize this upload.');
      for (const file of filesToUpload) {
        const fileId = 'file_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'delivery';
        const storagePath = 'bookings/' + booking.id + '/' + fileId + '/' + safeName;
        await uploadBytes(ref(storage, storagePath), file, {
          contentType: file.type || 'application/octet-stream',
          customMetadata: { bookingId: booking.id, fileId },
        });
        await setDoc(doc(db, 'bookings', booking.id, 'deliverables', fileId), {
          fileName: file.name.slice(0, 180),
          storagePath,
          contentType: file.type || 'application/octet-stream',
          size: file.size,
          uploadedAt: serverTimestamp(),
          expiresAt: Timestamp.fromDate(expiresAt),
        });
        const registerResponse = await fetch('/api/bookings/register-deliverable', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
          body: JSON.stringify({ bookingId: booking.id, fileId }),
        });
        const registerResult = await registerResponse.json().catch(() => ({}));
        if (!registerResponse.ok) throw new Error(registerResult.error || 'Could not secure the uploaded file.');
      }
      await onSellerDelivered(booking.id, expiresAt);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed. Some files may have been saved; review the list before retrying.');
    } finally {
      setUploading(false);
    }
  };

  const download = async (item: Deliverable) => {
    setDownloadingId(item.id);
    setError('');
    try {
      const blob = await getBlob(ref(storage, item.storagePath));
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = item.fileName;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('This file is unavailable. It may be awaiting payment or past its 72-hour retention period.');
    } finally {
      setDownloadingId('');
    }
  };

  return (
    <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-800">Work files</span>
        {booking.status === 'delivered' && booking.deliverablesExpireAtIso && (
          <span className="text-[11px] text-zinc-500">Available until {new Date(booking.deliverablesExpireAtIso).toLocaleString()}</span>
        )}
      </div>
      {files.map((item) => (
        <div key={item.id} className="mt-2 flex items-center justify-between gap-3 rounded-md bg-white px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-zinc-800">{item.fileName}</p>
            <p className="text-[10px] text-zinc-400">{(item.size / 1024 / 1024).toFixed(2)} MB</p>
          </div>
          {!isSeller && booking.paymentStatus === 'paid' && (
            <button type="button" disabled={downloadingId === item.id} onClick={() => void download(item)} className="shrink-0 rounded-md bg-zinc-900 px-3 py-1.5 text-[11px] font-medium text-white disabled:opacity-50">
              {downloadingId === item.id ? 'Preparing...' : 'Download'}
            </button>
          )}
          {!isSeller && booking.paymentStatus !== 'paid' && <span className="text-[10px] text-amber-700">Locked until payment</span>}
        </div>
      ))}
      {isSeller && booking.status === 'confirmed' && (
        <label className="mt-3 inline-flex cursor-pointer items-center rounded-md bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800">
          {uploading ? 'Uploading...' : 'Upload completed work (multiple files)'}
          <input type="file" className="sr-only" disabled={uploading} multiple onChange={(e) => { void upload(e.target.files); e.currentTarget.value = ''; }} />
        </label>
      )}
      {isSeller && booking.status === 'delivered' && <p className="mt-2 text-xs text-emerald-700">Delivery submitted. The buyer can approve and pay to unlock downloads.</p>}
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}

import express from 'express';
import { maxReferenceFiles, maxReferenceFileSize, maxReferenceSize } from '../shared/referenceLimits.js';

export const parseReferenceBody = express.raw({ type: 'multipart/form-data', limit: maxReferenceSize + 2 * 1024 * 1024 });

function invalid(message) {
  return Object.assign(new Error(message), { status: 400 });
}

export async function readReferenceBody(req) {
  if (!req.is('multipart/form-data')) return { record: req.body, files: [] };
  let form;
  let record;
  try {
    form = await new Response(req.body, { headers: { 'Content-Type': req.get('Content-Type') } }).formData();
    const json = form.get('record');
    if (json !== null) record = JSON.parse(json);
  } catch {
    throw invalid('Data unggahan tidak dapat dibaca.');
  }
  const uploads = form.getAll('files');
  const paths = form.getAll('paths');
  if (uploads.length !== paths.length || uploads.length > maxReferenceFiles) {
    throw invalid(`Unggah maksimal ${maxReferenceFiles} file per RFE.`);
  }
  let totalSize = 0;
  const files = uploads.map((file, index) => {
    const path = paths[index];
    if (!(file instanceof File) || file.size > maxReferenceFileSize) throw invalid('Ukuran maksimal setiap file adalah 8 MB.');
    if (typeof path !== 'string' || path.length > 1024 || /[\\:\x00-\x1f\x7f]/.test(path) ||
        path.split('/').some((part) => !part || part === '.' || part === '..' || part.length > 255)) {
      throw invalid('Nama file atau struktur folder tidak valid.');
    }
    totalSize += file.size;
    return { file, path };
  });
  if (totalSize > maxReferenceSize) throw invalid('Ukuran total lampiran maksimal 40 MB per RFE.');
  return { record, files };
}

export async function saveReferences(connection, rfeId, files) {
  if (!files.length) return;
  const [[existing]] = await connection.query(
    'SELECT COUNT(*) count, COALESCE(SUM(byte_size), 0) bytes FROM rfe_references WHERE rfe_id=?', [rfeId]
  );
  if (existing.count + files.length > maxReferenceFiles) throw invalid('Maksimal 100 file per RFE.');
  if (Number(existing.bytes) + files.reduce((sum, entry) => sum + entry.file.size, 0) > maxReferenceSize) {
    throw invalid('Ukuran total lampiran maksimal 40 MB per RFE.');
  }
  for (const { file, path } of files) {
    await connection.execute('INSERT INTO rfe_references(rfe_id,relative_path,byte_size,content) VALUES(?,?,?,?)', [
      rfeId, path, file.size, Buffer.from(await file.arrayBuffer()),
    ]);
  }
}

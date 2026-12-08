export const permissionGroups = [
  {
    module: "Monitoring",
    rules: [
      { key: "monitoringView", label: "Lihat Monitoring penawaran", desc: "Melihat quotation DONE, status penjualan, jadwal dan catatan follow-up." },
      { key: "monitoringEdit", label: "Kelola status & follow-up", desc: "Mengubah status Monitoring dan mencatat tiga follow-up beserta keterangannya." },
    ],
  },
  {
    module: "RFE Management",
    rules: [
      { key: "rfeView", label: "Lihat daftar & detail RFE", desc: "Membuka menu RFE Management, melihat detail produk, dan mengunduh lampiran RFE." },
      { key: "rfeCreate", label: "Buat RFE baru", desc: "Menampilkan tombol Buat RFE dan mengirim request RFE baru." },
      { key: "rfeEdit", label: "Edit RFE & tambah lampiran", desc: "Mengubah data request, produk, dan mengunggah file referensi RFE." },
      { key: "rfeDelete", label: "Hapus RFE", desc: "Menghapus grup RFE beserta produk dan lampirannya." },
    ],
  },
  {
    module: "PCE Record",
    rules: [
      { key: "pceView", label: "Lihat daftar & progres PCE", desc: "Membuka menu PCE Record, melihat progres pengerjaan, dan mengunduh dokumen PCE." },
      { key: "pceCreate", label: "Buat PCE baru", desc: "Membuat nomor PCE baru dari RFE yang belum memiliki estimasi." },
      { key: "pceEdit", label: "Edit PCE & dokumen PCE", desc: "Mengisi progres (Calculate, Drawing, Sample, Price, Spec, Estimator), harga, dan dokumen PCE." },
      { key: "pceDelete", label: "Hapus PCE", desc: "Menghapus data PCE/estimasi pada item tanpa menghapus RFE." },
    ],
  },
  {
    module: "Quotation & PO",
    rules: [
      { key: "quoteView", label: "Lihat Quotation & PO", desc: "Membuka menu Quotation & PO serta melihat status, nomor QTN, dan PO." },
      { key: "quoteEdit", label: "Kelola Quotation & PO", desc: "Mengisi nomor Quotation, tanggal quote, nomor PO, dan mengubah status RFE." },
    ],
  },
  {
    module: "Menu Bersama (Outstanding)",
    rules: [
      { key: "outstandingView", label: "Akses menu Outstanding", desc: "Melihat antrean bersama request berstatus OUTSTANDING dan menindaklanjuti sesuai hak akses." },
    ],
  },
];

export const permissionKeys = permissionGroups.flatMap((group) => group.rules.map((rule) => rule.key));

export const defaultRolePermissions = {
  ADMIN: {
    monitoringView: true,
    monitoringEdit: true,
    rfeView: true,
    rfeCreate: true,
    rfeEdit: true,
    rfeDelete: true,
    pceView: true,
    pceCreate: true,
    pceEdit: true,
    pceDelete: true,
    quoteView: true,
    quoteEdit: true,
    outstandingView: true,
  },
  MARKETING: {
    monitoringView: true,
    monitoringEdit: true,
    rfeView: true,
    rfeCreate: true,
    rfeEdit: true,
    rfeDelete: true,
    pceView: true,
    pceCreate: false,
    pceEdit: false,
    pceDelete: false,
    quoteView: true,
    quoteEdit: true,
    outstandingView: true,
  },
  ESTIMATOR: {
    monitoringView: true,
    monitoringEdit: false,
    rfeView: true,
    rfeCreate: false,
    rfeEdit: false,
    rfeDelete: false,
    pceView: true,
    pceCreate: true,
    pceEdit: true,
    pceDelete: true,
    quoteView: true,
    quoteEdit: false,
    outstandingView: true,
  },
};

export function sanitizePermissions(role, raw) {
  const base = defaultRolePermissions[role] || defaultRolePermissions.MARKETING;
  if (role === "ADMIN") return { ...defaultRolePermissions.ADMIN };
  const result = {};
  for (const key of permissionKeys) {
    result[key] = typeof raw?.[key] === "boolean" ? raw[key] : Boolean(base[key]);
  }
  return result;
}

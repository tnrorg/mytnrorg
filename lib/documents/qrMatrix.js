import qrcode from 'qrcode-generator';

/* QR modules for a payload, as a 2-D boolean array — the form the letter
   layout draws in both backends. Generated locally (no third-party image
   service), error correction M, with no quiet zone: the letter leaves white
   space around it. */
export function qrMatrix(text) {
  const qr = qrcode(0, 'M');
  qr.addData(String(text));
  qr.make();
  const k = qr.getModuleCount();
  const out = [];
  for (let r = 0; r < k; r++) {
    const row = [];
    for (let c = 0; c < k; c++) row.push(qr.isDark(r, c));
    out.push(row);
  }
  return out;
}

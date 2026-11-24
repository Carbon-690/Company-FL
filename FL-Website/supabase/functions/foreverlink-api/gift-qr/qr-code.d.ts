type QrMatrix = {
  size: number;
  get(row: number, column: number): number;
};

declare const QRCode: {
  create(text: string, options: { errorCorrectionLevel: 'M' }): { modules: QrMatrix };
};

export default QRCode;

// Dynamic VietQR image URL generator (img.vietqr.io — standard VietQR format, zero Worker CPU image rendering)
export interface VietQrParams {
  bankBin: string;
  accountNo: string;
  accountName: string;
  amountVnd: number;
  orderCode: string;
}

export function buildVietQrUrl(params: VietQrParams): string {
  const bankId = encodeURIComponent(params.bankBin.trim());
  const accNo = encodeURIComponent(params.accountNo.trim());
  const addInfo = encodeURIComponent(params.orderCode.trim());
  const accName = encodeURIComponent(params.accountName.trim());
  const amount = Math.max(0, Math.round(params.amountVnd));
  return `https://img.vietqr.io/image/${bankId}-${accNo}-compact2.png?amount=${amount}&addInfo=${addInfo}&accountName=${accName}`;
}

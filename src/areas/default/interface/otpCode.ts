export interface IOtpCode {
  otpCodeId: number;
  phoneNumber?: string;
  email?: string;
  otpCode?: string;
  expireAt: string;
}

export interface IQueryOtpCode {
  page: number;
  pageSize: number;
}

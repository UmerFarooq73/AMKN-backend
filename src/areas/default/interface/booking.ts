import { DecimalDataType } from 'sequelize';

export interface IBooking {
  bookingId: number;
  incrementId: string;
  status: string;
  customerId: number;
  consultantId: number;
  consultantFee: number;
  discountAmount: number;
  platformFee: number;
  customerUserName: string;
  consultantUserName: string;
  customerUserId: number;
  consultantUserId: number;
  customerName: string;
  consultantName: string;
  industryName: string;
  notes: string;
  vat: number;
  grandTotal: number;
  totalPaid: number;
  totalRefunded?: number;
  startTime: Date;
  endTime: Date;
  isVideo?: boolean;
  createdAt: Date;
}

export interface IRescheduleBooking {
  startTime: Date;
  endTime: Date;
}

export interface IPaymentBooking {
  transactionId: string;
}

export interface ICancelBooking {
  comment: string;
}

export interface IQueryBooking {
  consultantId: number;
  customerId: number;
  industryName: string;
  startTime: Date;
  endTime: Date;
  status: any;
  page: number;
  pageSize: number;
  sortOrder: string;
  sortDirection: string;
}

export interface ValidateSlotParams {
  bookingId?: number;
  consultantId?: number;
  startTime: Date;
  endTime: Date;
}

export interface IBookingAttachment {
  notes?: string | null; // Optional and can be null
  attachment: AttachmentFilePayload[]; // Array of attachments
}

// Represents each attachment in the payload
export interface AttachmentFilePayload {
  filename: string;
  filePath: string;
  mimeType: 'jpeg' | 'jpg' | 'png' | 'pdf';
  size?: number;
}

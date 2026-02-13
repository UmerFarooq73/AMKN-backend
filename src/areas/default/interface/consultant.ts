export interface IConsultant {
  consultantId: number;
  profession?: string;
  description?: string;
  education?: string;
  userId?: number;
  consultationFee?: number;
  slotDuration?: number;
  firebaseKey?: string;
  startTime?: string;
  endTime?: string;
  breakStartTime?: string;
  breakEndTime?: string;
  workingDays?: string;
  bankAccountName?: string;
  accountTitle?: string;
  accountNumber?: string;
}

export interface IQueryConsultant {
  serviceIds?: string | string[];
  searchQuery?: string;
  page: number;
  pageSize: number;
}

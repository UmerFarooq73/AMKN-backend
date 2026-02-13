export interface ICustomerInterest {
  customerInterestId: number;
  customerId: number;
  serviceId: number;
}

export interface IQueryCustomerInterest {
  page: number;
  pageSize: number;
}

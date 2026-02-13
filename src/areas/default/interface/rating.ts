export interface IRating {
  ratingId: number;
  rating: number;
  comment?: string;
}

export interface IQueryRating {
  page: number;
  pageSize: number;
}

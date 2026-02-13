// responseUtils.ts

/**
 * Interface for the structure of a successful response.
 * @template T - The type of data being returned in the response.
 */
interface SuccessResponse<T> {
  isError: false;
  message: string;
  data?: T;
  statusCode?: number;
}

/**
 * Interface for the structure of a failure response.
 */
interface FailureResponse {
  isError: true;
  message: string;
  errorDetails?: any;
  statusCode?: number;
}

/**
 * Utility function to create a standardized success response object.
 * @template T - The type of data being returned in the response.
 * @param {string} message - The success message to return.
 * @param {T} [data] - Optional data to include in the response.
 * @param {number} [statusCode=200] - Optional HTTP status code to include in the response.
 * @returns {SuccessResponse<T>} - The constructed success response object.
 */
export function createSuccessResponse<T>(message: string, data?: T, statusCode: number = 200): SuccessResponse<T> {
  return {
    isError: false,
    message,
    data,
    statusCode,
  };
}

/**
 * Utility function to create a standardized failure response object.
 * @param {string} message - The error message to return.
 * @param {any} [errorDetails] - Optional detailed error information to include in the response.
 * @param {number} [statusCode=500] - Optional HTTP status code to include in the response.
 * @returns {FailureResponse} - The constructed failure response object.
 */
export function createFailureResponse(message: string, errorDetails?: any, statusCode: number = 500): FailureResponse {
  return {
    isError: true,
    message,
    errorDetails,
    statusCode,
  };
}

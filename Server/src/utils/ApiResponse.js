
class ApiResponse {
  constructor(statusCode, data, message = "Success", meta = null) {
    this.success = true;
    this.data = data;
    this.error = null;
    this.meta = {
      ...(meta || {}),
      message,
    };

    this.statusCode = statusCode;
  }
}

export default ApiResponse;

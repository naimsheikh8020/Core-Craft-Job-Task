
const validate = (validator) => {
  return (req, res, next) => {
    const errors = validator(req.body);

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        data: null,
        error: {
          message: "Validation failed",
          code: "VALIDATION_ERROR",
          errors,
        },
        meta: null,
      });
    }

    next();
  };
};

export default validate;

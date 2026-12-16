export default function zodValidator(schema) {
  return (body) => {
    const result = schema.safeParse(body);

    if (result.success) {
      return [];
    }

    return result.error.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message,
    }));
  };
}

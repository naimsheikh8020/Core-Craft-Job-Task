
import bcrypt from "bcryptjs";
import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";

const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS || 12);

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

export async function createUserByAdmin({
  name,
  email,
  password,
  role,
}) {
  if (!["INSTRUCTOR", "STUDENT"].includes(role)) {
    throw new ApiError(
      400,
      "Admin can create only instructors and students",
      "INVALID_USER_ROLE"
    );
  }

  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    throw new ApiError(
      409,
      "Email is already registered",
      "EMAIL_ALREADY_EXISTS"
    );
  }

  const passwordHash = await bcrypt.hash(
    password,
    SALT_ROUNDS
  );

  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      isActive: true,
    },
  });

  return publicUser(user);
}

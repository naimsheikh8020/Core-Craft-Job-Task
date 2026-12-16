
import bcrypt from "bcryptjs";
import prisma from "../src/config/database.js";

async function seedAdmin() {
  const email = "admin@gmail.com";
  const password = "admin123";

  const existingAdmin = await prisma.user.findUnique({
    where: { email },
  });

  if (existingAdmin) {
    console.log("Admin account already exists.");
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      name: "System Administrator",
      email,
      passwordHash,
      role: "ADMIN",
      isActive: true,
    },
  });

  console.log("Admin account created successfully.");
  console.log(`Email: ${email}`);
  console.log("Initial password: admin123");
}

seedAdmin()
  .catch((error) => {
    console.error("Admin seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

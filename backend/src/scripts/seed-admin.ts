import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db';
import { User } from '../models/User.model';

async function seedAdmin(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const promote = process.argv.includes('--promote');

  if (!email) {
    throw new Error('ADMIN_EMAIL environment variable is required');
  }

  await connectDB();

  const existing = await User.findOne({ email });
  if (existing) {
    if (!promote) {
      console.log(
        `[SeedAdmin] User ${email} already exists (role=${existing.role}). Pass --promote to promote to admin.`
      );
    } else {
      existing.role = 'admin';
      existing.disabled = false;
      await existing.save();
      console.log(`[SeedAdmin] Promoted ${email} to admin.`);
    }
  } else {
    if (!password || password.length < 8) {
      throw new Error(
        'ADMIN_PASSWORD (min 8 chars) is required to create a new admin user'
      );
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({
      name: 'CustomsIQ Admin',
      email,
      passwordHash,
      role: 'admin',
      disabled: false,
    });
    console.log(`[SeedAdmin] Created admin user ${email}.`);
  }

  await disconnectDB();
}

seedAdmin().catch((err) => {
  console.error('[SeedAdmin] Failed:', err.message);
  process.exit(1);
});

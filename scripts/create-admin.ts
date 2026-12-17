import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import mongoose from "mongoose";
import { z } from "zod";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../lib/admin/password";
import { connectDb } from "../lib/db";
import { Admin } from "../lib/models/admin";

function ask(question: string, hidden = false): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
    muted = hidden;
  });
}

async function main() {
  const rawEmail = process.argv[2] ?? (await ask("Admin email: "));
  const email = z.email().parse(rawEmail.trim().toLowerCase());
  const password = process.env.ADMIN_PASSWORD ?? (await ask("Password: ", true));
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  await connectDb();
  await Admin.init();
  const result = await Admin.updateOne(
    { email },
    { $set: { passwordHash: await hashPassword(password) }, $inc: { sessionVersion: 1 } },
    { upsert: true, setDefaultsOnInsert: false },
  );
  console.log(result.upsertedCount ? `Created admin ${email}` : `Password reset for ${email}. Existing sessions are signed out.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());

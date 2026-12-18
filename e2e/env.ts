export const E2E_PORT = 3100;
export const MOCK_HTTP_PORT = 3199;
export const MOCK_SMTP_PORT = 3198;
export const ADMIN_EMAIL = "e2e@example.com";
export const ADMIN_PASSWORD = "e2e-password-123";
export const E2E_URI = process.env.E2E_MONGODB_URI ?? "mongodb://127.0.0.1:27017/saree-store-e2e?replicaSet=rs0";
// A separate database, so the e2e run never touches real data. The build reads it too,
// because the store pages are prerendered from the database.
export const E2E_ENV: Record<string, string> = {
  MONGODB_URI: E2E_URI,
  CLOUDINARY_CLOUD_NAME: "e2e",
  ROOT_DOMAIN: `localhost:${E2E_PORT}`,
  ADMIN_HOST: `admin.localhost:${E2E_PORT}`,
  NEXT_PUBLIC_SITE_URL: `http://localhost:${E2E_PORT}`,
  SESSION_SECRET: "e2e-session-secret-e2e-session-secret-0123456789",
  SETTINGS_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
  // Point the senders at mock servers that the spec starts itself.
  NOTIFY_TELEGRAM_BASE_URL: `http://127.0.0.1:${MOCK_HTTP_PORT}`,
  NOTIFY_META_BASE_URL: `http://127.0.0.1:${MOCK_HTTP_PORT}`,
  NOTIFY_RESEND_BASE_URL: `http://127.0.0.1:${MOCK_HTTP_PORT}`,
};

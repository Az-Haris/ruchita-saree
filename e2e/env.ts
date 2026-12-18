export const E2E_PORT = 3100;
export const E2E_URI = process.env.E2E_MONGODB_URI ?? "mongodb://127.0.0.1:27017/saree-store-e2e?replicaSet=rs0";
// A separate database, so the e2e run never touches real data. The build reads it too,
// because the store pages are prerendered from the database.
export const E2E_ENV: Record<string, string> = {
  MONGODB_URI: E2E_URI,
  CLOUDINARY_CLOUD_NAME: "e2e",
  ROOT_DOMAIN: `localhost:${E2E_PORT}`,
  ADMIN_HOST: `admin.localhost:${E2E_PORT}`,
  NEXT_PUBLIC_SITE_URL: `http://localhost:${E2E_PORT}`,
};

function secret() {
  const s = process.env.JWT_SECRET?.trim();
  if (!s || s.length < 32)
    throw Error(
      "Set a private JWT_SECRET with at least 32 characters in server/.env or run npm run setup on a fresh install.",
    );
  return s;
}
export const signingKey = secret();
export const port = Number(process.env.PORT || 5000);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw Error("Invalid PORT");

const { safeEqual, makeSession } = require("../_lib/supabase");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  const expected = process.env.INVITE_REWARDS_ADMIN_PASSWORD;
  const supplied = String((req.body || {}).password || "");
  if (!expected || expected.length < 16) {
    return res.status(503).json({ error: "Admin password is not configured. Set INVITE_REWARDS_ADMIN_PASSWORD in Vercel (use at least 16 characters)." });
  }
  if (!safeEqual(supplied, expected)) return res.status(401).json({ error: "Incorrect admin password." });
  const token = makeSession();
  res.setHeader("Set-Cookie", `invite_rewards_admin=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`);
  return res.status(200).json({ ok: true });
};

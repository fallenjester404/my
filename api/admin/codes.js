const { requireAdmin } = require("../_lib/supabase");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return res.status(auth.status).json({ error: auth.error });
    const { reward_id, codes } = req.body || {};
    if (!reward_id || !Array.isArray(codes) || codes.length < 1 || codes.length > 1000) {
      return res.status(400).json({ error: "Choose a reward and provide 1–1000 codes." });
    }
    const normalized = [...new Set(codes.map(x => String(x).trim().toUpperCase()).filter(Boolean))];
    if (!normalized.length || normalized.some(x => x.length > 100)) {
      return res.status(400).json({ error: "Codes must be non-empty and under 100 characters." });
    }
    const rows = normalized.map(code => ({ code, reward_id, status: "available" }));
    const { data, error } = await auth.supabase.from("redeem_codes").upsert(rows, { onConflict: "code", ignoreDuplicates: true }).select("id");
    if (error) throw error;
    return res.status(201).json({ inserted: data.length });
  } catch (e) {
    console.error("Code import failed", e);
    return res.status(500).json({ error: "Could not import codes. Check the reward and duplicate codes." });
  }
};

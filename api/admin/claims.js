const { requireAdmin } = require("../_lib/supabase");

module.exports = async (req, res) => {
  if (req.method !== "PATCH") return res.status(405).json({ error: "Method not allowed." });
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return res.status(auth.status).json({ error: auth.error });
    const { claim_id, status } = req.body || {};
    if (!claim_id || !["pending", "approved", "rejected", "delivered"].includes(status)) {
      return res.status(400).json({ error: "Invalid claim ID or status." });
    }
    const { data, error } = await auth.supabase.from("claims")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", claim_id).select("id, claim_code, status").single();
    if (error) throw error;
    return res.status(200).json({ claim: data });
  } catch (e) {
    console.error("Claim update failed", e);
    return res.status(500).json({ error: "Could not update claim." });
  }
};

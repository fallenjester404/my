const { adminClient } = require("./_lib/supabase");

module.exports = async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const claimCode = String(req.query.code || "").trim().toUpperCase();
  if (!/^IR-CLM-[A-F0-9]{8}$/.test(claimCode)) return res.status(400).json({ error: "Enter a valid claim ID." });
  try {
    const supabase = adminClient();
    const { data, error } = await supabase.from("claims")
      .select("claim_code,status,created_at,delivery_due_at,rewards(name)")
      .eq("claim_code", claimCode).maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "No claim was found with that ID." });
    return res.status(200).json({ claim: data });
  } catch (e) {
    console.error("Claim tracking failed", e);
    return res.status(500).json({ error: "Could not check claim status." });
  }
};

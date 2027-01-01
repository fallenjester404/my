const { adminClient } = require("./_lib/supabase");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  try {
    const { code, reward_id, account_name, contact_email, details } = req.body || {};
    if (!code || !reward_id || !account_name || !details) {
      return res.status(400).json({ error: "Code, reward, username/account and details are required." });
    }
    if (String(code).length > 100 || String(account_name).length > 120 || String(details).length > 500) {
      return res.status(400).json({ error: "One or more fields are too long." });
    }

    const supabase = adminClient();
    // Database function validates reward association and atomically marks a code used.
    const { data, error } = await supabase.rpc("submit_reward_claim", {
      p_code: String(code).trim().toUpperCase(),
      p_reward_id: String(reward_id),
      p_account_name: String(account_name).trim(),
      p_contact_email: contact_email ? String(contact_email).trim() : null,
      p_details: String(details).trim()
    });
    if (error) {
      const message = error.message || "Could not process this code.";
      const known = ["Invalid code", "already been claimed", "does not match", "expired", "not available"];
      return res.status(400).json({ error: known.some(x => message.toLowerCase().includes(x.toLowerCase())) ? message : "Could not process this code. Please check it and try again." });
    }
    return res.status(201).json({ claim: data });
  } catch (e) {
    console.error("Claim submission failed", e);
    return res.status(500).json({ error: "Server error. Please try again later." });
  }
};

import { serve } from "sift";
import { createClient } from "@supabase/supabase-js";

// Create Supabase client using secrets
const supabase = createClient(
  Deno.env.get("URL")!,
  Deno.env.get("SERVICE_ROLE_KEY")!
);

serve({
  async POST(req: Request) {
    const headers = {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    };

    try {
      const { email } = (await req.json()) as { email?: string };
      if (!email) {
        return new Response(JSON.stringify({ error: "Email required" }), {
          status: 400,
          headers,
        });
      }

      // Generate OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const expires_at = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

      // Insert OTP record
      const { error } = await supabase
        .from("password_reset_otps")
        .insert({
          email,
          otp_code: otp,
          expires_at,
          verified: false, // make sure your table has this column default false
        });

      if (error) {
        console.error("Insert error:", error);
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers,
        });
      }

      // TODO: send OTP via email (currently just logging)
      console.log(`OTP for ${email}: ${otp}`);

      return new Response(JSON.stringify({ message: "OTP sent" }), {
        status: 200,
        headers,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      console.error("Unexpected error:", errorMessage);

      return new Response(JSON.stringify({ error: errorMessage }), {
        status: 500,
        headers,
      });
    }
  },

  OPTIONS() {
    return new Response("ok", {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  },
});

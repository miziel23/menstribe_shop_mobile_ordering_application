import { serve } from "std/http/server.ts";

const XENDIT_SECRET_KEY = Deno.env.get("XENDIT_SECRET_KEY")!;

serve(async (req: Request) => {
  try {
    const { amount, customerEmail, success_redirect_url, failure_redirect_url } = await req.json();

    const response = await fetch("https://api.xendit.co/v2/invoices", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Basic " + btoa(XENDIT_SECRET_KEY + ":"),
      },
      body: JSON.stringify({
        external_id: "order-" + Date.now(),
        amount,
        payer_email: customerEmail,
        description: "Menstribe",
        success_redirect_url,
        failure_redirect_url
      }),
    });

    const data = await response.json();
    return new Response(JSON.stringify(data), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: message }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    });
  }
});

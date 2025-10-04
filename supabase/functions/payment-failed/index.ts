// payment-failed.ts
export default function handler(_req: Request) {
  return new Response(
    `
    <html>
      <head>
        <meta charset="UTF-8">
        <title>Payment Failed</title>
        <script>
          // Redirect to app scheme
          window.location.href = "menstribeshopmobileordering://payment-failed";
        </script>
      </head>
      <body>
        <p>Payment Failed! Redirecting back to the Menstribe Shop app...</p>
      </body>
    </html>
  `,
    {
      status: 200,
      headers: {
        "Content-Type": "text/html",
      },
    }
  );
}

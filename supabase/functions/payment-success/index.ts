export default function handler(_req: Request) {
  return new Response(
    `
    <html>
      <head>
        <meta charset="UTF-8">
        <title>Payment Successful</title>
        <script>
          window.location.href = "menstribeshopmobileordering://payment-success";
        </script>
      </head>
      <body>
        <p>Payment Successful! Redirecting back to your app...</p>
      </body>
    </html>
  `,
    {
      status: 200,
      headers: { "Content-Type": "text/html" },
    }
  );
}

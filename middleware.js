const BLOCKED = [/^\/lib(?:\/|$)/, /^\/_overlay(?:\/|$)/, /^\/test(?:\/|$)/, /^\/scripts(?:\/|$)/, /^\/v2\/live\.(?:js|css)$/];

export default function middleware(request) {
  const path = new URL(request.url).pathname;
  if (BLOCKED.some((rule) => rule.test(path))) {
    return new Response('Nu există.', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }
    });
  }
}

export const config = {
  matcher: ['/lib/:path*', '/_overlay/:path*', '/test/:path*', '/scripts/:path*', '/v2/live.js', '/v2/live.css']
};

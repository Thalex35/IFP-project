# IFP project instructions for GitHub Copilot

- This is the administrative web application for Institut de Formation Professionnelle (IFP), Haiti.
- Stack: React, TypeScript, TanStack Start/Router, Vite, Tailwind CSS v4, Supabase, Vitest, Bun.
- Keep the visual identity navy `#10243b` and turquoise `#1dafa9`; use Lucide icons.
- The initial training cycle starts 2027-02-06 and runs four months through 2027-06-06.
- Initial groups are Saturday and Sunday.
- Fees: registration 500 HTG; training 2,500 HTG.
- Initial staff roles: `admin` and `secretary`.
- No public signup, student accounts, student portal, instructor portal, emergency contact feature, online payment gateway, or tuition module in the MVP.
- Keep authorization in Supabase RLS. Never trust client-side role checks alone.
- Read authorization from `app_metadata`, never `user_metadata`.
- Never expose Supabase service-role/secret keys in browser code or `VITE_` variables.
- Preview deployments must use a separate test database, never production data.
- Prefer small, typed, testable changes. Add tests for business logic and permissions.
- Do not replace real Supabase operations with fake success responses.
- Keep the interface responsive, accessible, and available in French and English.

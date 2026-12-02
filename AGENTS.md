<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep learning sequence in the shared learning-journey module; navigation and progress views must use the same Classroom-first order.
- Keep subscription checkout and billing management in PaymentPanel on the authenticated payments page; pricing pages link there and never simulate paid access.
- Keep detailed report reads in adminGetReportCard with shared report-access authorization; do not add an organisation report endpoint, so dashboard controls cannot bypass platform authorization.
- Read internal feature flags only on the server for authenticated entitlement evaluation, returning derived feature access; direct flag reads are restricted to platform admin roles to avoid exposing internal switches.

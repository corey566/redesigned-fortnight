# Production checklist

- [ ] Replace every `CHANGE_ME` value.
- [ ] Keep the private signing key outside source control and ordinary database backups.
- [ ] Put web and API behind TLS.
- [ ] Restrict `CORS_ORIGINS` to exact HTTPS origins without trailing slashes.
- [ ] Run database backups and a restore drill.
- [ ] Run typecheck, build, database-contract validation, docs validation, and Playwright in CI.
- [ ] Run `npm run db:migrate --workspace @searchweave/commercial-api` in staging before production.
- [ ] Verify Stripe webhook signatures.
- [ ] Configure SMTP and test transactional messages.
- [ ] Protect release artifacts with signed URLs or authenticated storage.
- [ ] Configure edge WAF and rate limits.
- [ ] Review organization and workspace isolation.
- [ ] Test license expiry, grace, revocation, and offline operation.
- [ ] Test failed update rollback.
- [ ] Capture and review seeded-demo screenshots in CI for every documented workflow.
- [ ] Conduct an independent security review and dependency audit.
- [ ] Have counsel review and publish the included privacy and terms baselines plus refund, support, and data-processing policies.

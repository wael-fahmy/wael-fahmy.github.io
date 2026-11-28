---
order: 2
company: Charti Health AI Inc.
url: https://charti.ai
period: Feb 2026 to Present
title: Founding Engineer & Technical Lead
earlier: Part-time since Jun 2026.
colour: "#4EA8F5"
logo: ../../assets/logos/charti.svg
---
Sole engineer on Charti, an AI medical scribe used in Canadian clinics: 51 clinician sign-ups, 29 doctors generating notes and 35% writing a note on day one. I own its architecture, models, deployment and security.
- Browser audio streamed over WebSockets to a gRPC AI worker I created, for speech-to-text, LLM draft notes and clinician review (FastAPI, PostgreSQL with pgvector, Celery, Redis).
- Two worker modes: a GPU mode that self-hosts an open-weight LLM with vLLM on GPUs in Canada, and a CPU mode that uses managed speech and LLM APIs.
- Routes across 7 AI providers and 13 models with per-model health checks, moving to the next model, then another provider, when one fails and switching back on recovery: 6,293 AI jobs processed with 16 failures (99.7% success), averaging 15.2 seconds per completed job.
- 20+ specialty templates, PDF form filling, a tablet voice intake kiosk (Parallel Clinic), an admin console (system health, provider status, worker metrics, growth funnel, AI cost tracking) and three deployment options (managed cloud, dedicated instance, self-hosting).
- About 2,100 automated tests, OpenTelemetry tracing, GitHub Actions deploys, daily database backups and TLS 1.3 database connections; encryption, audit logs, RBAC, MFA and Canadian data residency supporting PHIPA and PIPEDA.

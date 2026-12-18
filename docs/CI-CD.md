# DocuMind AI: CI/CD

![CI/CD flow for DocuMind AI](ci-cd.svg)

> Snapshot: 2026-12-19. Inspected `main` at `bfa48bb8f5cd`. This page describes the observed process; it does not define new checks or deploy rules.

## What runs and where

### Development

- main is documented for local development.

### CI · not configured

- A backend test exists; no Actions workflow was found on main.

### Delivery · documented hosts

- README identifies prepare-online-deployments as the deployment branch.
- Frontend → Netlify. Backend → Render.
- Live provider triggers were not independently verified.

## Operational notes

`backend/routes/analyze.test.js` is present. The README names deployment targets; no live API calls or account changes were made.

A test file in Git is not evidence that CI runs it.

## Source of truth

- [`README.md`](https://github.com/DotanVG/documind-ai/blob/main/README.md)

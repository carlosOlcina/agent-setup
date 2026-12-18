# Code Conventions

> Extreme consistency. Both humans and AI agents work faster and more reliably
> when the entire repository follows the same conventions everywhere.

## Language and Communication

- **Code, identifiers, comments, and reusable SDD templates:** strictly in **English**.
- **Commits:** **Conventional Commits** format (`<type>[scope]: <imperative description>`).

## TypeScript / JavaScript

- **Base configuration:** `packages/typescript-config/base.json` (`ES2022`, `strict: true`, `noUncheckedIndexedAccess: true`, `isolatedModules: true`, `NodeNext`).
- **Formatting:** Prettier (`pnpm format`) respecting the repository's configured rules.
- **Linting:** shared ESLint (`@repo/eslint-config`) with `--max-warnings 0`. Never disable rules without explicit justification.
- **Typing:** explicit types on public functions, contracts, and shared interfaces. `any` is forbidden (use `unknown` and type narrowing where needed).
- **Constants:** extract repeated or meaningful literals into descriptive named constants; avoid magic numbers and strings.

## Naming Conventions

| Element                                     | Convention                                                                          | Example                           |
| ------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------- |
| React components (`packages/ui`, `apps/*/`) | PascalCase (or kebab-case matching local directory pattern; keep local consistency) | `Button.tsx` / `button.tsx`       |
| React hooks                                 | `use*.ts` / `use*.tsx`                                                              | `useFeatureFlag.ts`               |
| Services / domain modules                   | `*.service.ts` or descriptive kebab-case                                            | `auth.service.ts`                 |
| Pure utilities                              | `*.util.ts` or descriptive kebab-case                                               | `date-format.util.ts`             |
| Domain & boundary contracts                 | `interfaces/*.interface.ts` + `interfaces/index.ts`                                 | `harness.interface.ts`            |
| Isolated constants                          | `const/*.const.ts` + `const/index.ts`                                               | `package-name.const.ts`           |
| Custom errors                               | `errors/*.error.ts` + `errors/index.ts`                                             | `cli-usage.error.ts`              |
| Types / DTOs / schemas                      | PascalCase with clear suffix                                                        | `CreateUserSchema`, `UserProfile` |
| Unit / integration tests                    | `*.test.ts`, `*.test.tsx`, or `*.spec.ts` (consistent with workspace runner)        | `cli.test.ts`                     |

## Recommended React Component Structure

```tsx
import type { ReactNode } from "react";

export interface CardProps {
  title: string;
  children: ReactNode;
}

export function Card({ title, children }: CardProps) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
```

## Tests

- Every new public function, service, or stateful component must have concrete tests validating both happy paths and relevant error or edge cases.
- Use descriptive test names expressing expected behavior (`rejects invalid input with explicit error`).
- For `"sdd": true` features, every test maps to an `R<n>` requirement in `specs/<name>/requirements.md`.

## Error Handling

- Validate external inputs and potentially `null`/`undefined` values at system boundaries.
- Handle errors explicitly and consistently; never swallow exceptions silently or expose internal stack traces to end users.

## SOLID & Clean Code Modularity

- **Single Responsibility Principle (SRP):** Every module owns one cohesive concern and every function performs one clear responsibility. Decompose multi-concern files into focused submodules rather than accumulating unrelated helpers in a monolith.
- **Open/Closed Principle (OCP):** Extend stacks, platform registries, validators, and prompt steps through declarative data-driven registries or strategy tables (such as `STACK_PROFILES`, `PLATFORM_STRATEGIES`, and declarative prompt field descriptors) instead of sprawling conditional chains.
- **Dependency Inversion & Interface Isolation (`interfaces/`):** Depend on narrow injected boundary interfaces (`PromptAdapter`, `CliRuntimeDependencies`, adapter bridges) rather than concrete runtime implementations. Isolate all exported and shared domain and boundary contract interfaces inside a dedicated `interfaces/` directory (`*.interface.ts` modules re-exported through `interfaces/index.ts`) instead of maintaining a monolithic `types.ts` or exporting inline `interface` declarations inside behavioral modules.
- **Dedicated Constants Isolation (`const/`):** Isolate exported and shared application constants inside a dedicated `const/` directory with one constant per `*.const.ts` module re-exported through a barrel `const/index.ts` instead of maintaining a monolithic `constants.ts` or scattering shared constants inside behavioral modules. Keep sibling `*.const.ts` imports direct and acyclic without importing `const/index.ts`.
- **Dedicated Errors Isolation (`errors/`):** Isolate exported and shared custom error classes inside a dedicated `errors/` directory with one error class per `*.error.ts` module re-exported through a barrel `errors/index.ts` instead of maintaining a monolithic `errors.ts`. Keep sibling `*.error.ts` modules independent of `errors/index.js`.
- **Cohesion & Module Size Targets:** Target cohesive behavioral source files under ~200 lines (hard ceiling `<= 250` lines across behavioral, constant, and error modules) and well under `8` focused functions per file (`<= 8` functions per file).
- **Shared Utilities (DRY):** Extract reused cross-module primitives (such as filesystem predicates in `fs.util.ts`) into shared `*.util.ts` modules rather than duplicating helper functions across modules.

## SDD Output Language

Write workflow prose and Conventional Commit descriptions in the effective language defined in `docs/specs.md`. Keep Conventional Commit types and workflow identifiers stable.

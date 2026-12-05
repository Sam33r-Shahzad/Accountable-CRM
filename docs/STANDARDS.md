# Coding Standards

Follow these style and design guidelines across the codebase. Mechanical checks (formatting, linting, types, coverage) are enforced automatically by `npm run check`; this file covers judgment and design quality.

## Naming & Readability
- Use clear, descriptive names for functions, variables, components, and files so the code explains itself.
- Avoid vague names (`data`, `item`, `temp`, `handleSomething`) when a domain-specific name fits better.

## Comments & Dead Code
- Delete unused or commented-out code rather than keeping it around—Git preserves history.
- Keep comments minimal and explain **why** a non-obvious decision was made, not **what** the code is doing.

## Simplicity & Abstractions
- Keep modules, routes, and components straightforward with clear separation of concerns.
- Do not introduce abstractions, base classes, or generic wrappers until at least three concrete cases share the exact same need.
- Prefer direct, readable logic over clever one-liners or deep nesting.

## Error Handling & Boundaries
- Validate external inputs at API and form boundaries with clear, user-friendly messages.
- Fail fast and explicitly—never silently swallow exceptions or return misleading fallback data.

## Testing
- Write tests around observable user behavior and API contracts rather than internal implementation details so refactoring does not break brittle mocks.
- Keep tests focused, deterministic, and independent of execution order.
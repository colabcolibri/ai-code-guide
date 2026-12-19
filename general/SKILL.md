---
name: software-craft
description: Write cohesive, maintainable, low-complexity code using SOLID constraints, Object Calisthenics, deliberate design pattern selection, YAGNI discipline, and exact integer money arithmetic. Use when refactoring tangled modules, choosing the right design pattern by design pressure, avoiding premature abstractions, or handling monetary calculations without floating-point errors.
---

# Software Craft & General Engineering

Decision router and timeless code-quality references for cohesion, complexity control, pattern selection, and numerical correctness.

## Core Principles

1. **Use principles as design constraints, not dogma:** apply SOLID and Object Calisthenics to reduce coupling and improve cohesion where change pressure actually exists.
2. **Control complexity with YAGNI:** every speculative abstraction has a carrying cost — earn indirection through concrete reuse or isolation pressure.
3. **Select patterns by design pressure:** pick Adapter, Strategy, Facade, State, Proxy, Decorator, or Factory because of a specific coupling problem, never to decorate simple code.
4. **Never use IEEE-754 floats for money:** represent amounts in integer minor units (cents) with explicit currency and explicit rounding rules.

---

## Selective Reading (Open Only What You Need)

| Problem / Craft Question | Read |
| ------------------------ | ---- |
| Applying SOLID through coupling, cohesion, substitutability, and change pressure | [references/solid-principles-as-design-constraints.md](references/solid-principles-as-design-constraints.md) |
| Refactoring dense classes/functions for cohesion and encapsulation | [references/object-calisthenics-for-cohesive-code.md](references/object-calisthenics-for-cohesive-code.md) |
| Choosing Adapter, Decorator, Observer, State, Facade, Strategy, Proxy, Factory by pressure | [references/design-pattern-selection-guide.md](references/design-pattern-selection-guide.md) |
| Controlling speculative abstractions and architecture bloat | [references/yagni-and-complexity-control.md](references/yagni-and-complexity-control.md) |
| Integer minor units, currency handling, rounding, financial correctness | [references/money-without-floating-point-errors.md](references/money-without-floating-point-errors.md) |
| Theme catalog and coverage audit notes | [references/renato-augusto-tech-channel-audit.md](references/renato-augusto-tech-channel-audit.md) |

---

## Decision Matrix

| Design Pressure | Default Recommendation |
| --------------- | ---------------------- |
| Only one implementation exists today | Keep it direct — do not add an interface/factory "just in case" (YAGNI) |
| Deeply nested `if/else` or 200-line function | Apply early returns + extract cohesive domain helpers (Object Calisthenics) |
| Third-party SDK leaking types into domain logic | Wrap behind a thin **Adapter** at the boundary |
| Behavior varies by entity status/lifecycle | Use explicit transition table or **State** pattern |
| Storing or calculating prices, taxes, or splits | Integer minor units (`amountCents: number`, `currency: 'BRL' | 'USD'`) + explicit rounding |

---

## Workflows

### When refactoring a complex or tangled module
1. Identify the real pressure: is it hard to test, hard to change, or mixing unrelated responsibilities?
2. Apply SOLID as change-oriented constraints (`references/solid-principles-as-design-constraints.md`) and Object Calisthenics as a cohesion lens (`references/object-calisthenics-for-cohesive-code.md`).
3. If introducing a design pattern, confirm the exact coupling pressure in `references/design-pattern-selection-guide.md`.
4. Sanity-check against `references/yagni-and-complexity-control.md`: remove any wrapper or abstraction that adds indirection without earning it.

---

## Red Flags (Anti-Patterns to Catch Immediately)

- **Speculative interfaces/factories** for a single implementation with no boundary isolation need.
- **Floating-point money arithmetic** (`0.1 + 0.2 !== 0.3`, `toFixed()` rounding drift in totals/splits).
- **God services / utility dumps** where unrelated domain rules share one file and break each other on every edit.
- **Pattern-driven over-engineering:** adding Decorator/Observer/Strategy where a 5-line function is clearer.

---

## Craft Review Checklist

- [ ] Abstractions solve an existing pressure (two real callers, external boundary, or test isolation), not a hypothetical future.
- [ ] Modules have a single clear reason to change and hide internal representation details.
- [ ] Monetary values are stored and calculated in integer minor units with explicit rounding.
- [ ] Design patterns simplify control flow rather than obscuring it.

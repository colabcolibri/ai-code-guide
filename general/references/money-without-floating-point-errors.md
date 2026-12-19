---
title: "Representing Money Without Floating-Point Errors"
domain: general
category: "correctness"
status: draft
last_reviewed: 2026-10-14
tags: [money, floating-point, decimal, fixed-point, correctness, finance]
applies_to: ["prices", "payments", "financial calculations", "billing systems"]
related: []
intended_use: [human-reference, agent-reference, implementation-reference, code-review-reference]
intended_agents: [backend, database, code-review, security]
---

# Representing Money Without Floating-Point Errors

## Purpose

Binary floating-point values cannot represent many decimal fractions exactly. Using them for prices, balances, taxes, or payment amounts can create rounding drift and incorrect comparisons.

## Decision Summary

- Store monetary values as integer minor units when the currency has a fixed scale, such as cents.
- Use a decimal type for currencies or calculations requiring explicit decimal precision.
- Store the currency alongside the amount; never assume every amount uses the same scale.
- Define rounding rules at the business boundary and test them explicitly.
- Convert to floating-point only for non-authoritative display or analytics where approximation is acceptable.

## Example

```ts
type Money = { amountMinor: bigint; currency: "EUR" | "USD" };

const price: Money = { amountMinor: 1099n, currency: "EUR" };
```

Do not calculate authoritative totals with `0.1 + 0.2`-style binary floats. Use integer arithmetic or a decimal library with a documented rounding mode.

## Validation

Test addition, subtraction, tax, discounts, currency mismatch, negative values, maximum precision, serialization, database round-trips, and reconciliation against an independent calculation.

## Anti-Patterns

- Using `float` or JavaScript `number` as the authoritative payment amount.
- Rounding at arbitrary intermediate steps.
- Omitting currency from persisted values.
- Comparing monetary floats with exact equality.

## Source Inspiration

This guide was inspired by:

- [Por Que Você NUNCA Deve Usar FLOAT pra Representar Dinheiro no Código](https://www.youtube.com/watch?v=vFBUWtrzz48): floating-point representation errors and safer monetary representations.

## References

- Currency-specific decimal precision and rounding rules.

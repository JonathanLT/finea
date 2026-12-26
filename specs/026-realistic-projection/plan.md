# Implementation Plan: Projection réaliste

**Branch**: `026-realistic-projection` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One new backend file estimates what each category should still cost, and `computeMonthlyOverview()`
subtracts it from `endOfMonthBalanceCents`. The dashboard, the projections, the alerts and the emails
already read that one field, so they follow. The answer gains one field, `everydaySpending`, from which
the Projections page explains the figure. No table, no migration, no dependency, no setting.

## Design Decisions

- **Subtracted in `computeMonthlyOverview()`, not on the screens**: the only way for the alerts, the
  emails and both pages to always agree (FR-008, SC-002).
- **One new field, the rest derived**: with `estimated` the sum of `everydaySpending`, the balance
  without it is `endOfMonthBalanceCents + estimated`, and what is already planned is that balance minus
  `currentBalanceCents`. The breakdown adds up by construction, whatever is planned: recurring rules,
  transactions or savings recorded ahead (FR-009).
- **A pure function for the rule, a thin one for the queries**: every case of FR-003 to FR-006 is tested
  on known figures, without a database.
- **Grouped by category and day, not by month**: Prisma cannot group by month. The days of four months
  are few, and the function adds them up. One query covers the reference months and the months shown.
- **Nothing for a past month**: it returns `[]` without any query, so the 2 to 11 past months of the
  dashboard's curve cost nothing more.
- **`BUDGET_CATEGORIES` moves to `transactions.validation.ts`**, next to the other category lists:
  `budgets.service` already imports `dashboard.service`, which now needs that list too.
- **The reference is rounded to the cent first**: it is displayed, and the average of two months may
  fall on half a cent. The share of the month is then rounded in turn (FR-006).
- **A reference of zero is left out**, like a missing one: there is nothing to explain, and the page
  can then say that only planned movements count (FR-012).
- **Two alert keys**: `negative:<month>` keeps its key, level and words, so nobody is emailed again
  about a known overdraft. `negative-estimated:<month>` is the new warning. `sent_notifications` then
  gives one email per level and per month without any change (FR-015).
- **Copies kept offline** (016) by the previous version have no `everydaySpending`: the frontend reads
  `overview.everydaySpending ?? []`, in one helper, or the dashboard would crash offline after the
  update.

## Calculation

`backend/src/modules/dashboard/everyday-spending.ts`

1. **Read**: the foyer's budgets, the date of its first transaction, and its expenses by category and
   day, from the first day of the third month before the current one to the end of the month shown.
2. **Reference** of each of the eight categories: its budget, else the median of the last three finished
   months that start on or after the first transaction. A month without expense counts as zero.
3. **For each month** from the current one to the one shown, and each category:

   `max(0, min(reference - spent - upcoming, round(reference * daysLeft / daysInMonth)))`

   - `spent`: everything recorded in that month, later days included.
   - `upcoming`: the expense occurrences of that month, which `computeMonthlyOverview()` already lists.
     It now also adds them up by month and category.
   - `daysLeft`: today included; the whole month for a month to come.
4. **Add up** the months, category by category.

It runs after the existing sums, not with them: `financial-calculation-assertions.test.ts` replaces the
first `groupBy` with an incoherent answer. Each amount also goes through the existing check that it is
an integer (017).

| Example (spec) | Reference | Spent | Upcoming | Days left | Estimated |
|---|---|---|---|---|---|
| 10 December | 600,00 € | 250,00 € | 40,00 € | 22 of 31 | 310,00 € |
| 31 December | 600,00 € | 450,00 € | 0 € | 1 of 31 | 19,35 € |
| Already exceeded | 600,00 € | 700,00 € | 0 € | 20 of 31 | 0 € |

## API

`GET /api/foyers/:foyerId/dashboard` answers with one more field. `endOfMonthBalanceCents` keeps its name
and now includes the estimate, for the current month and those to come.

```ts
everydaySpending: {
  category: BudgetCategory;
  source: "budget" | "history";
  /** Per month. */
  referenceCents: number;
  /** From today to the end of the month asked for; may be 0. */
  estimatedCents: number;
}[]; // [] for a past month, or when nothing can be estimated
```

## Changes

| File | Change |
|---|---|
| `backend/src/modules/dashboard/everyday-spending.ts` | New: the queries and the calculation. |
| `backend/src/modules/dashboard/dashboard.service.ts` | Adds up upcoming expenses by month and category, subtracts the estimate, returns the field. |
| `backend/src/modules/transactions/transactions.validation.ts`, `backend/src/modules/budgets/budgets.{service,routes}.ts` | `BUDGET_CATEGORIES` moves. |
| `backend/src/modules/alerts/alerts.service.ts` | Two levels of negative balance (FR-013, FR-014). |
| `frontend/src/services/dashboardApi.ts` | The field's type. |
| `frontend/src/lib/insights.ts` | `everydayCents(overview)`, the sum; `monthRemainderCents()` subtracts it. |
| `frontend/src/pages/ProjectionsPage.tsx` | The breakdown, the categories, the case without estimate, the messages. |
| `frontend/src/pages/Dashboard.tsx` | "dont … de dépenses courantes estimées" under the projection; the tip hidden when the balance is negative. |
| `frontend/src/components/MonthTip.tsx` | Its sentence mentions everyday spending. |
| `frontend/src/pages/SettingsPage.tsx` | The answer to "Comment le solde de fin de mois est-il estimé ?", which would become false. |
| `backend/src/locales/*.ts`, `frontend/src/locales/*.ts` | The new texts in the five other languages; the compiler lists the missing ones. |
| `Finea.md`, `README.md`, `specs/004-…/spec.md`, `specs/012-…/spec.md` | What the projection counts; a dated clarification in both specs. |

Not changed: the budgets, the analyses, the income and expense chart, the import, the monthly email (a
finished month) and the alert on one occurrence of the next seven days.

### Projections page

- A card "Comment ce solde est calculé": solde actuel, déjà prévu, dépenses courantes estimées, solde
  prévu, then "Sans les dépenses courantes : …". The last month of the period holds the figures of the
  whole period.
- Below, one line per category: icon, name, estimated amount, and "600 € par mois, d'après vos derniers
  mois" or "500 € par mois, votre budget", with a link to the budgets to correct it.
- Without estimate: "Seuls les mouvements déjà prévus sont comptés.", and the link to the budgets.
- The summary's message reassures only if the balance rises **and** the current month does not end below
  zero (FR-016). "Votre solde ne bouge pas" is only shown when nothing is planned nor estimated.

### Alerts

| Balance with the estimate | Without it | Level | Key |
|---|---|---|---|
| Zero or more | any | none | |
| Negative | Zero or more | warning | `negative-estimated:2026-12` |
| Negative | Negative | danger | `negative:2026-12` |

Both give the amount shown on the dashboard. Warning: "Avec vos dépenses habituelles, votre solde
pourrait être négatif de {amount} en fin de mois."

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Integer cents, one formula in one place, tested on known figures before release. Auditable: the page shows the reference, its origin and the amount. |
| II. Real vs. Projected | Never recorded, never in a recorded total. "estimées" is written wherever the figure appears, and it stays out of the upcoming occurrences. |
| III. Household & Member Integrity | Every query is scoped to the foyer; the route keeps its member check. |
| IV. Accessibility | Definition list and text labels, no information by colour; axe run on both pages in the four themes. |
| V. Simplicity | Makes "Combien me restera-t-il à la fin du mois ?" more accurate. No setting, one card. |

**Result**: PASS, before and after design.

## Tests

- `backend/tests/unit/everyday-spending.test.ts` (new): the three examples above; median of three
  months, average of two, one, none; a month without expense; a first transaction on the 1st and on the
  2nd; a budget that wins over the past; an exceeded category that does not reduce the others; two months
  to come; February.
- `backend/tests/integration/realistic-projection.test.ts` (new): the whole route, for the current month,
  a month to come and a past one; "Épargne" and incomes left out; a foyer without history or budget keeps
  its former balance (SC-003); a budget set changes the next answer; an expense typed by hand that became
  a recurring rule counts once.
- `backend/tests/integration/alerts.test.ts`: both levels, and the amount equal to the dashboard's.
- `backend/tests/integration/email-notifications.test.ts`: one email per level, never twice.
- `frontend/tests/unit/insights.test.ts`: the remainder with an estimate, and with a copy that has none.
- `frontend/tests/unit/ProjectionsPage.test.tsx` (new): the breakdown adds up, the case without estimate,
  no reassuring message with a negative month.

No existing expectation should change: every foyer of the current backend tests starts too late in time to
have a reference month, or has a budget that does not alter the expected result. Read, not run: a failure
there is to be understood, not adjusted.

## Validation

1. `npm test`, `npm run lint` and the build, on both sides.
2. SC-001: replay the demo household's past months through the new function, on the 5th, 10th, 15th and
   20th, and compare with the table of the spec. A one-off, read-only script, not kept.
3. In the browser, demo household: the same balance on the dashboard, the Projections page and in the
   alert, then after setting a budget; the 6 languages; a phone's width.
4. Offline (016): open the dashboard from a copy made before the update.
5. Compare the Projections page over 1 year before and after: 12 requests, hence 36 more queries. Both
   heavier ones took under 0.2 ms on the demo household (373 transactions).

## Order

1. The calculation and its unit tests. 2. The dashboard service and the integration tests. 3. The alerts.
4. The frontend. 5. The languages and the documents. Steps 1 to 4 ship together: a balance that drops
without its explanation would look like a bug.

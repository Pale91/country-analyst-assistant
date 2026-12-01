# Design system

Built on **shadcn/ui** (Radix base, Nova preset: Lucide icons + Geist) and Tailwind CSS v4. All colors come from the CSS variables in `src/app/globals.css`, so components use semantic classes (`bg-primary`, `text-muted-foreground`), never raw palette classes like `bg-emerald-700`.

Mockup: https://claude.ai/artifact/5T1ujQVBM8JqxkuMfcqk6a

## Tokens

| Token                                        | Value                             | Use                                                                          |
| -------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------- |
| `background`                                 | emerald-50                        | Page background                                                              |
| `foreground`                                 | #052e22                           | Body text                                                                    |
| `card` / `popover`                           | white                             | Cards, menus                                                                 |
| `primary`                                    | emerald-700                       | Main actions, numbers, links (white text passes 4.5:1; emerald-600 does not) |
| `secondary` / `accent`                       | emerald-100 + emerald-800 text    | Soft buttons ("Use example"), chips, icon buttons                            |
| `muted`                                      | #f6fdf9                           | Inputs, priority rows, note rows                                             |
| `muted-foreground`                           | #4b6b5e                           | Secondary text (5.6:1 on background)                                         |
| `border` / `input`                           | emerald-100 / emerald-200         | Hairlines, input borders                                                     |
| `ring`                                       | emerald-500                       | Focus ring                                                                   |
| `brand` / `brand-foreground` / `brand-muted` | emerald-900 / white / emerald-200 | Header band and stepper                                                      |
| `success`                                    | emerald-500                       | Progress bar, done ticks, streaming caret                                    |
| `warning` / `warning-foreground`             | amber-100 / amber-800             | Interrupted, out-of-date results                                             |
| `destructive` / `destructive-muted`          | red-700 / red-100                 | Failures                                                                     |

Radius: `--radius: 0.75rem`. Controls use `rounded-full` (pill buttons, inputs in the follow-up bar), rows use `rounded-xl`, cards use `rounded-2xl` (20px).

## Patterns

- **Layout:** `bg-brand` header band with the pill stepper, then white cards pulled up over it (`-mt-24`). Main column + context sidebar in a `flex flex-wrap` row; the sidebar stacks under the main column on mobile.
- **Buttons:** shadcn `Button` with `rounded-full`. Primary for the one main action per screen, `secondary` for soft actions, `ghost` for Back/Cancel, `size="icon"` with an `aria-label` for Copy, Regenerate, Move up/down, Remove.
- **Status:** shadcn `Badge` (Writing, Done, Stopped, Interrupted, Failed, Out of date). One-line `Alert` with a single action for stopped / interrupted / failed / stale.
- **Copy:** short. One heading per screen, no helper paragraphs; error text only when there is an error.
- **Touch targets:** at least 40px, 44px for primary actions.
- **Accessibility:** one polite `role="status"` region for step changes (never the token stream), `aria-busy` on the answer while streaming, focus moves to each new step heading, `role="alert"` for failures. Model Markdown is rendered through a whitelist, never as raw HTML.

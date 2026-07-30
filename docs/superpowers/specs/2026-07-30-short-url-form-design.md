# Short URL Form UI Design

## Goal

Recreate the supplied short-URL form screenshot as a static Vue 3 interface using Tailwind CSS. No interactions, validation, state handling, or API integration are included.

## Chosen approach

Use one focused Vue single-file component with Tailwind utility classes and small inline SVG icons.

Alternatives considered:

- Split every field into a child component. This adds indirection without reuse benefits for a single small form.
- Recreate the screen with extensive custom CSS. This can match the screenshot but underuses the project's existing Tailwind setup.

The chosen approach keeps the implementation compact while preserving clear markup and responsive behavior.

## Layout

- The page uses the pale gray background shown in the reference.
- On desktop, the first row uses three columns: URL, short URL, and password.
- The URL column is approximately twice the width of each secondary column.
- Labels, controls, helper copy, note area, checkbox row, and bottom divider follow the spacing and alignment of the reference.
- On narrow screens, the three fields stack vertically so labels and helper text remain readable.

## Visual details

- Inputs and the note area use white backgrounds, subtle gray borders, and restrained corner rounding.
- Text uses a compact sans-serif stack with muted slate-gray colors.
- The copy and eye symbols are inline SVG icons so no icon dependency is required.
- The information badge beside the note label uses a small dark pill treatment.
- The enabled checkbox is rendered checked to match the screenshot.

## Behavior and data flow

There is no behavior or data flow. Inputs are presentational and do not use Vue state, event handlers, validation, submission, or network requests.

## Verification

- Run the production build to confirm Vue and Tailwind compile.
- Inspect the rendered page at desktop and narrow viewport widths.
- Compare hierarchy, proportions, spacing, colors, icons, and wrapping against the supplied screenshot.

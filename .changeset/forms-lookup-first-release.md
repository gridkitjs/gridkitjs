---
"@gridkitjs/forms-lookup": minor
---

First release of `@gridkitjs/forms-lookup`, the lookup input of GridKit
forms: `Lookup`, the field a user types a record's code into (a customer,
an article, an account) to get the record, its key as the value and its
name and other fields shown beside the code. It is built on
`@gridkitjs/forms`, whose `Field`, `Form`, messages and `forms.css` it
shares, and draws its grids with `@gridkitjs/react`; both are peer
dependencies.

- Codes: an exact code becomes the record on Enter, Tab or leaving the
  field; a partial one, or one several records share, keeps its text with a
  message and blocks a submit. Answered from what is loaded when it can be,
  otherwise from the source's `matchCode`.
- Suggestions in columns as the code is typed, from `options` or the same
  async `source` contract as `Select`, and read-only `descriptions` of the
  chosen record beside the code. `multiple` holds several records as chips.
- `picker`: F4 or the search button opens a dialog with search fields and
  a `DataGrid` of the records, in the browser (`rows`) or a page at a time
  from a server (`load`), whose row selection chooses one record or several.
- `dropdown="grid"` shows the suggestions as a compact grid under the box.
- `filters` from other fields, checked again when they change;
  `recentKey` for recently chosen records; `onCreate` for "Create new" and
  `onOpenRecord` or `recordHref` to open the chosen record.

The types an app writes against are re-exported, so an app imports a lookup
from this package alone.
